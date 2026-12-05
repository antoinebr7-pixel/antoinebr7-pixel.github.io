import 'dotenv/config';
import express from 'express';
import cors from 'cors';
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

const cache = new TTLCache(5 * 60 * 1000);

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
  res.json({ ok: true, service: 'meridian-signal-atlas', pipeline: '4-step', timestamp: new Date().toISOString() });
});

app.get('/api/overview', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const metaculusToken = req.headers['x-metaculus-token'] || undefined;
    const overview = await loadOverview({ forceRefresh, metaculusToken });
    const { _evidenceMap, ...publicPayload } = overview;
    res.json(publicPayload);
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

// Serve built React frontend in production
if (process.env.NODE_ENV === 'production') {
  const distDir = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Meridian Signal Atlas API running on http://localhost:${PORT}`);
});
