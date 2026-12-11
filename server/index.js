import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TTLCache } from './cache.js';
import { fetchKalshiMarkets } from './connectors/kalshi.js';
import { fetchPolymarketMarkets } from './connectors/polymarket.js';
import { fetchMetaculusMarkets } from './connectors/metaculus.js';
import { fetchMacroAssets } from './connectors/macro.js';
import { generateBriefingAnswer } from './synthesis.js';
import { runSynthesisPipeline } from './pipeline/index.js';
import { runStep3TheoryReferee, evaluateCustomWork } from './pipeline/step3_theory_referee.js';
import { runDeepTrial, getCacheStats } from './services/deep_trial_service.js';
import {
  runBookNewsLens,
  runBookNewsComparison,
  getNewsLensCacheStats,
  getEditionStatus,
  refreshDailyNewsEdition,
  PUBLIC_READ_ONLY_MODE,
  NEWS_REFRESH_INTERVAL_HOURS,
} from './services/news_lens_agent.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const cache = new TTLCache(5 * 60 * 1000);
const newsLensRateBuckets = new Map();

function hasServerLlmKey() {
  return Boolean(
    process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY
  );
}

function checkNewsLensRateLimit(req, { hasUserKeys = false } = {}) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const maxRequests = hasUserKeys || !hasServerLlmKey() ? 60 : 25;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const bucket = (newsLensRateBuckets.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (bucket.length >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket[0] + windowMs - now) / 1000));
    newsLensRateBuckets.set(ip, bucket);
    return { allowed: false, remaining: 0, retryAfterSec, ip };
  }
  bucket.push(now);
  newsLensRateBuckets.set(ip, bucket);
  return { allowed: true, remaining: maxRequests - bucket.length, retryAfterSec: 0, ip };
}

function refundNewsLensRateLimit(ip) {
  const bucket = newsLensRateBuckets.get(ip);
  if (Array.isArray(bucket) && bucket.length > 0) {
    bucket.pop();
    newsLensRateBuckets.set(ip, bucket);
  }
}

function initSse(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 10000);

  let closed = false;
  res.on('close', () => {
    closed = true;
    clearInterval(heartbeat);
  });

  const sendEvent = (eventName, payload) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const close = () => {
    clearInterval(heartbeat);
    if (!res.writableEnded) res.end();
  };

  return { sendEvent, close, isClosed: () => closed };
}

