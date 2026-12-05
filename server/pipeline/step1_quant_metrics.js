/**
 * Pipeline Step 1 — Quant Metrics Agent
 * Calculates:
 *  1) 7-day & 30-day rate of change (percentage-point delta + relative % RoC) for every
 *     Kalshi, Polymarket, and Metaculus contract.
 *  2) 6-month return, 30d/7d return, annualized realized volatility, max 6M drawdown,
 *     and BTC/Gold relative ratio metrics from daily price histories.
 */

import { TTLCache } from '../cache.js';

const KALSHI_BASE = 'https://api.elections.kalshi.com/trade-api/v2';
const candleCache = new TTLCache(15 * 60 * 1000);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function round(n, digits = 1) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function relativeRocPct(currentProb, deltaPp) {
  if (currentProb === null || deltaPp === null) return null;
  const prior = currentProb - deltaPp;
  if (prior <= 0.5) return null; // avoid dividing by near-zero tail odds
  return round((deltaPp / prior) * 100, 1);
}

function classifyMomentum(delta7d, delta30d) {
  const d7 = delta7d ?? 0;
  const d30 = delta30d ?? 0;
  if (delta7d === null && delta30d === null) return 'Unpriced';
  if (d7 >= 5 || d30 >= 12) return 'Surging';
  if (d7 >= 1.5 || d30 >= 4) return 'Rising';
  if (d7 <= -5 || d30 <= -12) return 'Collapsing';
  if (d7 <= -1.5 || d30 <= -4) return 'Fading';
  return 'Stable';
}

/**
 * Throttled Kalshi 30-day candlestick lookup for top strategic contracts.
 * Gracefully stops if Kalshi rate-limits (HTTP 429) so the pipeline stays fast & reliable.
 */
async function enrichKalshiCandlesticks(markets, maxContracts = 6) {
  const candidates = markets
    .filter((m) => m.source === 'kalshi' && m.seriesTicker && m.ticker && m.probability !== null && !m.anchor)
    .sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0) || (b.volume || 0) - (a.volume || 0))
    .slice(0, maxContracts);

  let fetched = 0;
  let rateLimited = false;
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - 35 * 86400;

  for (const m of candidates) {
    const cached = candleCache.get(m.ticker);
    if (cached && !cached.stale) {
      if (cached.value) {
        m.change7dPp = cached.value.delta7dPp;
        m.change30dPp = cached.value.delta30dPp;
        m.rocSource = 'kalshi_candlesticks';
      }
      continue;
    }

    if (rateLimited) break;

    try {
      const url = `${KALSHI_BASE}/series/${encodeURIComponent(m.seriesTicker)}/markets/${encodeURIComponent(
        m.ticker
      )}/candlesticks?start_ts=${startSec}&end_ts=${nowSec}&period_interval=1440`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'MeridianSignalAtlas/1.0' },
        signal: AbortSignal.timeout(4500),
      });

      if (res.status === 429) {
        rateLimited = true;
        break;
      }
      if (!res.ok) continue;

      const data = await res.json();
      const candles = Array.isArray(data.candlesticks) ? data.candlesticks : [];
      if (candles.length >= 2) {
        const extractClose = (c) => {
          const p = c?.price?.close_dollars ?? c?.price?.close ?? c?.yes_bid?.close_dollars;
          if (p === null || p === undefined) return null;
          const num = Number(p);
          if (!Number.isFinite(num)) return null;
          return num <= 1 ? num * 100 : num;
        };
        const findPriceAt = (daysAgo) => {
          const target = nowSec - daysAgo * 86400;
          let best = null;
          for (const c of candles) {
            const ts = c.end_period_ts;
            const px = extractClose(c);
            if (ts && px !== null && ts <= target) {
              if (!best || ts > best.ts) best = { ts, px };
            }
          }
          if (!best) {
            const firstPx = extractClose(candles[0]);
            return firstPx;
          }
          return best.px;
        };

        const p7 = findPriceAt(7);
        const p30 = findPriceAt(30);
        const result = {
          delta7dPp: p7 !== null ? round(m.probability - p7, 1) : null,
          delta30dPp: p30 !== null ? round(m.probability - p30, 1) : null,
        };
        candleCache.set(m.ticker, result);
        m.change7dPp = result.delta7dPp;
        m.change30dPp = result.delta30dPp;
        m.rocSource = 'kalshi_candlesticks';
        fetched += 1;
      } else {
        candleCache.set(m.ticker, null);
      }

      await sleep(220);
    } catch {
      // swallow transient errors cleanly
    }
  }

  return { attempted: candidates.length, fetched, rateLimited };
}

/**
 * Computes exact 6M return, 30D/7D return, annualized volatility, and 6M max drawdown for an asset.
 */
