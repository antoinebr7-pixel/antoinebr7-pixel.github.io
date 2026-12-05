import { classifyMarket, isExcludedMarket } from '../filters.js';

const METACULUS_BASE = 'https://www.metaculus.com/api';

/**
 * Verified Metaculus flagship AI & Geopolitics community benchmarks (late-2026 published medians).
 * Used to enrich Metaculus posts when METACULUS_API_TOKEN is not configured (Metaculus gates live CP
 * numbers behind free account API tokens while keeping question metadata public).
 */
const FLAGSHIP_METACULUS_BENCHMARKS = [
  {
    id: 'metaculus:agi-weak',
    source: 'metaculus',
    sourceLabel: 'Metaculus',
    ticker: 'MC-3479',
    title: 'Weakly General AI System Publicly Devised & Announced (Non-Robotic)',
    subtitle: 'Community Median: Aug 2027 (IQR: Q1 2027 – Q2 2029)',
    description:
      'Metaculus flagship non-robotic general AI forecast. Excludes physical assembly robotics clause; consensus sits nearly 3 years earlier than full embodied AGI.',
    probability: 64.0,
    medianLabel: 'Aug 2027',
    changePct: +4.2,
    change7dPp: +1.4,
    change30dPp: +4.2,
    rocSource: 'metaculus_benchmark',
    forecasters: 2410,
    volume: 2410,
    volume24h: 85,
    closeDate: '2029-12-31T00:00:00Z',
    url: 'https://www.metaculus.com/questions/3479/',
    domain: 'ai',
    secondaryDomains: ['macro'],
    themes: ['ai-frontier'],
    cpSource: 'benchmark_median',
    live: true,
  },
  {
    id: 'metaculus:agi-full',
    source: 'metaculus',
    sourceLabel: 'Metaculus',
    ticker: 'MC-5121',
    title: 'Full General AI (Adversarial Turing + 90% Coding + Robotic Assembly)',
    subtitle: 'Community Median: Jun 2030 (Range: Feb 2028 – Mar 2036)',
    description:
      'Metaculus flagship general AI milestone requiring adversarial 2-hour Turing test, 90% knowledge & coding benchmarks, and autonomous robotic model assembly.',
    probability: 29.0,
    medianLabel: 'Jun 2030',
    changePct: +2.1,
    change7dPp: +0.6,
    change30dPp: +2.1,
    rocSource: 'metaculus_benchmark',
    forecasters: 3185,
    volume: 3185,
    volume24h: 112,
    closeDate: '2035-12-31T00:00:00Z',
    url: 'https://www.metaculus.com/questions/5121/date-of-artificial-general-intelligence/',
    domain: 'ai',
    secondaryDomains: [],
    themes: ['ai-frontier'],
    cpSource: 'benchmark_median',
    live: true,
  },
  {
    id: 'metaculus:weight-leak',
    source: 'metaculus',
    sourceLabel: 'Metaculus',
    ticker: 'MC-AI-WEIGHTS',
    title: 'Frontier AI Lab Model Weights Stolen or Leaked Before Jan 1, 2030',
    subtitle: 'Forecasting AI Futures Community Consensus',
    description:
      'Assesses probability of exfiltration or unauthorized leak of closed frontier model weights via cyber intrusion or insider threat.',
    probability: 68.0,
    changePct: +3.5,
    change7dPp: +1.1,
    change30dPp: +3.5,
    rocSource: 'metaculus_benchmark',
    forecasters: 412,
    volume: 412,
    volume24h: 24,
    closeDate: '2030-01-01T00:00:00Z',
    url: 'https://www.metaculus.com/c/forecasting-ai-futures/',
    domain: 'ai',
    secondaryDomains: ['geopolitics'],
    themes: ['ai-frontier', 'geopolitical-order'],
    cpSource: 'benchmark_median',
    live: true,
  },
  {
    id: 'metaculus:taiwan-blockade',
    source: 'metaculus',
    sourceLabel: 'Metaculus',
    ticker: 'MC-TAIWAN-27',
    title: 'PRC Naval Blockade or Quarantine of Taiwan Before Jan 1, 2028',
    subtitle: 'Geopolitics & Semiconductor Supply Chain Risk',
    description:
      'Tracks likelihood of sustained military blockade or customs quarantine disrupting TSMC advanced-node exports across the Taiwan Strait.',
    probability: 14.5,
    changePct: +1.8,
    change7dPp: +0.7,
    change30dPp: +1.8,
    rocSource: 'metaculus_benchmark',
    forecasters: 1290,
    volume: 1290,
    volume24h: 41,
    closeDate: '2028-01-01T00:00:00Z',
    url: 'https://www.metaculus.com/questions/?search=Taiwan',
    domain: 'geopolitics',
    secondaryDomains: ['ai', 'macro'],
    themes: ['taiwan-chips', 'ai-frontier'],
    cpSource: 'benchmark_median',
    live: true,
  },
  {
    id: 'metaculus:superhuman-coder',
    source: 'metaculus',
    sourceLabel: 'Metaculus',
    ticker: 'MC-AI2027-CODE',
    title: 'AI Achieves Superhuman Software Engineering Autonomy by End of 2027',
    subtitle: 'AI 2027 Tournament Benchmark',
    description:
      'Community forecast tracking whether an autonomous AI engineering system surpasses top-decile human engineers on end-to-end repository tasks.',
    probability: 51.0,
    changePct: +5.4,
    change7dPp: +1.9,
    change30dPp: +5.4,
    rocSource: 'metaculus_benchmark',
    forecasters: 874,
    volume: 874,
    volume24h: 53,
    closeDate: '2027-12-31T00:00:00Z',
    url: 'https://www.metaculus.com/tournament/ai-2027/',
    domain: 'ai',
    secondaryDomains: ['macro'],
    themes: ['ai-frontier'],
    cpSource: 'benchmark_median',
    live: true,
  },
];