async function loadOverview({ forceRefresh = false, metaculusToken, runtimeKeys = {} } = {}) {
  const hasLlmOverride = Boolean(
    runtimeKeys.geminiApiKey || runtimeKeys.openaiApiKey || runtimeKeys.anthropicApiKey
  );
  const cacheKey = hasLlmOverride ? null : metaculusToken ? 'overview:auth' : 'overview:public';

  if (cacheKey && !forceRefresh) {
    const cached = cache.get(cacheKey);
    if (cached && !cached.stale) {
      return cached.value;
    }
  }

  const [kalshi, polymarket, metaculus, macro] = await Promise.all([
    fetchKalshiMarkets(),
    fetchPolymarketMarkets(),
    fetchMetaculusMarkets(metaculusToken || process.env.METACULUS_API_TOKEN),
    fetchMacroAssets(),
  ]);

  const rawLiveMarkets = [...kalshi.markets, ...polymarket.markets, ...metaculus.markets];

  // Execute the 4-step AI synthesis agent pipeline
  const pipeline = await runSynthesisPipeline({
    rawMarkets: rawLiveMarkets,
    macro,
    runtimeKeys,
  });

  // Sort markets cleanly with high-signal domains balanced
  pipeline.markets.sort((a, b) => {
    const aHasProb = a.probability !== null ? 1 : 0;
    const bHasProb = b.probability !== null ? 1 : 0;
    if (aHasProb !== bHasProb) return bHasProb - aHasProb;
    return (b.volume24h || 0) - (a.volume24h || 0) || (b.volume || 0) - (a.volume || 0);
  });

  const totalExcludedSports =
    (kalshi.excludedCount || 0) +
    (polymarket.excludedCount || 0) +
    (metaculus.excludedCount || 0);

  const payload = {
    updatedAt: pipeline.asOf,
    connectors: {
      kalshi: {
        status: kalshi.status,
        count: kalshi.markets.length,
        excludedSports: kalshi.excludedCount,
        error: kalshi.error,
      },
      polymarket: {
        status: polymarket.status,
        count: polymarket.markets.length,
        excludedSports: polymarket.excludedCount,
        error: polymarket.error,
      },
      metaculus: {
        status: metaculus.status,
        hasLiveCp: metaculus.hasLiveCp,
        count: metaculus.markets.length,
        excludedSports: metaculus.excludedCount,
        error: metaculus.error,
      },
      macro: {
        status: pipeline.macro.liveFeeds.length > 0 ? 'live' : 'baseline',
        liveFeeds: pipeline.macro.liveFeeds,
      },
    },
    filterAudit: {
      sportsFilterActive: true,
      excludedCount: totalExcludedSports,
      includedCount: pipeline.markets.length,
      domains: {
        geopolitics: pipeline.markets.filter((m) => m.domain === 'geopolitics').length,
        macro: pipeline.markets.filter((m) => m.domain === 'macro').length,
        ai: pipeline.markets.filter((m) => m.domain === 'ai').length,
      },
    },
    llmConfigured: Boolean(
      process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY
    ),
    pipeline: {
      totalDurationMs: pipeline.totalDurationMs,
      trace: pipeline.trace,
      quantSummary: pipeline.quantSummary,
      theoryReferee: pipeline.theoryReferee,
    },
    macro: pipeline.macro,
    markets: pipeline.markets,
    bigPicture: pipeline.bigPicture,
    _evidenceMap: pipeline.evidenceMap,
  };

  if (cacheKey) cache.set(cacheKey, payload);
  return payload;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'meridian-signal-atlas',
    pipeline: '4-step',
    newsLensEdition: getEditionStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/overview', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const metaculusToken = req.headers['x-metaculus-token'] || undefined;
    const overview = await loadOverview({ forceRefresh, metaculusToken });
    const { _evidenceMap, ...publicPayload } = overview;
    res.json({
      ...publicPayload,
      newsLensEdition: getEditionStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to aggregate market intelligence', detail: err.message });
  }
});

app.get('/api/pipeline', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const metaculusToken = req.headers['x-metaculus-token'] || undefined;
    const overview = await loadOverview({ forceRefresh, metaculusToken });
    res.json({
      asOf: overview.updatedAt,
      ...overview.pipeline,
      evidenceMap: overview._evidenceMap,
    });
  } catch (err) {
    res.status(500).json({ error: 'Pipeline execution failed', detail: err.message });
  }
});

app.post('/api/referee', async (req, res) => {
  try {
    const { apiKeys = {} } = req.body || {};
    const overview = await loadOverview({
      metaculusToken: apiKeys.metaculusToken || req.headers['x-metaculus-token'],
    });
    const referee = await runStep3TheoryReferee({
      markets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      frameworkEvidence: overview._evidenceMap,
      asOf: overview.updatedAt,
      runtimeKeys: apiKeys,
    });
    res.json(referee);
  } catch (err) {
    res.status(500).json({ error: 'Theory Referee evaluation failed', detail: err.message });
  }
});

app.get('/api/canon/cache-stats', (_req, res) => {
  res.json(getCacheStats());
});

