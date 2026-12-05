import { classifyMarket, isExcludedMarket } from '../filters.js';

const KALSHI_BASE = 'https://api.elections.kalshi.com/trade-api/v2';

function parseNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function extractProbability(market) {
  const bid = parseNum(market.yes_bid_dollars);
  const ask = parseNum(market.yes_ask_dollars);
  const last = parseNum(market.last_price_dollars);
  if (bid !== null && ask !== null && bid > 0 && ask > 0 && ask - bid <= 0.25) {
    return (bid + ask) / 2;
  }
  if (last !== null && last > 0 && last < 1) return last;
  if (bid !== null && bid > 0) return bid;
  if (ask !== null && ask > 0 && ask < 1) return ask;
  // Legacy cents fallback
  const legacyLast = parseNum(market.last_price);
  if (legacyLast !== null) return legacyLast / 100;
  return null;
}

function normalizeKalshiEvent(event) {
  const category = event.category || '';
  const markets = Array.isArray(event.markets) ? event.markets : [];
  if (!markets.length) return [];

  // Pick the most active / informative open market(s) from the event (up to 2)
  const scored = markets
    .filter((m) => m.status === 'active' || m.status === 'open' || !m.result)
    .map((m) => {
      const prob = extractProbability(m);
      const vol24h = parseNum(m.volume_24h_fp) ?? parseNum(m.volume_24h) ?? 0;
      const volTotal = parseNum(m.volume_fp) ?? parseNum(m.volume) ?? 0;
      const prev = parseNum(m.previous_price_dollars);
      const change = prob !== null && prev !== null && prev > 0 ? prob - prev : null;
      return { m, prob, vol24h, volTotal, change };
    })
    .filter((x) => x.prob !== null && x.prob > 0.005 && x.prob < 0.995)
    .sort((a, b) => b.vol24h - a.vol24h || b.volTotal - a.volTotal);

  return scored.slice(0, 2).map(({ m, prob, vol24h, volTotal, change }) => {
    const sub = m.yes_sub_title || m.subtitle || '';
    const baseTitle = m.title && m.title.length > 8 ? m.title : event.title;
    const fullTitle =
      sub && !baseTitle.toLowerCase().includes(sub.toLowerCase()) && sub.length < 48
        ? `${baseTitle} (${sub})`
        : baseTitle;

    return {
      id: `kalshi:${m.ticker}`,
      source: 'kalshi',
      sourceLabel: 'Kalshi',
      ticker: m.ticker,
      seriesTicker: event.series_ticker || event.event_ticker || '',
      title: fullTitle,
      eventTitle: event.title,
      subtitle: sub,
      description: m.rules_primary || event.sub_title || '',
      category,
      probability: Number((prob * 100).toFixed(1)),
      changePct: change !== null ? Number((change * 100).toFixed(1)) : null,
      change1dPp: change !== null ? Number((change * 100).toFixed(1)) : null,
      change7dPp: null,
      change30dPp: null,
      rocSource: change !== null ? 'kalshi_24h' : 'none',
      volume: Math.round(volTotal),
      volume24h: Math.round(vol24h),
      closeDate: m.close_time || m.expected_expiration_time || null,
      url: `https://kalshi.com/markets/${(event.series_ticker || event.event_ticker || '').toLowerCase()}`,
      live: true,
    };
  }).filter((item) => !/\b(price range on|at \d+(am|pm)|hourly|15-?min)\b/i.test(item.title));
}

const KALSHI_HOSTS = [
  'https://api.elections.kalshi.com/trade-api/v2',
  'https://external-api.kalshi.com/trade-api/v2',
];

async function fetchJson(path) {
  let lastErr = null;
  for (const base of KALSHI_HOSTS) {
    try {
      const res = await fetch(`${base}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'MeridianSignalAtlas/1.0' },
        signal: AbortSignal.timeout(7000),
      });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 900));
        lastErr = new Error('Kalshi HTTP 429');
        continue;
      }
      if (!res.ok) {
        lastErr = new Error(`Kalshi HTTP ${res.status}`);
        continue;
      }
      return await res.json();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Kalshi unavailable');
}

export async function fetchKalshiMarkets() {
  const kept = [];
  let excludedCount = 0;
  let fetchedEvents = 0;
  let status = 'live';
  let error = null;

  try {
    const allEvents = [];
    const data = await fetchJson('/events?status=open&with_nested_markets=true&limit=100');
    allEvents.push(...(data.events || []));

    // Fetch 2 core macro/chokepoint series with polite spacing
    for (const s of ['KXHORMUZNORM', 'KXFED']) {
      await new Promise((r) => setTimeout(r, 300));
      try {
        const res = await fetchJson(`/events?status=open&with_nested_markets=true&series_ticker=${s}&limit=5`);
        if (Array.isArray(res?.events)) allEvents.push(...res.events);
      } catch {
        // ignore secondary series rate limit
      }
    }

    const seenTickers = new Set();
    fetchedEvents = allEvents.length;

    for (const event of allEvents) {
      const cat = event.category || '';
      if (isExcludedMarket({ title: event.title, description: event.sub_title || '', category: cat })) {
        excludedCount += Math.max(1, event.markets?.length || 1);
        continue;
      }

      const normalized = normalizeKalshiEvent(event);
      for (const item of normalized) {
        if (seenTickers.has(item.ticker)) continue;
        const cls = classifyMarket({
          title: item.title,
          description: item.description,
          category: item.category,
        });
        if (!cls) {
          if (isExcludedMarket(item)) excludedCount += 1;
          continue;
        }
        seenTickers.add(item.ticker);
        kept.push({ ...item, ...cls });
      }
    }
  } catch (err) {
    status = 'fallback';
    error = err.message;
  }

  // Sort by 24h activity then total volume
  kept.sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0) || (b.volume || 0) - (a.volume || 0));

  return {
    source: 'kalshi',
    status: kept.length > 0 ? status : 'fallback',
    error,
    fetchedEvents,
    excludedCount,
    markets: kept.slice(0, 36),
  };
}