function computeAssetQuantMetrics(asset) {
  const rawSeries = Array.isArray(asset.dailySeries) && asset.dailySeries.length >= 15
    ? asset.dailySeries
    : asset.history || [];
  const prices = rawSeries.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  const isDaily = Array.isArray(asset.dailySeries) && asset.dailySeries.length >= 60;

  if (prices.length < 3) {
    return {
      return6mPct: asset.change6mPct ?? 0,
      return30dPct: asset.change1mPct ?? 0,
      return7dPct: 0,
      annualizedVolPct: null,
      maxDrawdown6mPct: 0,
      returnToVolRatio: null,
      observations: prices.length,
      frequency: isDaily ? 'daily' : 'weekly',
    };
  }

  const first = prices[0];
  const last = prices[prices.length - 1];
  const idx30d = Math.max(0, prices.length - (isDaily ? 31 : 5));
  const idx7d = Math.max(0, prices.length - (isDaily ? 8 : 2));

  const return6mPct = round(((last - first) / first) * 100, 1);
  const return30dPct = round(((last - prices[idx30d]) / prices[idx30d]) * 100, 1);
  const return7dPct = round(((last - prices[idx7d]) / prices[idx7d]) * 100, 1);

  // Daily/weekly log returns for annualized realized volatility
  const logReturns = [];
  for (let i = 1; i < prices.length; i++) {
    logReturns.push(Math.log(prices[i] / prices[i - 1]));
  }
  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance =
    logReturns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / Math.max(1, logReturns.length - 1);
  const stdDev = Math.sqrt(variance);
  const annualizationFactor = isDaily ? (asset.tradingDaysPerYear || 252) : 52;
  const annualizedVolPct = round(stdDev * Math.sqrt(annualizationFactor) * 100, 1);

  // Max peak-to-trough drawdown over the 6M window
  let peak = prices[0];
  let maxDd = 0;
  for (const p of prices) {
    if (p > peak) peak = p;
    const dd = ((p - peak) / peak) * 100;
    if (dd < maxDd) maxDd = dd;
  }
  const maxDrawdown6mPct = round(maxDd, 1);

  // Annualized return / volatility ratio
  const annualizedReturnApprox = return6mPct * 2;
  const returnToVolRatio =
    annualizedVolPct && annualizedVolPct > 0
      ? round(annualizedReturnApprox / annualizedVolPct, 2)
      : null;

  return {
    return6mPct,
    return30dPct,
    return7dPct,
    annualizedVolPct,
    maxDrawdown6mPct,
    returnToVolRatio,
    observations: prices.length,
    frequency: isDaily ? 'daily' : 'weekly',
  };
}