app.post('/api/canon/:framework_id/deep-trial', async (req, res) => {
  try {
    const frameworkId = req.params.framework_id;
    const { apiKeys = {}, forceRefresh = false } = req.body || {};
    const overview = await loadOverview({
      metaculusToken: apiKeys.metaculusToken || req.headers['x-metaculus-token'],
    });
    const framework = overview.pipeline.theoryReferee.frameworks.find((f) => f.id === frameworkId);
    if (!framework) {
      return res.status(404).json({ error: `Unknown Core Council framework_id: ${frameworkId}` });
    }
    const evidenceEntry = overview._evidenceMap.find((e) => e.id === frameworkId);
    const result = await runDeepTrial({
      framework,
      boundContracts: evidenceEntry?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
      runtimeKeys: apiKeys,
      forceRefresh: Boolean(forceRefresh),
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Deep Trial execution failed', detail: err.message });
  }
});

app.get('/api/books', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const overview = await loadOverview({
      forceRefresh,
      metaculusToken: req.headers['x-metaculus-token'] || undefined,
    });
    res.json({
      asOf: overview.updatedAt,
      gradingPolicy: overview.pipeline.theoryReferee.gradingPolicy,
      count: overview.pipeline.theoryReferee.frameworks.length,
      books: overview.pipeline.theoryReferee.frameworks,
      falsifiabilityAnalysis: overview.pipeline.theoryReferee.falsifiabilityAnalysis,
      yearSummaryTable: overview.pipeline.theoryReferee.yearSummaryTable,
      ciaNicReview: overview.pipeline.theoryReferee.ciaNicReview,
      liveDivergences: overview.pipeline.theoryReferee.liveDivergences,
      goodhartBlueprint: overview.pipeline.theoryReferee.goodhartBlueprint,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load book scoreboard', detail: err.message });
  }
});

app.get('/api/books/:book_id/audit.json', async (req, res) => {
  try {
    const bookId = req.params.book_id;
    const overview = await loadOverview({
      metaculusToken: req.headers['x-metaculus-token'] || undefined,
    });
    const book = overview.pipeline.theoryReferee.frameworks.find((f) => f.id === bookId);
    if (!book) {
      return res.status(404).json({ error: `Unknown book_id: ${bookId}` });
    }
    const evidenceEntry = overview._evidenceMap.find((e) => e.id === bookId);
    const trial = await runDeepTrial({
      framework: book,
      boundContracts: evidenceEntry?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
    });
    res.setHeader('Content-Disposition', `attachment; filename="${book.id}-audit.json"`);
    res.json({
      schema: 'meridian-book-accountability-audit/v4',
      standard: 'CFA-style Explainable Narrative Risk Governance',
      auditedAt: overview.updatedAt,
      book: {
        id: book.id,
        bookTitle: book.bookTitle || book.title,
        author: book.author,
        edition: book.edition,
        publishedDate: book.publishedDate,
        publisher: book.publisher,
        isbn13: book.isbn13,
        domain: book.pillarLabel,
      },
      pairedScoreboard: {
        falsifiabilityGrade: book.falsifiabilityGrade,
        falsifiabilityScore: book.falsifiabilityScore,
        liveMarketScore: book.liveMarketScore ?? book.confidence_score,
        horizonAdjustedScore: book.horizonAdjustedScore,
        horizonMetrics: book.horizonMetrics,
        rankings: book.rankings,
        verdict: book.verdict,
        strictCapNote: book.strictCapNote,
        brierMetrics: book.brierMetrics,
        escapeHatches: book.escapeHatches,
        updatingCredit: book.updatingCredit,
        liquidityFloor: book.liquidityFloor,
      },
      lifecycle: book.lifecycle,
      lockedFirstEditionClaims: book.lockedFirstEditionClaims,
      signposts1y: book.signposts1y,
      deepTrial: trial.dossier,
      boundLiveContracts: (evidenceEntry?.contracts || []).slice(0, 8),
    });
  } catch (err) {
    res.status(500).json({ error: 'Book audit JSON export failed', detail: err.message });
  }
});

app.post('/api/referee/custom', async (req, res) => {
  try {
    const { title = '', author = '', year = '', thesis = '', apiKeys = {} } = req.body || {};
    const overview = await loadOverview({
      metaculusToken: apiKeys.metaculusToken || req.headers['x-metaculus-token'],
    });
    const verdict = await evaluateCustomWork({
      title,
      author,
      year,
      thesis,
      markets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      runtimeKeys: apiKeys,
    });
    res.json(verdict);
  } catch (err) {
    res.status(500).json({ error: 'Custom book evaluation failed', detail: err.message });
  }
});

app.post('/api/briefing', async (req, res) => {
  try {
    const { question = '', focus = 'all', apiKeys = {} } = req.body || {};
    const overview = await loadOverview({
      metaculusToken: apiKeys.metaculusToken || req.headers['x-metaculus-token'],
    });
    const result = await generateBriefingAnswer({
      question,
      focus,
      overview,
      runtimeKeys: apiKeys,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Briefing synthesis failed', detail: err.message });
  }
});

function verifyAdminSecret(req) {
  const configured = process.env.ADMIN_REFRESH_SECRET;
  if (!configured) return { ok: false, status: 403, error: 'Admin refresh disabled: set ADMIN_REFRESH_SECRET in .env' };

  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const candidate = bearer || String(req.headers['x-admin-secret'] || '').trim();
  if (!candidate) return { ok: false, status: 401, error: 'Missing admin refresh secret' };

  const a = Buffer.from(configured, 'utf8');
  const b = Buffer.from(candidate, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: 'Invalid admin refresh secret' };
  }
  return { ok: true };
}

app.get('/api/news-lens/cache-stats', (_req, res) => {
  res.json(getNewsLensCacheStats());
});

app.get('/api/news-lens/edition', (_req, res) => {
  res.json(getEditionStatus());
});

app.post('/api/admin/news-lens/refresh', async (req, res) => {
  const auth = verifyAdminSecret(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }
  try {
    const overview = await loadOverview({ forceRefresh: true });
    const result = await refreshDailyNewsEdition({ overview, force: true });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: 'Scheduled edition refresh failed', detail: err.message });
  }
});

async function handleSingleNewsLensJson(
  req,
  res,
  { bookId, topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} }
) {
  try {
    const allowLiveFetch = !PUBLIC_READ_ONLY_MODE;
    const effectiveKeys = allowLiveFetch ? apiKeys : {};
    const hasUserKeys = Boolean(
      effectiveKeys?.geminiApiKey || effectiveKeys?.openaiApiKey || effectiveKeys?.anthropicApiKey
    );
    const rl = checkNewsLensRateLimit(req, { hasUserKeys });
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        error: `Rate limit reached. Try again in ${rl.retryAfterSec}s.`,
      });
    }

    const overview = await loadOverview({
      metaculusToken: allowLiveFetch
        ? apiKeys.metaculusToken || req.headers['x-metaculus-token']
        : undefined,
    });
    const book = overview.pipeline.theoryReferee.frameworks.find((f) => f.id === bookId);
    if (!book) {
      refundNewsLensRateLimit(rl.ip);
      return res.status(404).json({ error: `Unknown book_id: ${bookId}` });
    }

    const evidenceEntry = overview._evidenceMap.find((e) => e.id === bookId);
    const result = await runBookNewsLens({
      book,
      topic,
      articleUrl: allowLiveFetch ? articleUrl : '',
      boundContracts: evidenceEntry?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
      runtimeKeys: effectiveKeys,
      forceRefresh: allowLiveFetch ? Boolean(forceRefresh) : false,
      allowLiveFetch,
    });
    if (result.cached || result.fromDailyEdition) refundNewsLensRateLimit(rl.ip);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'News Lens execution failed', detail: err.message });
  }
}

