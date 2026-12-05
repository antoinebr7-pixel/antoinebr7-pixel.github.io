import { classifyMarket, isExcludedMarket } from '../filters.js';

const POLY_BASE = 'https://gamma-api.polymarket.com';

function safeJsonParse(str, fallback = []) {
  if (Array.isArray(str)) return str;
  if (typeof str !== 'string') return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function normalizePolyEvent(event) {
  const markets = Array.isArray(event.markets) ? event.markets : [];
  if (!markets.length) return [];

  const tagLabels = Array.isArray(event.tags)
    ? event.tags.map((t) => t.label || t.slug || '').filter(Boolean)
    : [];

  const parsed = markets
    .filter((m) => m.active !== false && m.closed !== true)
    .map((m) => {
      const outcomes = safeJsonParse(m.outcomes, ['Yes', 'No']);
      const prices = safeJsonParse(m.outcomePrices, []).map(Number);
      const yesIdx = outcomes.findIndex((o) => /^yes$/i.test(String(o)));
      const prob = yesIdx >= 0 ? prices[yesIdx] : prices[0];
      const vol24h = Number(m.volume24hr || 0);
      const volTotal = Number(m.volume || event.volume || 0);
      const changeDay =
        m.oneDayPriceChange !== undefined && m.oneDayPriceChange !== null
          ? Number(m.oneDayPriceChange)
          : null;
      const changeWeek =
        m.oneWeekPriceChange !== undefined && m.oneWeekPriceChange !== null
          ? Number(m.oneWeekPriceChange)
          : null;
      const changeMonth =
        m.oneMonthPriceChange !== undefined && m.oneMonthPriceChange !== null
          ? Number(m.oneMonthPriceChange)
          : null;
      return { m, prob, vol24h, volTotal, changeDay, changeWeek, changeMonth };
    })
    .filter((x) => Number.isFinite(x.prob) && x.prob > 0.005 && x.prob < 0.995)
    .sort((a, b) => b.vol24h - a.vol24h || b.volTotal - a.volTotal);

  return parsed.slice(0, 2).map(({ m, prob, vol24h, volTotal, changeDay, changeWeek, changeMonth }) => ({
    id: `polymarket:${m.id || m.slug || event.id}`,
    source: 'polymarket',
    sourceLabel: 'Polymarket',
    ticker: m.slug || event.slug,
    title: m.question || event.title,
    eventTitle: event.title,
    subtitle: m.groupItemTitle || '',
    description: (event.description || m.description || '').slice(0, 400),
    category: tagLabels[0] || '',
    tags: tagLabels,
    probability: Number((prob * 100).toFixed(1)),
    changePct: changeWeek !== null ? Number((changeWeek * 100).toFixed(1)) : null,
    change1dPp: changeDay !== null ? Number((changeDay * 100).toFixed(1)) : null,
    change7dPp: changeWeek !== null ? Number((changeWeek * 100).toFixed(1)) : null,
    change30dPp: changeMonth !== null ? Number((changeMonth * 100).toFixed(1)) : null,
    rocSource: changeWeek !== null || changeMonth !== null ? 'polymarket_native' : 'none',
    volume: Math.round(volTotal),
    volume24h: Math.round(vol24h),
    closeDate: m.endDate || event.endDate || null,
    url: `https://polymarket.com/event/${event.slug}`,
    live: true,
  }));
}

async function fetchPoly(path) {
  const res = await fetch(`${POLY_BASE}${path}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'MeridianSignalAtlas/1.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Polymarket HTTP ${res.status}`);
  return res.json();
}

export async function fetchPolymarketMarkets() {
  const kept = [];
  let excludedCount = 0;
  let fetchedEvents = 0;
  let status = 'live';
  let error = null;

  try {
    // Fetch highest-volume active events + targeted tag queries (geopolitics, economy, tech/AI)
    const requests = [
      fetchPoly('/events?active=true&closed=false&limit=100&order=volume24hr&ascending=false'),
      fetchPoly('/events?active=true&closed=false&limit=40&order=volume&ascending=false&tag_slug=geopolitics'),
      fetchPoly('/events?active=true&closed=false&limit=40&order=volume&ascending=false&tag_slug=tech'),
      fetchPoly('/events?active=true&closed=false&limit=40&order=volume&ascending=false&tag_slug=economy'),
    ];

    const settled = await Promise.allSettled(requests);
    const allEvents = [];
    for (const r of settled) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        allEvents.push(...r.value);
      }
    }

    const seenIds = new Set();
    fetchedEvents = allEvents.length;

    for (const event of allEvents) {
      const tagLabels = Array.isArray(event.tags)
        ? event.tags.map((t) => t.label || t.slug || '')
        : [];
      if (
        isExcludedMarket({
          title: event.title,
          description: event.description || '',
          category: tagLabels.join(' '),
          tags: tagLabels,
        })
      ) {
        excludedCount += Math.max(1, event.markets?.length || 1);
        continue;
      }

      const normalized = normalizePolyEvent(event);
      for (const item of normalized) {
        if (seenIds.has(item.id)) continue;
        const cls = classifyMarket({
          title: item.title,
          description: item.description,
          category: item.category,
          tags: item.tags,
        });
        if (!cls) {
          if (isExcludedMarket(item)) excludedCount += 1;
          continue;
        }
        seenIds.add(item.id);
        kept.push({ ...item, ...cls });
      }
    }
  } catch (err) {
    status = 'fallback';
    error = err.message;
  }

  kept.sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0) || (b.volume || 0) - (a.volume || 0));

  return {
    source: 'polymarket',
    status: kept.length > 0 ? status : 'fallback',
    error,
    fetchedEvents,
    excludedCount,
    markets: kept.slice(0, 48),
  };
}