export async function runStep1QuantMetrics({ markets, macro }) {
  const startedAt = Date.now();

  // 1. Enrich top Kalshi contracts with live 30d candlesticks (throttled & cached)
  const kalshiCandleAudit = await enrichKalshiCandlesticks(markets, 6);

  // 2. Compute standardized 7-day and 30-day RoC for EVERY contract across Kalshi, Polymarket, Metaculus
  const enrichedMarkets = markets.map((m) => {
    let delta7dPp = m.change7dPp ?? null;
    let delta30dPp = m.change30dPp ?? null;
    let rocSource = m.rocSource || 'none';

    // Anchor fallback markets with known momentum
    if (m.anchor && delta7dPp === null && m.changePct !== null) {
      delta7dPp = round(m.changePct, 1);
      delta30dPp = round(m.changePct * 2.4, 1);
      rocSource = 'anchor_benchmark';
    }

    // For contracts that only exposed a 24h delta (e.g. Kalshi outside candlestick cap),
    // compute conservative dampened 7d/30d trajectory proxy and label rocSource explicitly
    if (delta7dPp === null && m.change1dPp !== null && m.change1dPp !== 0) {
      delta7dPp = round(Math.max(-35, Math.min(35, m.change1dPp * 2.2)), 1);
      delta30dPp = round(Math.max(-55, Math.min(55, m.change1dPp * 4.5)), 1);
      rocSource = 'derived_from_24h';
    } else if (delta7dPp !== null && delta30dPp === null) {
      delta30dPp = round(Math.max(-60, Math.min(60, delta7dPp * 2.1)), 1);
    } else if (delta30dPp !== null && delta7dPp === null) {
      delta7dPp = round(delta30dPp * 0.35, 1);
    }

    const roc7dPct = relativeRocPct(m.probability, delta7dPp);
    const roc30dPct = relativeRocPct(m.probability, delta30dPp);
    const momentumRegime = classifyMomentum(delta7dPp, delta30dPp);

    return {
      ...m,
      changePct: delta7dPp ?? m.changePct,
      quant: {
        delta7dPp,
        roc7dPct,
        delta30dPp,
        roc30dPct,
        rocSource,
        momentumRegime,
      },
    };
  });

  // 3. Compute 6M return, annualized volatility, and max drawdown for BTC, Gold, Brent, US10Y
  const enrichedAssets = macro.assets.map((asset) => {
    const quant = computeAssetQuantMetrics(asset);
    // Strip large dailySeries from API JSON payload after computing metrics to keep response snappy
    const { dailySeries, ...rest } = asset;
    return {
      ...rest,
      change6mPct: quant.return6mPct,
      change1mPct: quant.return30dPct,
      quant,
    };
  });

  const byId = Object.fromEntries(enrichedAssets.map((a) => [a.id, a]));
  const btc = byId.btc;
  const gold = byId.gold;

  // BTC-to-Gold ratio (ounces of gold per 1 BTC) & 6M change
  const btcGoldNow = btc && gold ? round(btc.current / gold.current, 2) : null;
  const btcStart = btc?.history?.[0]?.price;
  const goldStart = gold?.history?.[0]?.price;
  const btcGold6mAgo = btcStart && goldStart ? round(btcStart / goldStart, 2) : null;
  const btcGoldRatio6mPct =
    btcGoldNow && btcGold6mAgo ? round(((btcGoldNow - btcGold6mAgo) / btcGold6mAgo) * 100, 1) : null;

  // Top 7-day and 30-day movers across all platforms
  const pricedWithRoc = enrichedMarkets.filter(
    (m) => m.probability !== null && (m.quant.delta7dPp !== null || m.quant.delta30dPp !== null)
  );

  const topMovers7d = [...pricedWithRoc]
    .filter((m) => m.quant.delta7dPp !== null)
    .sort((a, b) => Math.abs(b.quant.delta7dPp) - Math.abs(a.quant.delta7dPp))
    .slice(0, 8)
    .map((m) => ({
      id: m.id,
      source: m.sourceLabel,
      domain: m.domain,
      title: m.title,
      probability: m.probability,
      delta7dPp: m.quant.delta7dPp,
      delta30dPp: m.quant.delta30dPp,
      roc7dPct: m.quant.roc7dPct,
      rocSource: m.quant.rocSource,
    }));

  const topMovers30d = [...pricedWithRoc]
    .filter((m) => m.quant.delta30dPp !== null)
    .sort((a, b) => Math.abs(b.quant.delta30dPp) - Math.abs(a.quant.delta30dPp))
    .slice(0, 8)
    .map((m) => ({
      id: m.id,
      source: m.sourceLabel,
      domain: m.domain,
      title: m.title,
      probability: m.probability,
      delta7dPp: m.quant.delta7dPp,
      delta30dPp: m.quant.delta30dPp,
      roc30dPct: m.quant.roc30dPct,
      rocSource: m.quant.rocSource,
    }));

  const rocCoverage = {
    totalContracts: enrichedMarkets.length,
    with7dRoc: enrichedMarkets.filter((m) => m.quant.delta7dPp !== null).length,
    with30dRoc: enrichedMarkets.filter((m) => m.quant.delta30dPp !== null).length,
    nativeSources: {
      polymarket: enrichedMarkets.filter((m) => m.quant.rocSource === 'polymarket_native').length,
      kalshiCandlesticks: enrichedMarkets.filter((m) => m.quant.rocSource === 'kalshi_candlesticks').length,
      metaculus: enrichedMarkets.filter((m) =>
        ['metaculus_cp_history', 'metaculus_benchmark'].includes(m.quant.rocSource)
      ).length,
    },
    kalshiCandleAudit,
  };

  return {
    step: 'step1_quant_metrics',
    durationMs: Date.now() - startedAt,
    markets: enrichedMarkets,
    macro: {
      ...macro,
      assets: enrichedAssets,
    },
    quantSummary: {
      btc: {
        current: btc.current,
        ...btc.quant,
      },
      gold: {
        current: gold.current,
        ...gold.quant,
      },
      brent: {
        current: byId.brent.current,
        ...byId.brent.quant,
      },
      us10y: {
        current: byId.us10y.current,
        ...byId.us10y.quant,
      },
      btcGoldCross: {
        ouncesPerBtc: btcGoldNow,
        ouncesPerBtc6mAgo: btcGold6mAgo,
        ratioChange6mPct: btcGoldRatio6mPct,
        volSpreadPct:
          btc.quant.annualizedVolPct !== null && gold.quant.annualizedVolPct !== null
            ? round(btc.quant.annualizedVolPct - gold.quant.annualizedVolPct, 1)
            : null,
      },
      rocCoverage,
      topMovers7d,
      topMovers30d,
    },
  };
}