app.get('/api/books/:book_id/news-lens', (req, res) => {
  const { topic = '' } = req.query || {};
  return handleSingleNewsLensJson(req, res, {
    bookId: req.params.book_id,
    topic,
    articleUrl: '',
    forceRefresh: false,
    apiKeys: {},
  });
});

app.post('/api/books/:book_id/news-lens', (req, res) => {
  const { topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} } = req.body || {};
  return handleSingleNewsLensJson(req, res, {
    bookId: req.params.book_id,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys,
  });
});

async function handleSingleNewsLensStream(
  req,
  res,
  { bookId, topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} }
) {
  const allowLiveFetch = !PUBLIC_READ_ONLY_MODE;
  const effectiveKeys = allowLiveFetch ? apiKeys : {};
  const hasUserKeys = Boolean(
    effectiveKeys?.geminiApiKey || effectiveKeys?.openaiApiKey || effectiveKeys?.anthropicApiKey
  );
  const rl = checkNewsLensRateLimit(req, { hasUserKeys });
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      error: `Rate limit reached. Try again in ${rl.retryAfterSec}s.`,
    });
  }

  let overview;
  try {
    overview = await loadOverview({
      metaculusToken: allowLiveFetch
        ? apiKeys.metaculusToken || req.headers['x-metaculus-token']
        : undefined,
    });
  } catch (err) {
    refundNewsLensRateLimit(rl.ip);
    return res.status(500).json({ error: 'Failed to load live market baseline', detail: err.message });
  }

  const book = overview.pipeline.theoryReferee.frameworks.find((f) => f.id === bookId);
  if (!book) {
    refundNewsLensRateLimit(rl.ip);
    return res.status(404).json({ error: `Unknown book_id: ${bookId}` });
  }

  const shouldForce = allowLiveFetch && (forceRefresh === true || forceRefresh === '1' || forceRefresh === 'true');
  const sse = initSse(res);
  try {
    const evidenceEntry = overview._evidenceMap.find((e) => e.id === bookId);
    const result = await runBookNewsLens({
      book,
      topic,
      articleUrl: allowLiveFetch ? articleUrl : '',
      boundContracts: evidenceEntry?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
      runtimeKeys: effectiveKeys,
      forceRefresh: shouldForce,
      allowLiveFetch,
      onStep: (step) => sse.sendEvent('step', step),
    });
    if (result.cached || result.fromDailyEdition) refundNewsLensRateLimit(rl.ip);
    if (!sse.isClosed()) {
      sse.sendEvent('complete', result);
    }
  } catch (err) {
    if (!sse.isClosed()) {
      sse.sendEvent('error', { error: err.message || 'News Lens stream failed' });
    }
  } finally {
    sse.close();
  }
}