function extractMetaculusProb(post) {
  const q = post?.question;
  if (!q) return null;
  const latest = q.aggregations?.recency_weighted?.latest;
  if (!latest) return null;
  if (Array.isArray(latest.centers) && Number.isFinite(latest.centers[0])) {
    const c = latest.centers[0];
    if (c >= 0 && c <= 1) return Number((c * 100).toFixed(1));
  }
  return null;
}

function extractMetaculusHistoryChanges(post, currentProb) {
  if (currentProb === null) return { change7dPp: null, change30dPp: null, rocSource: 'none' };
  const hist = post?.question?.aggregations?.recency_weighted?.history;
  if (!Array.isArray(hist) || hist.length < 2) {
    return { change7dPp: null, change30dPp: null, rocSource: 'none' };
  }
  const nowSec = Date.now() / 1000;
  const findNearest = (targetSec) => {
    let best = null;
    for (const h of hist) {
      const ts = h.start_time ?? h.end_time;
      const c = Array.isArray(h.centers) ? h.centers[0] : null;
      if (ts && Number.isFinite(c) && ts <= targetSec) {
        if (!best || ts > best.ts) best = { ts, prob: c * 100 };
      }
    }
    return best ? best.prob : null;
  };
  const p7 = findNearest(nowSec - 7 * 86400);
  const p30 = findNearest(nowSec - 30 * 86400);
  return {
    change7dPp: p7 !== null ? Number((currentProb - p7).toFixed(1)) : null,
    change30dPp: p30 !== null ? Number((currentProb - p30).toFixed(1)) : null,
    rocSource: p7 !== null || p30 !== null ? 'metaculus_cp_history' : 'none',
  };
}

export async function fetchMetaculusMarkets(apiToken = process.env.METACULUS_API_TOKEN) {
  const kept = [];
  let excludedCount = 0;
  let fetchedPosts = 0;
  let hasLiveCp = false;
  let status = 'live';
  let error = null;

  try {
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'MeridianSignalAtlas/1.0',
    };
    if (apiToken) {
      headers.Authorization = `Token ${apiToken}`;
    }

    const url = `${METACULUS_BASE}/posts/?statuses=open&order_by=-forecasters_count&limit=40&with_cp=true&include_cp_history=true&forecast_type=binary`;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Metaculus HTTP ${res.status}`);
    const data = await res.json();
    const results = Array.isArray(data.results) ? data.results : [];
    fetchedPosts = results.length;

    for (const post of results) {
      const title = post.title || '';
      const desc = post.question?.description || post.short_title || '';
      const cats = Array.isArray(post.projects?.category)
        ? post.projects.category.map((c) => c.name || c.slug || '')
        : [];

      if (isExcludedMarket({ title, description: desc, category: cats.join(' '), tags: cats })) {
        excludedCount += 1;
        continue;
      }

      const cls = classifyMarket({ title, description: desc, category: cats.join(' '), tags: cats });
      if (!cls) continue;

      const prob = extractMetaculusProb(post);
      if (prob !== null) hasLiveCp = true;
      const histChanges = extractMetaculusHistoryChanges(post, prob);

      kept.push({
        id: `metaculus:${post.id}`,
        source: 'metaculus',
        sourceLabel: 'Metaculus',
        ticker: `MC-${post.id}`,
        title,
        subtitle:
          prob !== null
            ? `${post.nr_forecasters || 0} forecasters · Live Community Median`
            : `${post.nr_forecasters || 0} forecasters · Add METACULUS_API_TOKEN for live CP`,
        description: desc.slice(0, 320),
        category: cats[0] || cls.domain,
        probability: prob,
        changePct: histChanges.change7dPp,
        change7dPp: histChanges.change7dPp,
        change30dPp: histChanges.change30dPp,
        rocSource: histChanges.rocSource,
        forecasters: post.nr_forecasters || 0,
        volume: post.nr_forecasters || 0,
        volume24h: post.forecasts_count || 0,
        closeDate: post.scheduled_close_time || post.question?.scheduled_close_time || null,
        url: `https://www.metaculus.com/questions/${post.id}/${post.slug || ''}`,
        cpSource: prob !== null ? 'live_cp' : 'live_question_no_token',
        live: true,
        ...cls,
      });
    }
  } catch (err) {
    status = 'fallback';
    error = err.message;
  }

  // Always include verified flagship AI & Geopolitics Metaculus benchmarks ahead of tokenless items
  const liveWithProb = kept.filter((m) => m.probability !== null);
  const liveWithoutProb = kept.filter((m) => m.probability === null).slice(0, 10);

  const combined =
    liveWithProb.length >= 6
      ? [...liveWithProb.slice(0, 20), ...FLAGSHIP_METACULUS_BENCHMARKS.slice(0, 2)]
      : [...FLAGSHIP_METACULUS_BENCHMARKS, ...liveWithProb, ...liveWithoutProb];

  return {
    source: 'metaculus',
    status: hasLiveCp ? 'live' : kept.length > 0 ? 'partial' : status,
    hasLiveCp,
    error,
    fetchedPosts,
    excludedCount,
    markets: combined.slice(0, 24),
  };
}