app.post('/api/books/:book_id/news-lens/stream', (req, res) => {
  const { topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} } = req.body || {};
  return handleSingleNewsLensStream(req, res, {
    bookId: req.params.book_id,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys,
  });
});

app.get('/api/books/:book_id/news-lens/stream', (req, res) => {
  const { topic = '', articleUrl = '', forceRefresh = '' } = req.query || {};
  return handleSingleNewsLensStream(req, res, {
    bookId: req.params.book_id,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys: {},
  });
});

async function handleCompareNewsLensJson(
  req,
  res,
  { bookAId = '', bookBId = '', topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} }
) {
  try {
    if (!bookAId || !bookBId || bookAId === bookBId) {
      return res.status(400).json({ error: 'Please select two distinct books to compare.' });
    }

    const allowLiveFetch = !PUBLIC_READ_ONLY_MODE;
    const effectiveKeys = allowLiveFetch ? apiKeys : {};
    const hasUserKeys = Boolean(
      effectiveKeys?.geminiApiKey || effectiveKeys?.openaiApiKey || effectiveKeys?.anthropicApiKey
    );
    const rl = checkNewsLensRateLimit(req, { hasUserKeys });
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        error: `Rate limit reached. Try again in ${rl.retryAfterSec}s.`,
      });
    }

    const overview = await loadOverview({
      metaculusToken: allowLiveFetch
        ? apiKeys.metaculusToken || req.headers['x-metaculus-token']
        : undefined,
    });
    const frameworks = overview.pipeline.theoryReferee.frameworks;
    const bookA = frameworks.find((f) => f.id === bookAId);
    const bookB = frameworks.find((f) => f.id === bookBId);
    if (!bookA || !bookB) {
      refundNewsLensRateLimit(rl.ip);
      return res.status(404).json({ error: 'One or both selected book IDs were not found.' });
    }

    const evA = overview._evidenceMap.find((e) => e.id === bookAId);
    const evB = overview._evidenceMap.find((e) => e.id === bookBId);
    const result = await runBookNewsComparison({
      bookA,
      bookB,
      topic,
      articleUrl: allowLiveFetch ? articleUrl : '',
      boundContractsA: evA?.contracts || [],
      boundContractsB: evB?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
      runtimeKeys: effectiveKeys,
      forceRefresh: allowLiveFetch ? Boolean(forceRefresh) : false,
      allowLiveFetch,
    });
    if (result.cached || result.fromDailyEdition) refundNewsLensRateLimit(rl.ip);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: '2-Book News Comparison failed', detail: err.message });
  }
}

app.get('/api/news-lens/compare', (req, res) => {
  const { bookAId = '', bookBId = '', topic = '' } = req.query || {};
  return handleCompareNewsLensJson(req, res, {
    bookAId,
    bookBId,
    topic,
    articleUrl: '',
    forceRefresh: false,
    apiKeys: {},
  });
});

app.post('/api/news-lens/compare', (req, res) => {
  const {
    bookAId = '',
    bookBId = '',
    topic = '',
    articleUrl = '',
    forceRefresh = false,
    apiKeys = {},
  } = req.body || {};
  return handleCompareNewsLensJson(req, res, {
    bookAId,
    bookBId,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys,
  });
});

async function handleCompareNewsLensStream(
  req,
  res,
  { bookAId = '', bookBId = '', topic = '', articleUrl = '', forceRefresh = false, apiKeys = {} }
) {
  if (!bookAId || !bookBId || bookAId === bookBId) {
    return res.status(400).json({ error: 'Please select two distinct books to compare.' });
  }

  const allowLiveFetch = !PUBLIC_READ_ONLY_MODE;
  const effectiveKeys = allowLiveFetch ? apiKeys : {};
  const hasUserKeys = Boolean(
    effectiveKeys?.geminiApiKey || effectiveKeys?.openaiApiKey || effectiveKeys?.anthropicApiKey
  );
  const rl = checkNewsLensRateLimit(req, { hasUserKeys });
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      error: `Rate limit reached. Try again in ${rl.retryAfterSec}s.`,
    });
  }

  let overview;
  try {
    overview = await loadOverview({
      metaculusToken: allowLiveFetch
        ? apiKeys.metaculusToken || req.headers['x-metaculus-token']
        : undefined,
    });
  } catch (err) {
    refundNewsLensRateLimit(rl.ip);
    return res.status(500).json({ error: 'Failed to load live market baseline', detail: err.message });
  }

  const frameworks = overview.pipeline.theoryReferee.frameworks;
  const bookA = frameworks.find((f) => f.id === bookAId);
  const bookB = frameworks.find((f) => f.id === bookBId);
  if (!bookA || !bookB) {
    refundNewsLensRateLimit(rl.ip);
    return res.status(404).json({ error: 'One or both selected book IDs were not found.' });
  }

  const shouldForce = allowLiveFetch && (forceRefresh === true || forceRefresh === '1' || forceRefresh === 'true');
  const sse = initSse(res);
  try {
    const evA = overview._evidenceMap.find((e) => e.id === bookAId);
    const evB = overview._evidenceMap.find((e) => e.id === bookBId);
    const result = await runBookNewsComparison({
      bookA,
      bookB,
      topic,
      articleUrl: allowLiveFetch ? articleUrl : '',
      boundContractsA: evA?.contracts || [],
      boundContractsB: evB?.contracts || [],
      allMarkets: overview.markets,
      quantSummary: overview.pipeline.quantSummary,
      asOf: overview.updatedAt,
      runtimeKeys: effectiveKeys,
      forceRefresh: shouldForce,
      allowLiveFetch,
      onStep: (step) => sse.sendEvent('step', step),
    });
    if (result.cached || result.fromDailyEdition) refundNewsLensRateLimit(rl.ip);
    if (!sse.isClosed()) {
      sse.sendEvent('complete', result);
    }
  } catch (err) {
    if (!sse.isClosed()) {
      sse.sendEvent('error', { error: err.message || '2-Book Comparison stream failed' });
    }
  } finally {
    sse.close();
  }
}

app.post('/api/news-lens/compare/stream', (req, res) => {
  const {
    bookAId = '',
    bookBId = '',
    topic = '',
    articleUrl = '',
    forceRefresh = false,
    apiKeys = {},
  } = req.body || {};
  return handleCompareNewsLensStream(req, res, {
    bookAId,
    bookBId,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys,
  });
});

app.get('/api/news-lens/compare/stream', (req, res) => {
  const {
    bookAId = '',
    bookBId = '',
    topic = '',
    articleUrl = '',
    forceRefresh = '',
  } = req.query || {};
  return handleCompareNewsLensStream(req, res, {
    bookAId,
    bookBId,
    topic,
    articleUrl,
    forceRefresh,
    apiKeys: {},
  });
});

// Serve built React frontend in production
if (process.env.NODE_ENV === 'production') {
  const distDir = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(
    `Meridian Signal Atlas API running on http://localhost:${PORT} (News Lens: ${
      PUBLIC_READ_ONLY_MODE ? 'Public Read-Only Edition' : 'Live'
    }, refresh every ${NEWS_REFRESH_INTERVAL_HOURS}h)`
  );

  if (process.env.DISABLE_NEWS_SCHEDULER !== '1') {
    loadOverview()
      .then((overview) => refreshDailyNewsEdition({ overview, force: false }))
      .catch((err) => {
        console.error('Initial News Lens edition warm-up failed:', err.message);
      });

    setInterval(() => {
      loadOverview({ forceRefresh: true })
        .then((overview) => refreshDailyNewsEdition({ overview, force: true }))
        .catch((err) => {
          console.error('Scheduled News Lens edition refresh failed:', err.message);
        });
    }, NEWS_REFRESH_INTERVAL_HOURS * 60 * 60 * 1000).unref();
  }
});
