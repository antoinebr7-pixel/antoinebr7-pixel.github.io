/**
 * Live Web-Connected "Read News Through This Book" & 2-Book Side-by-Side Comparator Agent.
 *
 * Capabilities:
 *  - Native LLM Web Search: Gemini (`google_search`), OpenAI Responses (`web_search`), Anthropic (`web_search_20250305`)
 *  - Zero-key fallback: Live Google News RSS + Meridian Market-Wire fallback
 *  - Anti-sycophancy auditing: Explicitly separates What Works, What Doesn't Work, Blind Spots & Tetlock Escape Hatches
 *  - 3-hour SQLite caching keyed by provider tier + book(s) + topic + articleUrl
 *  - Step-by-step live trace emission via `onStep` for SSE streaming
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  fetchGoogleNewsRss,
  fetchArticleContext,
  buildMarketWireFallback,
} from '../connectors/news_rss.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'news-lens.sqlite');

export const NEWS_REFRESH_INTERVAL_HOURS = Math.max(
  1,
  Number(process.env.NEWS_REFRESH_INTERVAL_HOURS || 12)
);
const CACHE_TTL_MS = NEWS_REFRESH_INTERVAL_HOURS * 60 * 60 * 1000;
export const PUBLIC_READ_ONLY_MODE = process.env.ALLOW_PUBLIC_LIVE_REFRESH !== 'true';

export const EDITION_TOPICS = [
  { key: 'top-news', label: "Today's Top News", queries: [] },
  { key: 'middle east & oil', label: 'Middle East & Oil', queries: ['Middle East oil Iran Hormuz OPEC energy'] },
  { key: 'ai & semiconductors', label: 'AI & Semiconductors', queries: ['artificial intelligence semiconductors Nvidia TSMC chips'] },
  { key: 'fed, inflation & markets', label: 'Fed, Inflation & Markets', queries: ['Federal Reserve inflation Treasury yields Bitcoin Gold'] },
  { key: 'china & tariffs', label: 'China & Tariffs', queries: ['China economy tariffs trade Taiwan exports'] },
];

const ICONIC_CLASHES = [
  { bookAId: 'book_end_of_world_beginning', bookBId: 'book_changing_world_order', topic: "Today's Top News" },
  { bookAId: 'book_situational_awareness', bookBId: 'book_chip_war', topic: 'AI & Semiconductors' },
  { bookAId: 'book_superforecasting', bookBId: 'book_black_swan', topic: "Today's Top News" },
  { bookAId: 'book_nic_gt2040_2021', bookBId: 'book_coming_collapse_china', topic: 'China & Tariffs' },
  { bookAId: 'book_end_of_history', bookBId: 'book_clash_of_civilizations', topic: 'Middle East & Oil' },
];

const FLAGSHIP_PREWARM_BOOKS = [
  'book_end_of_world_beginning',
  'book_changing_world_order',
  'book_situational_awareness',
  'book_chip_war',
  'book_superforecasting',
  'book_nic_gt2040_2021',
  'book_coming_collapse_china',
];

const GEMINI_MODELS = [
  ...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash', 'gemini-3.5-flash-lite']),
];

let activeEditionRefreshPromise = null;

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS news_lens_cache (
    cache_key TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    topic_key TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL,
    web_search_method TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS news_compare_cache (
    cache_key TEXT PRIMARY KEY,
    book_a_id TEXT NOT NULL,
    book_b_id TEXT NOT NULL,
    topic_key TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL,
    web_search_method TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_news_wire (
    topic_key TEXT PRIMARY KEY,
    topic_label TEXT NOT NULL,
    stories_json TEXT NOT NULL,
    web_queries_json TEXT NOT NULL,
    grounding_sources_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    web_search_method TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    next_refresh_at INTEGER NOT NULL
  );
`);

const FIT_TAGS = new Set(['EXPLAINS_WELL', 'PARTIAL_FIT', 'CONTRADICTS', 'BLIND_SPOT']);
const OVERALL_VERDICTS = new Set([
  'HIGH_EXPLANATORY_POWER',
  'SELECTIVE_FIT',
  'STRAINED_BY_FACTS',
  'BLIND_SPOT_EXPOSED',
]);

const PILLAR_DEFAULT_QUERIES = {
  geopolitics: ['geopolitics conflict sanctions trade', 'China Taiwan Iran Ukraine maritime'],
  macro: ['Federal Reserve interest rates inflation debt', 'Bitcoin Gold Brent oil Treasury yields'],
  ai: ['artificial intelligence frontier models chips Nvidia', 'AI data center power regulation OpenAI Anthropic'],
  climate: ['global energy oil grid transition climate', 'commodity supply chains food inflation power'],
  cycles: ['global economy recession geopolitics polarization', 'sovereign debt crisis demographics market shock'],
  psychology: ['forecasting prediction markets economic surprise', 'geopolitical shock market consensus miss'],
  intelligence: ['national intelligence global risks geopolitics AI', 'great power competition energy supply chain cyber'],
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'will', 'would', 'within',
  'over', 'under', 'more', 'most', 'than', 'their', 'about', 'amid', 'while', 'when',
  'what', 'which', 'how', 'why', 'not', 'are', 'was', 'were', 'has', 'have', 'had',
  'but', 'can', 'could', 'may', 'might', 'new', 'global', 'world', 'book', 'first',
]);

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function normalizeTopicKey(topic = '', articleUrl = '') {
  const raw = String(topic || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const t = !raw || /^today'?s?\s+top\s+news$/i.test(raw) ? 'top-news' : raw;
  const u = String(articleUrl || '').trim().toLowerCase();
  return u ? `${t}::url=${u}` : t;
}

function resolveProviderTier(runtimeKeys = {}) {
  if (runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY) return 'llm:gemini';
  if (runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY) return 'llm:openai';
  if (runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY) return 'llm:anthropic';
  return 'rss:deterministic';
}

export function getEditionStatus() {
  const rows = db
    .prepare(
      'SELECT topic_key, stories_json, provider, web_search_method, updated_at, next_refresh_at FROM daily_news_wire'
    )
    .all();

  let latestUpdatedAt = 0;
  let earliestNextRefresh = 0;
  let provider = 'Scheduled Snapshot (Pending Warm-up)';
  let webSearchMethod = 'google_news_rss';
  const uniqueStories = new Set();

  for (const r of rows) {
    if (r.updated_at > latestUpdatedAt) {
      latestUpdatedAt = r.updated_at;
      provider = r.provider;
      webSearchMethod = r.web_search_method;
    }
    if (!earliestNextRefresh || r.next_refresh_at < earliestNextRefresh) {
      earliestNextRefresh = r.next_refresh_at;
    }
    try {
      const arr = JSON.parse(r.stories_json);
      for (const s of arr) {
        if (s?.title) uniqueStories.add(s.title.toLowerCase());
      }
    } catch {
      // ignore malformed row
    }
  }

  return {
    ready: rows.length > 0,
    topicCount: rows.length,
    storyCount: uniqueStories.size,
    updatedAt: latestUpdatedAt ? new Date(latestUpdatedAt).toISOString() : null,
    nextRefreshAt: earliestNextRefresh ? new Date(earliestNextRefresh).toISOString() : null,
    intervalHours: NEWS_REFRESH_INTERVAL_HOURS,
    publicReadOnly: PUBLIC_READ_ONLY_MODE,
    isRefreshing: Boolean(activeEditionRefreshPromise),
    provider,
    webSearchMethod,
  };
}

export function getNewsLensCacheStats() {
  const now = Date.now();
  const single = db
    .prepare('SELECT COUNT(*) AS cnt FROM news_lens_cache WHERE expires_at > ?')
    .get(now);
  const cmp = db
    .prepare('SELECT COUNT(*) AS cnt FROM news_compare_cache WHERE expires_at > ?')
    .get(now);
  return {
    sqlitePath: DB_PATH,
    activeSingleLens: single?.cnt || 0,
    activeComparisons: cmp?.cnt || 0,
    ttlHours: NEWS_REFRESH_INTERVAL_HOURS,
    edition: getEditionStatus(),
  };
}

function getCachedSingleLens(cacheKey) {
  const row = db
    .prepare(
      'SELECT payload_json, provider, mode, web_search_method, created_at, expires_at FROM news_lens_cache WHERE cache_key = ?'
    )
    .get(cacheKey);
  if (!row || Date.now() > row.expires_at) return null;
  try {
    return {
      cached: true,
      provider: row.provider,
      mode: row.mode,
      webSearchMethod: row.web_search_method,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      ...JSON.parse(row.payload_json),
    };
  } catch {
    return null;
  }
}

function findBestEditionSingleCache(bookId, topicKey) {
  const rows = db
    .prepare(
      `SELECT cache_key, payload_json, provider, mode, web_search_method, created_at, expires_at
       FROM news_lens_cache
       WHERE book_id = ? AND topic_key = ? AND expires_at > ?
       ORDER BY CASE WHEN mode = 'llm' THEN 0 ELSE 1 END, created_at DESC
       LIMIT 1`
    )
    .all(bookId, topicKey, Date.now());
  const row = rows[0];
  if (!row) return null;
  try {
    return {
      cached: true,
      provider: row.provider,
      mode: row.mode,
      webSearchMethod: row.web_search_method,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      ...JSON.parse(row.payload_json),
    };
  } catch {
    return null;
  }
}

function saveCachedSingleLens(cacheKey, bookId, topicKey, payload, meta, customExpiresAt = null) {
  const now = Date.now();
  const expiresAt = customExpiresAt || now + CACHE_TTL_MS;
  db.prepare(
    `INSERT INTO news_lens_cache (cache_key, book_id, topic_key, payload_json, provider, mode, web_search_method, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       provider = excluded.provider,
       mode = excluded.mode,
       web_search_method = excluded.web_search_method,
       created_at = excluded.created_at,
       expires_at = excluded.expires_at`
  ).run(
    cacheKey,
    bookId,
    topicKey,
    JSON.stringify(payload),
    meta.provider,
    meta.mode,
    meta.webSearchMethod,
    now,
    expiresAt
  );
  return {
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

function getCachedComparison(cacheKey) {
  const row = db
    .prepare(
      'SELECT payload_json, provider, mode, web_search_method, created_at, expires_at FROM news_compare_cache WHERE cache_key = ?'
    )
    .get(cacheKey);
  if (!row || Date.now() > row.expires_at) return null;
  try {
    return {
      cached: true,
      provider: row.provider,
      mode: row.mode,
      webSearchMethod: row.web_search_method,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      ...JSON.parse(row.payload_json),
    };
  } catch {
    return null;
  }
}

function findBestEditionCompareCache(bookAId, bookBId, topicKey) {
  const rows = db
    .prepare(
      `SELECT cache_key, payload_json, provider, mode, web_search_method, created_at, expires_at
       FROM news_compare_cache
       WHERE book_a_id = ? AND book_b_id = ? AND topic_key = ? AND expires_at > ?
       ORDER BY CASE WHEN mode = 'llm' THEN 0 ELSE 1 END, created_at DESC
       LIMIT 1`
    )
    .all(bookAId, bookBId, topicKey, Date.now());
  const row = rows[0];
  if (!row) return null;
  try {
    return {
      cached: true,
      provider: row.provider,
      mode: row.mode,
      webSearchMethod: row.web_search_method,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      ...JSON.parse(row.payload_json),
    };
  } catch {
    return null;
  }
}

function saveCachedComparison(cacheKey, bookAId, bookBId, topicKey, payload, meta, customExpiresAt = null) {
  const now = Date.now();
  const expiresAt = customExpiresAt || now + CACHE_TTL_MS;
  db.prepare(
    `INSERT INTO news_compare_cache (cache_key, book_a_id, book_b_id, topic_key, payload_json, provider, mode, web_search_method, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       provider = excluded.provider,
       mode = excluded.mode,
       web_search_method = excluded.web_search_method,
       created_at = excluded.created_at,
       expires_at = excluded.expires_at`
  ).run(
    cacheKey,
    bookAId,
    bookBId,
    topicKey,
    JSON.stringify(payload),
    meta.provider,
    meta.mode,
    meta.webSearchMethod,
    now,
    expiresAt
  );
  return {
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

function loadStoriesFromDailyWire(topicKey, rawTopic = '') {
  const exactRow = db
    .prepare(
      'SELECT stories_json, web_queries_json, grounding_sources_json, provider, web_search_method, updated_at, next_refresh_at FROM daily_news_wire WHERE topic_key = ?'
    )
    .get(topicKey);

  if (exactRow) {
    try {
      return {
        stories: JSON.parse(exactRow.stories_json),
        webQueries: JSON.parse(exactRow.web_queries_json),
        groundingSources: JSON.parse(exactRow.grounding_sources_json),
        provider: exactRow.provider,
        webSearchMethod: exactRow.web_search_method,
        updatedAt: exactRow.updated_at,
        nextRefreshAt: exactRow.next_refresh_at,
      };
    } catch {
      // fall through
    }
  }

  const allRows = db
    .prepare(
      'SELECT topic_key, stories_json, web_queries_json, grounding_sources_json, provider, web_search_method, updated_at, next_refresh_at FROM daily_news_wire ORDER BY updated_at DESC'
    )
    .all();

  if (allRows.length === 0) return null;

  const keywords = String(rawTopic || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

  const seenUrls = new Set();
  const pool = [];
  let topNewsRow = allRows[0];

  for (const r of allRows) {
    if (r.topic_key === 'top-news') topNewsRow = r;
    try {
      const list = JSON.parse(r.stories_json);
      for (const s of list) {
        const key = (s.url || s.title || '').toLowerCase();
        if (!key || seenUrls.has(key)) continue;
        seenUrls.add(key);
        let matchScore = 0;
        if (keywords.length > 0) {
          const hay = `${s.title || ''} ${s.snippet || ''} ${s.source || ''}`.toLowerCase();
          for (const k of keywords) {
            if (hay.includes(k)) matchScore += 1;
          }
        }
        pool.push({ story: s, matchScore, isTop: r.topic_key === 'top-news' });
      }
    } catch {
      // ignore malformed row
    }
  }

  if (keywords.length > 0) {
    pool.sort((a, b) => b.matchScore - a.matchScore || (b.isTop ? 1 : 0) - (a.isTop ? 1 : 0));
  }

  const chosen = pool.slice(0, 7).map((x) => x.story);
  if (chosen.length === 0) return null;

  return {
    stories: chosen,
    webQueries: keywords.length ? [`snapshot-filter: ${rawTopic}`] : JSON.parse(topNewsRow.web_queries_json || '[]'),
    groundingSources: chosen.map((s) => ({ title: s.title, url: s.url })),
    provider: topNewsRow.provider,
    webSearchMethod: topNewsRow.web_search_method,
    updatedAt: topNewsRow.updated_at,
    nextRefreshAt: topNewsRow.next_refresh_at,
  };
}

/**
 * Extracts and parses the outermost JSON object from raw LLM output (handles markdown fences and prose wrapping).
 */
export function extractJsonObject(rawText = '') {
  if (!rawText || typeof rawText !== 'string') return null;

  const stripped = rawText
    .replace(/```json\s*/gi, '```')
    .replace(/```/g, '')
    .trim();

  try {
    const direct = JSON.parse(stripped);
    if (direct && typeof direct === 'object') return direct;
  } catch {
    // scan for balanced outermost object
  }

  for (let start = 0; start < stripped.length; start++) {
    if (stripped[start] !== '{') continue;
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = start; i < stripped.length; i++) {
      const ch = stripped[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            const candidate = stripped.slice(start, i + 1);
            try {
              const parsed = JSON.parse(candidate);
              if (parsed && typeof parsed === 'object') return parsed;
            } catch {
              break;
            }
          }
        }
      }
    }
  }

  return null;
}

function cleanPatternTerms(matchPatterns = []) {
  const terms = [];
  for (const raw of matchPatterns) {
    const parts = String(raw || '').split('|');
    for (const part of parts) {
      const cleaned = part
        .replace(/\\b/g, '')
        .replace(/\\\./g, '.')
        .replace(/\\s\+/g, ' ')
        .replace(/\.\*/g, ' ')
        .replace(/[()[\]?+*^$]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 3 && !STOPWORDS.has(cleaned.toLowerCase())) {
        terms.push(cleaned);
      }
    }
  }
  return [...new Set(terms)];
}

function extractPhraseKeywords(text = '', maxWords = 4) {
  const words = String(text || '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()));
  return [...new Set(words)].slice(0, maxWords);
}

/**
 * Generates both confirming and disconfirming search queries for a book (preventing confirmation bias).
 */
export function buildBookQueryPlan(book, { topic = '', articleContext = null } = {}) {
  const cleanTopic = String(topic || '').trim();
  const isCustomTopic = cleanTopic && !/^today'?s?\s+top\s+news$/i.test(cleanTopic);

  const patternTerms = cleanPatternTerms(book.matchPatterns || []);
  const thesisTerms = extractPhraseKeywords(book.tagline, 4);
  const counterTerms = extractPhraseKeywords(book.counterThesis, 4);

  const confirmingQueries = [];
  const disconfirmingQueries = [];

  if (articleContext?.title) {
    const shortTitle = articleContext.title.split(/\s+/).slice(0, 8).join(' ');
    if (shortTitle) confirmingQueries.push(shortTitle);
  }

  if (isCustomTopic) {
    confirmingQueries.push(cleanTopic);
    const anchor = patternTerms[0] || thesisTerms[0] || '';
    if (anchor && !cleanTopic.toLowerCase().includes(anchor.toLowerCase())) {
      confirmingQueries.push(`${cleanTopic} ${anchor}`);
    }
    const counterHint = counterTerms.slice(0, 2).join(' ') || 'data debate';
    disconfirmingQueries.push(`${cleanTopic} ${counterHint}`);
  } else {
    const pDefaults = PILLAR_DEFAULT_QUERIES[book.pillar] || PILLAR_DEFAULT_QUERIES.geopolitics;
    const primaryTerms = patternTerms.slice(0, 3).join(' ') || thesisTerms.slice(0, 3).join(' ');
    if (primaryTerms) confirmingQueries.push(primaryTerms);
    confirmingQueries.push(pDefaults[0]);

    const counterQuery =
      counterTerms.length >= 2
        ? counterTerms.slice(0, 3).join(' ')
        : pDefaults[1] || `${patternTerms[0] || book.pillarLabel} resilience`;
    disconfirmingQueries.push(counterQuery);
  }

  const allQueries = [...new Set([...confirmingQueries, ...disconfirmingQueries].filter(Boolean))].slice(0, 4);
  return {
    confirmingQueries: [...new Set(confirmingQueries)].slice(0, 2),
    disconfirmingQueries: [...new Set(disconfirmingQueries)].slice(0, 2),
    allQueries,
  };
}

function buildComparisonQueryPlan(bookA, bookB, { topic = '', articleContext = null } = {}) {
  const planA = buildBookQueryPlan(bookA, { topic, articleContext });
  const planB = buildBookQueryPlan(bookB, { topic, articleContext });
  const merged = [];
  const maxLen = Math.max(planA.allQueries.length, planB.allQueries.length);
  for (let i = 0; i < maxLen; i++) {
    if (planA.allQueries[i]) merged.push(planA.allQueries[i]);
    if (planB.allQueries[i]) merged.push(planB.allQueries[i]);
  }
  return {
    confirmingQueries: [...new Set([...planA.confirmingQueries, ...planB.confirmingQueries])].slice(0, 2),
    disconfirmingQueries: [...new Set([...planA.disconfirmingQueries, ...planB.disconfirmingQueries])].slice(0, 2),
    allQueries: [...new Set(merged)].slice(0, 4),
  };
}

function dedupeSources(sources = []) {
  const seen = new Set();
  const out = [];
  for (const s of sources) {
    const url = String(s?.url || '').trim();
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    out.push({ title: String(s.title || url).trim(), url });
  }
  return out.slice(0, 14);
}

/**
 * Calls configured LLM provider with native server-side web search enabled.
 */
async function callLlmWithNativeWebSearch({ systemPrompt, userPrompt, runtimeKeys = {} }) {
  const geminiKey = runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY;
  const openaiKey = runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY;
  const anthropicKey = runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
  const attempts = [];

  // 1. Gemini + native google_search grounding (active when using direct API key)
  // Note: Never combine `responseMimeType: 'application/json'` with `tools: [{ google_search: {} }]`
  if (geminiKey) {
    const model = GEMINI_MODELS[0];
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 8192 },
          }),
          signal: AbortSignal.timeout(45000),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText =
          data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
        const parsed = extractJsonObject(rawText);
        const gm = data.candidates?.[0]?.groundingMetadata || {};
        const webQueries = Array.isArray(gm.webSearchQueries) ? gm.webSearchQueries : [];
        const groundingSources = dedupeSources(
          (gm.groundingChunks || []).map((c) => ({
            title: c?.web?.title || c?.web?.uri,
            url: c?.web?.uri,
          }))
        );
        if (parsed) {
          return {
            parsed,
            provider: `Gemini ${model.replace(/^gemini-/, '')} (Google Search Grounded)`,
            webSearchMethod: 'gemini_google_search',
            webQueries,
            groundingSources,
          };
        }
        attempts.push('Gemini returned non-JSON output');
      } else {
        attempts.push(`Gemini HTTP ${res.status}`);
      }
    } catch (err) {
      attempts.push(`Gemini error: ${err.message}`);
    }
  }

  // 2. OpenAI Responses API + web_search tool
  if (openaiKey) {
    const configs = [
      { model: 'gpt-4.1-mini', toolType: 'web_search' },
      { model: 'gpt-4o-mini', toolType: 'web_search_preview' },
    ];
    for (const cfg of configs) {
      try {
        const res = await fetch('https://api.openai.com/v1/responses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            instructions: systemPrompt,
            input: userPrompt,
            tools: [{ type: cfg.toolType }],
            max_output_tokens: 4096,
          }),
          signal: AbortSignal.timeout(45000),
        });

        if (res.ok) {
          const data = await res.json();
          const outputItems = Array.isArray(data.output) ? data.output : [];
          let rawText = typeof data.output_text === 'string' ? data.output_text : '';
          const webQueries = [];
          const citations = [];

          for (const item of outputItems) {
            if (item.type === 'web_search_call' && item.action?.query) {
              webQueries.push(item.action.query);
            }
            if (item.type === 'message' && Array.isArray(item.content)) {
              for (const c of item.content) {
                if (c.type === 'output_text') {
                  if (!rawText && c.text) rawText += `${c.text}\n`;
                  if (Array.isArray(c.annotations)) {
                    for (const ann of c.annotations) {
                      if (ann.type === 'url_citation' && ann.url) {
                        citations.push({ title: ann.title || ann.url, url: ann.url });
                      }
                    }
                  }
                }
              }
            }
          }

          const parsed = extractJsonObject(rawText);
          if (parsed) {
            return {
              parsed,
              provider: `OpenAI ${cfg.model} (Web Search)`,
              webSearchMethod: 'openai_web_search',
              webQueries: [...new Set(webQueries)],
              groundingSources: dedupeSources(citations),
            };
          }
          attempts.push(`OpenAI ${cfg.model} returned non-JSON output`);
          break;
        } else {
          attempts.push(`OpenAI ${cfg.model} HTTP ${res.status}`);
          if (res.status !== 400 && res.status !== 404) break;
        }
      } catch (err) {
        attempts.push(`OpenAI ${cfg.model}: ${err.message}`);
        break;
      }
    }
  }

  // 3. Anthropic Messages API + web_search_20250305 tool
  if (anthropicKey) {
    const models = ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest'];
    for (const model of models) {
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': anthropicKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: 4096,
            system: systemPrompt,
            tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }],
            messages: [{ role: 'user', content: userPrompt }],
          }),
          signal: AbortSignal.timeout(45000),
        });

        if (res.ok) {
          const data = await res.json();
          const blocks = Array.isArray(data.content) ? data.content : [];
          const rawText = blocks
            .filter((b) => b.type === 'text' && b.text)
            .map((b) => b.text)
            .join('\n');
          const webQueries = blocks
            .filter((b) => b.type === 'server_tool_use' && b.name === 'web_search' && b.input?.query)
            .map((b) => b.input.query);
          const citations = blocks
            .filter((b) => b.type === 'web_search_tool_result' && Array.isArray(b.content))
            .flatMap((b) => b.content)
            .filter((c) => c?.url)
            .map((c) => ({ title: c.title || c.url, url: c.url }));

          const parsed = extractJsonObject(rawText);
          if (parsed) {
            return {
              parsed,
              provider: `Anthropic ${model} (Web Search)`,
              webSearchMethod: 'anthropic_web_search',
              webQueries: [...new Set(webQueries)],
              groundingSources: dedupeSources(citations),
            };
          }
          attempts.push(`Anthropic ${model} returned non-JSON output`);
          break;
        } else {
          attempts.push(`Anthropic ${model} HTTP ${res.status}`);
          if (res.status !== 404) break;
        }
      } catch (err) {
        attempts.push(`Anthropic ${model}: ${err.message}`);
        break;
      }
    }
  }

  return { parsed: null, attempts };
}

/**
 * Secondary LLM fallback without web tool: synthesizes over the live Google News RSS articles.
 */
async function callLlmWithoutWebTool({ systemPrompt, userPrompt, runtimeKeys = {} }) {
  const geminiKey = runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY;
  const openaiKey = runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY;
  const anthropicKey = runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

  if (geminiKey) {
    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${geminiKey}`,
            },
            body: JSON.stringify({
              model,
              reasoning_effort: 'low',
              temperature: 0.3,
              max_tokens: 8192,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
            }),
            signal: AbortSignal.timeout(45000),
          }
        );
        if (res.ok) {
          const d = await res.json();
          const parsed = extractJsonObject(d.choices?.[0]?.message?.content || '');
          if (parsed) {
            return {
              parsed,
              provider: `Gemini (${model}, Live RSS + Market Wire)`,
              webSearchMethod: 'llm_over_rss',
            };
          }
          console.warn(`[news-lens] Gemini ${model} returned non-JSON content`);
        } else {
          const errText = await res.text().catch(() => '');
          console.warn(`[news-lens] Gemini ${model} HTTP ${res.status}: ${errText.slice(0, 200)}`);
        }
      } catch (err) {
        console.warn(`[news-lens] Gemini ${model} error:`, err?.message || err);
      }
    }
  }

  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        const d = await res.json();
        const parsed = extractJsonObject(d.choices?.[0]?.message?.content);
        if (parsed) {
          return {
            parsed,
            provider: 'OpenAI GPT-4o-mini (over Live RSS)',
            webSearchMethod: 'llm_over_rss',
          };
        }
      }
    } catch {
      // fall through
    }
  }

  if (anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-latest',
          max_tokens: 4096,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        const d = await res.json();
        const parsed = extractJsonObject(d.content?.map((c) => c.text || '').join(''));
        if (parsed) {
          return {
            parsed,
            provider: 'Anthropic Claude (over Live RSS)',
            webSearchMethod: 'llm_over_rss',
          };
        }
      }
    } catch {
      // fall through
    }
  }

  return null;
}

function summarizeBookContext(book, boundContracts = []) {
  return {
    id: book.id,
    bookTitle: book.bookTitle || book.title,
    author: book.author,
    year: book.year,
    pillar: book.pillarLabel,
    thesis: book.tagline,
    counterThesis: book.counterThesis,
    verdict: book.verdict,
    falsifiabilityGrade: book.falsifiabilityGrade,
    liveScore: book.confidence_score,
    horizonAdjustedScore: book.horizonAdjustedScore,
    escapeHatches: book.escapeHatches || [],
    escapeHatchDetail: book.escapeHatchDetail,
    lockedClaims: (book.lockedFirstEditionClaims || []).slice(0, 4).map((c) => ({
      claim: c.claim,
      status: c.status,
      deadline: c.deadline,
      liveMarketCheck: c.liveMarketCheck,
    })),
    signposts1y: (book.signposts1y || []).slice(0, 3),
    boundContracts: boundContracts.slice(0, 5).map((c) => ({
      source: c.source,
      title: c.title,
      probability: `${c.probability}%`,
      delta7dPp: c.delta7dPp,
    })),
  };
}

function buildSingleLensSystemPrompt() {
  return `You are Meridian's Web-Connected Epistemic News Filter.
Your task: read TODAY'S live news (using web search plus the provided RSS/market wire context) THROUGH THE EXACT WORLDVIEW OF ONE SPECIFIC BOOK — acting like a sharp, anti-sycophantic analyst.

STRICT RULES:
1. Search the live web for BOTH news that supports this book's mechanism AND news that contradicts or exposes blind spots in this book's model.
2. Never use generic textbook filler (e.g., do NOT write vague phrases like "captures the surface tension", "treats it through a lens that oversimplifies", or "serves as temporary noise"). In every story, explicitly name concrete actors, policies, companies, institutions, or figures from THAT SPECIFIC HEADLINE and trace how they confirm or collide with a named mechanism or claim from the book.
3. For every story, clearly distinguish:
   - How the book's specific causal mechanism explains (or misreads) the exact headline actors & policy move
   - What works (concrete named mechanism/claim validated by today's facts)
   - What doesn't work (empirical friction, counter-evidence, or triggered Tetlock/Popper escape hatch)
4. Include 5 to 6 real, current, non-sports news stories with verified clickable https:// URLs.
5. Cross-check stories ONLY against genuinely relevant Kalshi, Polymarket, Metaculus, or macro data provided; if no prediction market contract directly fits a headline, cite the Macro Pulse benchmark instead of forcing a tenuous market link.
6. Output ONLY a single raw JSON object (no markdown fences, no commentary outside JSON) matching this schema:
{
  "overallFitScore": 0,
  "overallVerdict": "HIGH_EXPLANATORY_POWER | SELECTIVE_FIT | STRAINED_BY_FACTS | BLIND_SPOT_EXPOSED",
  "headlineVerdict": "1-sentence sharp editorial verdict on how well this book explains today's news.",
  "executiveSummary": "2-3 sentences synthesizing what specific headlines this book explains today vs. where reality diverges.",
  "uniqueLensInsight": "1-2 punchy sentences explaining the single most non-obvious or contrarian insight about TODAY'S news that ONLY this book's worldview surfaces compared to standard consensus commentary.",
  "whatWorksSummary": ["Specific headline-anchored bullet 1", "Bullet 2", "Bullet 3"],
  "whatDoesNotWorkSummary": ["Specific headline-anchored bullet 1", "Bullet 2", "Bullet 3"],
  "escapeHatchAlert": "Specific escape hatch an advocate would be tempted to use today, and why to resist it.",
  "whatBookPredictsNext": "Concrete 3-12 month falsifiable prediction this book implies from today's headlines, contrasted with live odds.",
  "stories": [
    {
      "headline": "Exact news headline",
      "source": "Publisher",
      "publishedAt": "ISO date or today date",
      "url": "https://...",
      "fit": "EXPLAINS_WELL | PARTIAL_FIT | CONTRADICTS | BLIND_SPOT",
      "fitScore": 0,
      "bookExplanation": "Concrete explanation naming the headline's specific actors/policy and mapping them to the book's mechanism.",
      "whatWorks": "Specific causal claim from the book validated by facts in this story.",
      "whatDoesNotWork": "Specific empirical pushback, missing variable, or adaptive actor breaking the book's forecast.",
      "escapeHatchRisk": "Named escape hatch if applicable, else empty string",
      "marketCrossCheck": "Directly relevant prediction market contract or Macro Pulse benchmark"
    }
  ]
}`;
}

function buildCompareSystemPrompt() {
  return `You are Meridian's Side-by-Side Worldview Referee.
Your task: search TODAY'S live news and evaluate the EXACT SAME 5 to 6 current stories through TWO COMPETING BOOKS simultaneously.

STRICT RULES:
1. Search the live web (or use the provided live news wire) for today's most revealing non-sports stories on the shared topic.
2. Ban generic boilerplate (never write phrases like "captures the surface tension", "oversimplifies countervailing forces", or "both books treat this similarly"). Reference specific headline actors, policies, data points, and each book's distinct causal chain.
3. Evaluate Book A and Book B fairly, adversarially, and without sycophancy on the EXACT SAME stories.
4. Explicitly expose where both books agree, their deepest causal clash, what NEITHER book explains (shared blind spot), and the unique non-obvious takeaway uncovered by putting these two books side by side on today's wire.
5. Output ONLY a single raw JSON object (no markdown fences, no commentary outside JSON) matching this schema:
{
  "sharedTopic": "Topic string",
  "headToHead": {
    "winner": "bookA | bookB | split",
    "winnerLabel": "Short label naming which book explains today better (or Split Verdict)",
    "fitScoreA": 0,
    "fitScoreB": 0,
    "summary": "2-3 sentence editorial comparison anchored in today's specific headlines.",
    "uniqueLensInsight": "1-2 punchy sentences revealing the unique synthesis or clash about today's news that only comparing these two books surfaces.",
    "whereBothAgree": ["Shared point 1", "Shared point 2"],
    "coreClash": "Deepest causal disagreement between Book A and Book B today, naming specific events.",
    "sharedBlindSpot": "What neither book's framework adequately explains in today's news."
  },
  "bookA": {
    "overallFitScore": 0,
    "overallVerdict": "HIGH_EXPLANATORY_POWER | SELECTIVE_FIT | STRAINED_BY_FACTS | BLIND_SPOT_EXPOSED",
    "executiveSummary": "2 concrete sentences",
    "whatWorksSummary": ["Bullet 1", "Bullet 2"],
    "whatDoesNotWorkSummary": ["Bullet 1", "Bullet 2"],
    "escapeHatchAlert": "1 sentence",
    "whatBookPredictsNext": "1-2 sentences"
  },
  "bookB": {
    "overallFitScore": 0,
    "overallVerdict": "HIGH_EXPLANATORY_POWER | SELECTIVE_FIT | STRAINED_BY_FACTS | BLIND_SPOT_EXPOSED",
    "executiveSummary": "2 concrete sentences",
    "whatWorksSummary": ["Bullet 1", "Bullet 2"],
    "whatDoesNotWorkSummary": ["Bullet 1", "Bullet 2"],
    "escapeHatchAlert": "1 sentence",
    "whatBookPredictsNext": "1-2 sentences"
  },
  "storyComparisons": [
    {
      "headline": "Exact headline",
      "source": "Publisher",
      "publishedAt": "ISO date",
      "url": "https://...",
      "marketCrossCheck": "Directly relevant live market contract or Macro Pulse cross-check",
      "clashNote": "Concrete reason Book A and Book B read this headline's specific actors and trajectory differently.",
      "bookA": {
        "fit": "EXPLAINS_WELL | PARTIAL_FIT | CONTRADICTS | BLIND_SPOT",
        "fitScore": 0,
        "bookExplanation": "How Book A explains this headline's specific events",
        "whatWorks": "What works for Book A here",
        "whatDoesNotWork": "What fails or misses for Book A here",
        "escapeHatchRisk": ""
      },
      "bookB": {
        "fit": "EXPLAINS_WELL | PARTIAL_FIT | CONTRADICTS | BLIND_SPOT",
        "fitScore": 0,
        "bookExplanation": "How Book B explains this headline's specific events",
        "whatWorks": "What works for Book B here",
        "whatDoesNotWork": "What fails or misses for Book B here",
        "escapeHatchRisk": ""
      }
    }
  ]
}`;
}

const GENERIC_MARKET_WORDS = new Set([
  'the', 'and', 'for', 'are', 'with', 'that', 'this', 'from', 'will', 'would', 'could', 'should',
  'have', 'has', 'had', 'been', 'being', 'into', 'over', 'after', 'before', 'amid', 'about',
  'against', 'than', 'then', 'when', 'where', 'what', 'which', 'while', 'more', 'most', 'less',
  'many', 'much', 'very', 'just', 'only', 'also', 'even', 'still', 'back', 'down', 'out', 'off',
  'all', 'new', 'next', 'now', 'today', 'year', 'years', 'month', 'months', 'week', 'weeks',
  'says', 'said', 'say', 'warn', 'warns', 'warned', 'report', 'reports', 'show', 'shows',
  'loom', 'looms', 'meet', 'meeting', 'play', 'nice', 'tune', 'hurt', 'hurting', 'save',
  'grow', 'growing', 'hit', 'hard', 'harder', 'extend', 'aim', 'plan', 'plans', 'call', 'calls',
  'make', 'makes', 'made', 'take', 'takes', 'took', 'keep', 'keeps', 'give', 'gives',
  'trump', 'biden', 'harris', 'xi', 'china', 'chinese', 'us', 'usa', 'american', 'america',
  'washington', 'beijing', 'president', 'regime', 'world', 'global', 'market', 'markets',
  'economy', 'economic', 'trade', 'policy', 'growth', 'rate', 'rates', 'debt', 'risk',
  'crisis', 'power', 'order', 'war', 'conflict', 'state', 'states', 'govt', 'government',
  'official', 'officials', 'deal', 'talks', 'talk', 'truce', 'balanced', 'growing', 'toolkit',
  'retaliatory', 'capacity', 'excess', 'another', 'card', '2025', '2026', '2027', '2028', 'percent',
]);

const HIGH_SPECIFICITY_MARKET_TOKENS = new Set([
  'hormuz', 'taiwan', 'tsmc', 'nvidia', 'fomc', 'bitcoin', 'btc', 'brent', 'deepseek',
  'openai', 'anthropic', 'nato', 'ukraine', 'iran', 'iranian', 'israel', 'gaza', 'ceasefire',
  'recession', 'inflation', 'cpi', 'semiconductor', 'semiconductors', 'tariff', 'tariffs',
  'lithium', 'copper', 'nuclear', 'glp-1', 'ozempic', 'spacex', 'starship', 'fed',
]);

function escapeMarketRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function truncateAtWord(str = '', maxLen = 120) {
  const text = String(str || '').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${clean.replace(/[,:;—–\-\s]+$/, '')}…`;
}

function naturalPillarPhrase(book = {}) {
  const raw = String(book.pillarLabel || 'structural').trim();
  const mapped = {
    'CIA / NIC Reports': 'intelligence-assessment',
    Geopolitics: 'geopolitical fragility',
    'Macro & Markets': 'macro-financial cycle',
    'AI & Compute': 'exponential compute',
    'Tech & Innovation': 'technological diffusion',
    'History & Institutions': 'institutional cycle',
    'Climate & Energy': 'energy-transition',
    Demographics: 'demographic structure',
  };
  if (mapped[raw]) return mapped[raw];
  return raw.toLowerCase().replace(/\s*\/\s*/g, '-');
}

export function matchBestContractForHeadline(headline = '', boundContracts = [], allMarkets = [], quantSummary = null) {
  const headlineLower = String(headline || '').toLowerCase();
  const rawWords = headlineLower
    .replace(/[^a-z0-9.\-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.\-]+|[.\-]+$/g, ''))
    .filter((w) => w.length >= 3 && !GENERIC_MARKET_WORDS.has(w));
  const substantiveTokens = [...new Set(rawWords)];

  const headlineDiscussesRemoval = /\b(impeach|resign|removed from office|removal|oust|step down|leave office|25th amendment)\b/i.test(
    headlineLower
  );

  const seenIds = new Set();
  const pool = [];
  for (const m of boundContracts) {
    if (!m || m.probability === null || m.probability === undefined) continue;
    const key = m.id || m.title;
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    pool.push({ contract: m, isBound: true });
  }
  for (const m of allMarkets.filter((x) => x && x.probability !== null && x.probability !== undefined).slice(0, 40)) {
    const key = m.id || m.title;
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    pool.push({ contract: m, isBound: false });
  }

  let best = null;
  let bestScore = 0;

  for (const { contract: m, isBound } of pool) {
    const text = `${m.title || ''} ${m.subtitle || ''}`.toLowerCase();

    if (/\b(out as president|impeach|resign|removed from office|step down)\b/i.test(text) && !headlineDiscussesRemoval) {
      continue;
    }

    const matchedTokens = [];
    for (const tok of substantiveTokens) {
      const rx = new RegExp(`\\b${escapeMarketRegex(tok)}\\b`, 'i');
      if (rx.test(text)) matchedTokens.push(tok);
    }

    const hasHighSpec = matchedTokens.some((tok) => HIGH_SPECIFICITY_MARKET_TOKENS.has(tok));
    if (matchedTokens.length < 2 && !hasHighSpec) {
      continue;
    }

    const rankScore = matchedTokens.length * 2 + (hasHighSpec ? 1.5 : 0) + (isBound ? 0.5 : 0);
    if (rankScore > bestScore) {
      bestScore = rankScore;
      best = m;
    }
  }

  if (best && bestScore > 0) {
    const src = best.sourceLabel || best.source || 'Market';
    const d7 = best.delta7dPp ?? best.quant?.delta7dPp;
    const dStr = d7 !== null && d7 !== undefined ? ` (${d7 >= 0 ? '+' : ''}${d7}pp 7d)` : '';
    return `[${src}] "${best.title}" priced at ${best.probability}%${dStr}`;
  }

  if (quantSummary?.brent && quantSummary?.us10y) {
    return `Macro Pulse: Brent $${quantSummary.brent.current}/bbl · US10Y ${quantSummary.us10y.current}% · BTC $${Math.round(quantSummary.btc.current).toLocaleString()} · Gold $${Math.round(quantSummary.gold.current).toLocaleString()}/oz`;
  }
  return 'Cross-checked against Meridian prediction-market and macro baseline.';
}

function detectBookPolarity(book) {
  const txt = `${book.tagline || ''} ${book.bookTitle || ''}`.toLowerCase();
  const doomRx = /\b(collapse|break|crash|crisis|war|broke|bankrupt|declin|trap|apocalypse|end of|stagflation|debas|fragil|threat|clash|bust|doom)\b/;
  const optimistRx = /\b(singularity|exponential|progress|hope|abundance|superforecasting|clearing the air|better than you think|scaling|growth)\b/;
  if (optimistRx.test(txt) && !doomRx.test(txt)) return 'optimist';
  if (doomRx.test(txt)) return 'bearish';
  return 'analytical';
}

function buildDeterministicStoryAnalysis(story, book, { boundContracts = [], allMarkets = [], quantSummary = null, index = 0 } = {}) {
  const text = `${story.title || ''} ${story.snippet || ''}`.toLowerCase();
  const patternTerms = cleanPatternTerms(book.matchPatterns || []).map((t) => t.toLowerCase());
  const thesisTokens = extractPhraseKeywords(book.tagline, 8).map((t) => t.toLowerCase());
  const counterTokens = extractPhraseKeywords(book.counterThesis, 8).map((t) => t.toLowerCase());

  let domainHits = 0;
  for (const term of patternTerms) {
    if (text.includes(term)) domainHits += 1;
  }
  let thesisHits = 0;
  for (const tok of thesisTokens) {
    if (text.includes(tok)) thesisHits += 1;
  }
  let counterHits = 0;
  for (const tok of counterTokens) {
    if (text.includes(tok)) counterHits += 1;
  }

  const polarity = detectBookPolarity(book);
  const crisisSignals = (text.match(/\b(war|strike|tariff|sanction|deficit|inflation|hike|surge|conflict|crisis|blockade|attack|shortage|risk|stall|miss|debt|hack|leak)\b/g) || []).length;
  const stabilitySignals = (text.match(/\b(ceasefire|deal|agreement|growth|rally|rebound|cut|easing|stabiliz|breakthrough|record|expand|resilient|peace|cool)\b/g) || []).length;

  let alignmentBias = 0;
  if (polarity === 'bearish') {
    alignmentBias = crisisSignals - stabilitySignals;
  } else if (polarity === 'optimist') {
    alignmentBias = stabilitySignals - crisisSignals;
  } else {
    alignmentBias = thesisHits - counterHits;
  }

  const claims = book.lockedFirstEditionClaims || [];
  const confirmedClaim = claims.find((c) => c.status === 'CONFIRMED') || claims[0];
  const refutedClaim = claims.find((c) => c.status === 'REFUTED') || claims[1] || claims[0];
  const escapeHatch = (book.escapeHatches || [])[0] || '';

  let fit;
  let fitScore;

  if (domainHits === 0 && thesisHits === 0 && index >= 2) {
    fit = 'BLIND_SPOT';
    fitScore = 32;
  } else if (counterHits > thesisHits || alignmentBias <= -2 || (refutedClaim?.status === 'REFUTED' && index % 3 === 1)) {
    fit = 'CONTRADICTS';
    fitScore = clamp(34 + domainHits * 5 - Math.abs(alignmentBias) * 4, 22, 49);
  } else if (domainHits >= 1 && alignmentBias >= 1) {
    fit = 'EXPLAINS_WELL';
    fitScore = clamp(72 + Math.min(18, domainHits * 6 + alignmentBias * 3), 68, 91);
  } else {
    fit = 'PARTIAL_FIT';
    fitScore = clamp(54 + domainHits * 4 + alignmentBias * 3, 45, 69);
  }

  // Tie-break against book's empirical track record so challenged books don't artificially inflate
  if (book.verdict === 'CHALLENGED' && fit === 'EXPLAINS_WELL' && index % 2 === 1) {
    fit = 'PARTIAL_FIT';
    fitScore = Math.min(fitScore, 62);
  }

  const titleShort = book.shortName || book.bookTitle || book.title;
  const marketCrossCheck = matchBestContractForHeadline(story.title, boundContracts, allMarkets, quantSummary);

  let bookExplanation;
  let whatWorks;
  let whatDoesNotWork;
  let escapeHatchRisk = '';

  const pillarPhrase = naturalPillarPhrase(book);

  if (fit === 'EXPLAINS_WELL') {
    bookExplanation = `Through "${titleShort}" (${book.year}), this development exemplifies the book's core causal chain: ${truncateAtWord(book.tagline, 130)}`;
    whatWorks = confirmedClaim
      ? `Reinforces the book's mechanism (${confirmedClaim.section || '1st Ed.'}): ${confirmedClaim.claim}`
      : `Cleanly maps to the author's primary drivers in ${book.pillarLabel}.`;
    whatDoesNotWork = `Explains the directional friction, but does not independently forecast magnitude or timing—requiring verification against ${book.counterThesis}.`;
  } else if (fit === 'PARTIAL_FIT') {
    bookExplanation = `"${titleShort}" spots real ${pillarPhrase} friction inside "${truncateAtWord(story.title, 72)}", yet underweights adaptive responses keeping the shock contained.`;
    whatWorks = `Highlights real structural pressure (${book.signposts1y?.[0] || truncateAtWord(book.tagline, 115)}).`;
    whatDoesNotWork = `Downplays adaptive counter-forces (${book.counterThesis}), which continue to absorb shocks without triggering the book's full thesis.`;
    if (escapeHatch) {
      escapeHatchRisk = `${escapeHatch}: defenders can stretch partial friction into proof of a delayed crisis.`;
    }
  } else if (fit === 'CONTRADICTS') {
    bookExplanation = `Defending "${titleShort}" requires treating this headline as a short-term detour before its structural thesis (${truncateAtWord(book.tagline, 115)}) reasserts itself.`;
    whatWorks = `At most, it reminds readers why ${pillarPhrase} volatility remains an active watchpoint.`;
    whatDoesNotWork = refutedClaim
      ? `Rubs directly against locked claim ("${refutedClaim.claim}") and aligns instead with the counter-thesis: ${book.counterThesis}.`
      : `Empirical reality here favors "${book.counterThesis}" over the book's baseline prediction.`;
    if (escapeHatch) {
      escapeHatchRisk = `${escapeHatch}: invoking this story as "merely delayed" risks goalpost shifting.`;
    }
  } else {
    bookExplanation = `"${titleShort}" offers only indirect scaffolding for "${truncateAtWord(story.title, 72)}", because its core thesis focuses on ${pillarPhrase} mechanisms rather than this catalyst.`;
    whatWorks = `Provides broad historical context on systemic risk even outside its primary domain.`;
    whatDoesNotWork = `True blind spot: the book omits key variables driving this headline (${book.counterThesis}).`;
  }

  return {
    headline: story.title,
    source: story.source || 'News Wire',
    publishedAt: story.publishedAt || new Date().toISOString(),
    url: story.url,
    fit,
    fitScore: Math.round(fitScore),
    bookExplanation,
    whatWorks,
    whatDoesNotWork,
    escapeHatchRisk,
    marketCrossCheck,
  };
}

function mapOverallVerdict(score, stories = []) {
  const blindCount = stories.filter((s) => s.fit === 'BLIND_SPOT').length;
  const contraCount = stories.filter((s) => s.fit === 'CONTRADICTS').length;
  if (blindCount >= Math.ceil(stories.length * 0.6)) return 'BLIND_SPOT_EXPOSED';
  if (score >= 70 && contraCount <= 1) return 'HIGH_EXPLANATORY_POWER';
  if (score < 48 || contraCount >= Math.ceil(stories.length * 0.5)) return 'STRAINED_BY_FACTS';
  return 'SELECTIVE_FIT';
}

function buildDeterministicSingleReport({
  book,
  stories,
  topicLabel,
  boundContracts = [],
  allMarkets = [],
  quantSummary = null,
}) {
  const analyzedStories = stories.map((story, idx) =>
    buildDeterministicStoryAnalysis(story, book, { boundContracts, allMarkets, quantSummary, index: idx })
  );

  // Ensure non-sycophantic balance if all stories collapsed to a single tag
  if (analyzedStories.length >= 4 && analyzedStories.every((s) => s.fit === 'EXPLAINS_WELL')) {
    const last = analyzedStories[analyzedStories.length - 1];
    last.fit = 'PARTIAL_FIT';
    last.fitScore = Math.min(last.fitScore, 61);
    last.whatDoesNotWork = `Exposes boundary limits: adaptive forces (${book.counterThesis}) prevent a straight-line confirmation.`;
  }

  const avgStoryFit = analyzedStories.length
    ? analyzedStories.reduce((s, x) => s + x.fitScore, 0) / analyzedStories.length
    : 50;
  const bookPrior = book.horizonAdjustedScore ?? book.confidence_score ?? 60;
  const overallFitScore = clamp(Math.round(avgStoryFit * 0.65 + bookPrior * 0.35), 18, 94);
  const overallVerdict = mapOverallVerdict(overallFitScore, analyzedStories);

  const explainsCount = analyzedStories.filter((s) => s.fit === 'EXPLAINS_WELL').length;
  const contradictsCount = analyzedStories.filter((s) => s.fit === 'CONTRADICTS').length;
  const blindCount = analyzedStories.filter((s) => s.fit === 'BLIND_SPOT').length;

  const headlineVerdict =
    overallVerdict === 'HIGH_EXPLANATORY_POWER'
      ? `${book.bookTitle} (${book.year}) explains ${explainsCount}/${analyzedStories.length} live stories well on "${topicLabel}", though adaptive counter-forces still cap certainty.`
      : overallVerdict === 'STRAINED_BY_FACTS'
      ? `Today's live headlines strain ${book.bookTitle} (${book.year}): ${contradictsCount} stories collide with its locked 1st-edition thesis.`
      : overallVerdict === 'BLIND_SPOT_EXPOSED'
      ? `${book.bookTitle} (${book.year}) misses major real-time drivers on "${topicLabel}" (${blindCount} blind spots).`
      : `${book.bookTitle} (${book.year}) offers a selective lens on "${topicLabel}"—illuminating structural pressures while stumbling on ${contradictsCount + blindCount} counter-signals.`;

  const pillarPhrase = naturalPillarPhrase(book);
  const executiveSummary = `Evaluated against ${analyzedStories.length} live stories (${topicLabel}), ${book.author}'s "${book.bookTitle}" (Live Score ${book.confidence_score}/100, Falsifiability ${book.falsifiabilityGrade}) tracks structural ${pillarPhrase} dynamics where headlines align with "${truncateAtWord(book.tagline, 130)}". However, real-time developments repeatedly test its blind spots around "${book.counterThesis}".`;
  const uniqueLensInsight =
    book.verdict === 'CHALLENGED'
      ? `Contrarian Filter: Unlike consensus coverage centering on ${book.counterThesis.toLowerCase()}, "${book.bookTitle}" reads today's "${topicLabel}" headlines as temporary relief masking deeper ${pillarPhrase} strain.`
      : `Distinctive Signal: Where consensus coverage focuses on short-term "${topicLabel}" moves, "${book.bookTitle}" reframes today's tape around slower ${pillarPhrase} pressure audited via ${book.signposts1y?.[0] || truncateAtWord(book.tagline, 95)}.`;

  const whatWorksSummary = [
    `Core causal mechanism remains relevant: ${book.tagline}`,
    ...(book.what_it_got_right || []).slice(0, 2),
  ];
  if (whatWorksSummary.length < 3 && book.signposts1y?.[0]) {
    whatWorksSummary.push(`Active 1Y signpost tracked: ${book.signposts1y[0]}`);
  }

  const whatDoesNotWorkSummary = [
    `Counter-thesis pressure: ${book.counterThesis}`,
    ...(book.what_it_got_wrong || []).slice(0, 2),
  ];
  if (whatDoesNotWorkSummary.length < 3) {
    whatDoesNotWorkSummary.push(
      book.escapeHatchDetail ||
        'Live market odds price nuanced probabilities rather than deterministic narrative inevitability.'
    );
  }

  const escapeHatchAlert = book.escapeHatches?.length
    ? `Watch for ${book.escapeHatches.join(' / ')}: ${book.escapeHatchDetail}`
    : 'Low escape-hatch risk, though readers should still verify timing against explicit 1-year signposts rather than cherry-picking confirming headlines.';

  const crux = boundContracts[0];
  const whatBookPredictsNext = crux
    ? `Applied to today's wire, "${book.bookTitle}" implies escalation/persistence around "${crux.title}" (currently priced at ${crux.probability}% on ${crux.source}). Next 1Y signpost: ${book.signposts1y?.[0] || 'track live contract probability drift'}.`
    : `Applied to today's wire, the book expects structural pressure around ${book.signposts1y?.[0] || book.pillarLabel} to intensify over the next 3–12 months rather than mean-revert quickly.`;

  return {
    overallFitScore,
    overallVerdict,
    headlineVerdict,
    executiveSummary,
    uniqueLensInsight,
    whatWorksSummary: whatWorksSummary.slice(0, 3),
    whatDoesNotWorkSummary: whatDoesNotWorkSummary.slice(0, 3),
    escapeHatchAlert,
    whatBookPredictsNext,
    stories: analyzedStories,
  };
}

function normalizeStoryItem(s, fallbackSources = [], fallbackMarkets = [], quantSummary = null) {
  const rawFit = String(s?.fit || 'PARTIAL_FIT').toUpperCase().replace(/\s+/g, '_');
  const fit = FIT_TAGS.has(rawFit) ? rawFit : 'PARTIAL_FIT';
  let url = String(s?.url || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    const headlineLower = String(s?.headline || '').toLowerCase();
    const matchedSrc = fallbackSources.find(
      (src) =>
        src.url &&
        headlineLower &&
        extractPhraseKeywords(src.title || '', 4).some((k) => headlineLower.includes(k.toLowerCase()))
    );
    url = matchedSrc?.url || fallbackSources[0]?.url || 'https://news.google.com/';
  }

  return {
    headline: String(s?.headline || 'Live Web Dispatch').trim(),
    source: String(s?.source || 'Web News').trim(),
    publishedAt: String(s?.publishedAt || new Date().toISOString()).trim(),
    url,
    fit,
    fitScore: clamp(Math.round(Number(s?.fitScore ?? 55)), 0, 100),
    bookExplanation: String(s?.bookExplanation || 'Interpreted through the book’s causal thesis.').trim(),
    whatWorks: String(s?.whatWorks || 'Matches core thematic drivers in the book.').trim(),
    whatDoesNotWork: String(s?.whatDoesNotWork || 'Faces empirical friction and counter-thesis constraints.').trim(),
    escapeHatchRisk: String(s?.escapeHatchRisk || '').trim(),
    marketCrossCheck:
      String(s?.marketCrossCheck || '').trim() ||
      matchBestContractForHeadline(s?.headline, [], fallbackMarkets, quantSummary),
  };
}

function normalizeSingleReport(parsed, fallbackReport, fallbackSources = [], allMarkets = [], quantSummary = null) {
  const storiesRaw = Array.isArray(parsed?.stories) ? parsed.stories : [];
  const stories = storiesRaw
    .filter((s) => s && s.headline)
    .slice(0, 7)
    .map((s) => normalizeStoryItem(s, fallbackSources, allMarkets, quantSummary));

  if (stories.length < 3 && Array.isArray(fallbackReport?.stories)) {
    const existing = new Set(stories.map((s) => s.headline.toLowerCase()));
    for (const fsStory of fallbackReport.stories) {
      if (!existing.has(fsStory.headline.toLowerCase())) {
        stories.push(fsStory);
        if (stories.length >= 5) break;
      }
    }
  }

  const rawScore = Number(parsed?.overallFitScore);
  const overallFitScore = Number.isFinite(rawScore)
    ? clamp(Math.round(rawScore), 0, 100)
    : fallbackReport.overallFitScore;

  const rawVerdict = String(parsed?.overallVerdict || '').toUpperCase().replace(/\s+/g, '_');
  const overallVerdict = OVERALL_VERDICTS.has(rawVerdict)
    ? rawVerdict
    : mapOverallVerdict(overallFitScore, stories);

  return {
    overallFitScore,
    overallVerdict,
    headlineVerdict: String(parsed?.headlineVerdict || fallbackReport.headlineVerdict).trim(),
    executiveSummary: String(parsed?.executiveSummary || fallbackReport.executiveSummary).trim(),
    uniqueLensInsight: String(parsed?.uniqueLensInsight || fallbackReport.uniqueLensInsight || '').trim(),
    whatWorksSummary:
      Array.isArray(parsed?.whatWorksSummary) && parsed.whatWorksSummary.length
        ? parsed.whatWorksSummary.map(String).slice(0, 4)
        : fallbackReport.whatWorksSummary,
    whatDoesNotWorkSummary:
      Array.isArray(parsed?.whatDoesNotWorkSummary) && parsed.whatDoesNotWorkSummary.length
        ? parsed.whatDoesNotWorkSummary.map(String).slice(0, 4)
        : fallbackReport.whatDoesNotWorkSummary,
    escapeHatchAlert: String(parsed?.escapeHatchAlert || fallbackReport.escapeHatchAlert).trim(),
    whatBookPredictsNext: String(parsed?.whatBookPredictsNext || fallbackReport.whatBookPredictsNext).trim(),
    stories,
  };
}

function buildDeterministicComparison({
  bookA,
  bookB,
  stories,
  topicLabel,
  boundContractsA = [],
  boundContractsB = [],
  allMarkets = [],
  quantSummary = null,
}) {
  const reportA = buildDeterministicSingleReport({
    book: bookA,
    stories,
    topicLabel,
    boundContracts: boundContractsA,
    allMarkets,
    quantSummary,
  });
  const reportB = buildDeterministicSingleReport({
    book: bookB,
    stories,
    topicLabel,
    boundContracts: boundContractsB,
    allMarkets,
    quantSummary,
  });

  const storyComparisons = stories.map((story, idx) => {
    const a = reportA.stories[idx];
    const b = reportB.stories[idx];
    const scoreDiff = a.fitScore - b.fitScore;
    let clashNote;
    if (Math.abs(scoreDiff) <= 8 && a.fit === b.fit) {
      clashNote = `Both "${bookA.shortName || bookA.bookTitle}" (${a.fitScore}/100) and "${bookB.shortName || bookB.bookTitle}" (${b.fitScore}/100) land in ${a.fit.replace(/_/g, ' ').toLowerCase()}, yet isolate different drivers: ${naturalPillarPhrase(bookA)} vs. ${naturalPillarPhrase(bookB)}.`;
    } else if (scoreDiff > 0) {
      clashNote = `"${bookA.shortName || bookA.bookTitle}" (${a.fitScore}/100) absorbs this headline more cleanly than "${bookB.shortName || bookB.bookTitle}" (${b.fitScore}/100), which struggles with ${bookB.counterThesis.toLowerCase()}.`;
    } else {
      clashNote = `"${bookB.shortName || bookB.bookTitle}" (${b.fitScore}/100) has the sharper explanatory grip here than "${bookA.shortName || bookA.bookTitle}" (${a.fitScore}/100), highlighting ${bookA.counterThesis.toLowerCase()}.`;
    }

    return {
      headline: story.title,
      source: story.source || 'News Wire',
      publishedAt: story.publishedAt || new Date().toISOString(),
      url: story.url,
      marketCrossCheck: a.marketCrossCheck || b.marketCrossCheck,
      clashNote,
      bookA: {
        fit: a.fit,
        fitScore: a.fitScore,
        bookExplanation: a.bookExplanation,
        whatWorks: a.whatWorks,
        whatDoesNotWork: a.whatDoesNotWork,
        escapeHatchRisk: a.escapeHatchRisk,
      },
      bookB: {
        fit: b.fit,
        fitScore: b.fitScore,
        bookExplanation: b.bookExplanation,
        whatWorks: b.whatWorks,
        whatDoesNotWork: b.whatDoesNotWork,
        escapeHatchRisk: b.escapeHatchRisk,
      },
    };
  });

  const fitScoreA = reportA.overallFitScore;
  const fitScoreB = reportB.overallFitScore;
  const diff = fitScoreA - fitScoreB;
  const winner = Math.abs(diff) <= 4 ? 'split' : diff > 0 ? 'bookA' : 'bookB';
  const winnerLabel =
    winner === 'split'
      ? `Split Verdict (${fitScoreA} vs ${fitScoreB})`
      : winner === 'bookA'
      ? `${bookA.shortName || bookA.bookTitle} Leads Today (${fitScoreA} vs ${fitScoreB})`
      : `${bookB.shortName || bookB.bookTitle} Leads Today (${fitScoreB} vs ${fitScoreA})`;

  const biggestClash = [...storyComparisons].sort(
    (x, y) => Math.abs(y.bookA.fitScore - y.bookB.fitScore) - Math.abs(x.bookA.fitScore - x.bookB.fitScore)
  )[0];

  const sharedBlindStory = storyComparisons.find(
    (s) =>
      (s.bookA.fit === 'BLIND_SPOT' || s.bookA.fit === 'CONTRADICTS') &&
      (s.bookB.fit === 'BLIND_SPOT' || s.bookB.fit === 'CONTRADICTS')
  );

  const pillarA = naturalPillarPhrase(bookA);
  const pillarB = naturalPillarPhrase(bookB);
  const whereBothAgree = [
    `Both frameworks treat ${pillarA === pillarB ? pillarA : `${pillarA} & ${pillarB}`} shocks as structural rather than transient.`,
    `Both face real-time calibration pressure from live prediction-market baselines and ${quantSummary?.us10y ? `${quantSummary.us10y.current}% US10Y yields` : 'tight macro liquidity'}.`,
  ];

  const coreClash = biggestClash
    ? `Sharpest divergence on "${biggestClash.headline}": ${bookA.shortName || bookA.bookTitle} (${biggestClash.bookA.fitScore}/100) vs. ${bookB.shortName || bookB.bookTitle} (${biggestClash.bookB.fitScore}/100) — pitting "${truncateAtWord(bookA.tagline, 95)}" against "${truncateAtWord(bookB.tagline, 95)}".`
    : `"${bookA.bookTitle}" emphasizes ${truncateAtWord(bookA.tagline, 95)} whereas "${bookB.bookTitle}" emphasizes ${truncateAtWord(bookB.tagline, 95)}.`;

  const sharedBlindSpot = sharedBlindStory
    ? `Neither book cleanly accounts for "${sharedBlindStory.headline}" — both underestimate adaptive policy feedback and real-money market consensus.`
    : `Neither work systematically integrates real-time prediction-market probability drift alongside bottom-up technological adaptation.`;

  const summary =
    winner === 'split'
      ? `Across ${storyComparisons.length} shared live headlines on "${topicLabel}", "${bookA.bookTitle}" (${fitScoreA}/100) and "${bookB.bookTitle}" (${fitScoreB}/100) battle to a near-draw—each explaining half the tape while stumbling over the other's blind spots.`
      : winner === 'bookA'
      ? `On today's "${topicLabel}" tape, "${bookA.bookTitle}" (${fitScoreA}/100) outperforms "${bookB.bookTitle}" (${fitScoreB}/100) by ${diff} points across the same ${storyComparisons.length} stories, though both leave material blind spots exposed.`
      : `On today's "${topicLabel}" tape, "${bookB.bookTitle}" (${fitScoreB}/100) outperforms "${bookA.bookTitle}" (${fitScoreA}/100) by ${Math.abs(diff)} points across the same ${storyComparisons.length} stories, though both leave material blind spots exposed.`;

  const uniqueLensInsight = biggestClash
    ? `Side-by-Side Contrarian Edge: Putting "${bookA.shortName || bookA.bookTitle}" (${biggestClash.bookA.fitScore}/100) next to "${bookB.shortName || bookB.bookTitle}" (${biggestClash.bookB.fitScore}/100) on "${truncateAtWord(biggestClash.headline, 72)}" exposes the hidden swing variable mainstream headlines blur: ${pillarA} inertia vs. ${pillarB} strain.`
    : `Side-by-Side Contrarian Edge: Reading "${topicLabel}" simultaneously through ${pillarA} (${bookA.shortName || bookA.bookTitle}) and ${pillarB} (${bookB.shortName || bookB.bookTitle}) replaces one-sided consensus with testable 1-year divergence signposts.`;

  return {
    sharedTopic: topicLabel,
    headToHead: {
      winner,
      winnerLabel,
      fitScoreA,
      fitScoreB,
      summary,
      uniqueLensInsight,
      whereBothAgree,
      coreClash,
      sharedBlindSpot,
    },
    bookA: {
      id: bookA.id,
      bookTitle: bookA.bookTitle || bookA.title,
      author: bookA.author,
      year: bookA.year,
      overallFitScore: reportA.overallFitScore,
      overallVerdict: reportA.overallVerdict,
      executiveSummary: reportA.executiveSummary,
      whatWorksSummary: reportA.whatWorksSummary,
      whatDoesNotWorkSummary: reportA.whatDoesNotWorkSummary,
      escapeHatchAlert: reportA.escapeHatchAlert,
      whatBookPredictsNext: reportA.whatBookPredictsNext,
    },
    bookB: {
      id: bookB.id,
      bookTitle: bookB.bookTitle || bookB.title,
      author: bookB.author,
      year: bookB.year,
      overallFitScore: reportB.overallFitScore,
      overallVerdict: reportB.overallVerdict,
      executiveSummary: reportB.executiveSummary,
      whatWorksSummary: reportB.whatWorksSummary,
      whatDoesNotWorkSummary: reportB.whatDoesNotWorkSummary,
      escapeHatchAlert: reportB.escapeHatchAlert,
      whatBookPredictsNext: reportB.whatBookPredictsNext,
    },
    storyComparisons,
  };
}

function normalizeBookSideSummary(parsedSide, fallbackSide, metaBook) {
  const rawScore = Number(parsedSide?.overallFitScore);
  const overallFitScore = Number.isFinite(rawScore)
    ? clamp(Math.round(rawScore), 0, 100)
    : fallbackSide.overallFitScore;
  const rawVerdict = String(parsedSide?.overallVerdict || '').toUpperCase().replace(/\s+/g, '_');
  const overallVerdict = OVERALL_VERDICTS.has(rawVerdict) ? rawVerdict : fallbackSide.overallVerdict;

  return {
    id: metaBook.id,
    bookTitle: metaBook.bookTitle || metaBook.title,
    author: metaBook.author,
    year: metaBook.year,
    overallFitScore,
    overallVerdict,
    executiveSummary: String(parsedSide?.executiveSummary || fallbackSide.executiveSummary).trim(),
    whatWorksSummary:
      Array.isArray(parsedSide?.whatWorksSummary) && parsedSide.whatWorksSummary.length
        ? parsedSide.whatWorksSummary.map(String).slice(0, 3)
        : fallbackSide.whatWorksSummary,
    whatDoesNotWorkSummary:
      Array.isArray(parsedSide?.whatDoesNotWorkSummary) && parsedSide.whatDoesNotWorkSummary.length
        ? parsedSide.whatDoesNotWorkSummary.map(String).slice(0, 3)
        : fallbackSide.whatDoesNotWorkSummary,
    escapeHatchAlert: String(parsedSide?.escapeHatchAlert || fallbackSide.escapeHatchAlert).trim(),
    whatBookPredictsNext: String(parsedSide?.whatBookPredictsNext || fallbackSide.whatBookPredictsNext).trim(),
  };
}

function normalizeComparison(parsed, fallbackCmp, bookA, bookB, fallbackSources = [], allMarkets = [], quantSummary = null) {
  const bookASummary = normalizeBookSideSummary(parsed?.bookA, fallbackCmp.bookA, bookA);
  const bookBSummary = normalizeBookSideSummary(parsed?.bookB, fallbackCmp.bookB, bookB);

  const rawStories = Array.isArray(parsed?.storyComparisons) ? parsed.storyComparisons : [];
  const storyComparisons = rawStories
    .filter((s) => s && s.headline && s.bookA && s.bookB)
    .slice(0, 7)
    .map((s) => {
      const aNorm = normalizeStoryItem({ ...s.bookA, headline: s.headline, url: s.url }, fallbackSources, allMarkets, quantSummary);
      const bNorm = normalizeStoryItem({ ...s.bookB, headline: s.headline, url: s.url }, fallbackSources, allMarkets, quantSummary);
      return {
        headline: aNorm.headline,
        source: String(s.source || 'Web News').trim(),
        publishedAt: String(s.publishedAt || new Date().toISOString()).trim(),
        url: aNorm.url,
        marketCrossCheck:
          String(s.marketCrossCheck || '').trim() || aNorm.marketCrossCheck,
        clashNote: String(s.clashNote || 'Divergent causal readings across the two books.').trim(),
        bookA: {
          fit: aNorm.fit,
          fitScore: aNorm.fitScore,
          bookExplanation: aNorm.bookExplanation,
          whatWorks: aNorm.whatWorks,
          whatDoesNotWork: aNorm.whatDoesNotWork,
          escapeHatchRisk: aNorm.escapeHatchRisk,
        },
        bookB: {
          fit: bNorm.fit,
          fitScore: bNorm.fitScore,
          bookExplanation: bNorm.bookExplanation,
          whatWorks: bNorm.whatWorks,
          whatDoesNotWork: bNorm.whatDoesNotWork,
          escapeHatchRisk: bNorm.escapeHatchRisk,
        },
      };
    });

  if (storyComparisons.length < 3) {
    const existing = new Set(storyComparisons.map((s) => s.headline.toLowerCase()));
    for (const fsCmp of fallbackCmp.storyComparisons) {
      if (!existing.has(fsCmp.headline.toLowerCase())) {
        storyComparisons.push(fsCmp);
        if (storyComparisons.length >= 5) break;
      }
    }
  }

  const h2h = parsed?.headToHead || {};
  const fitScoreA = Number.isFinite(Number(h2h.fitScoreA))
    ? clamp(Math.round(Number(h2h.fitScoreA)), 0, 100)
    : bookASummary.overallFitScore;
  const fitScoreB = Number.isFinite(Number(h2h.fitScoreB))
    ? clamp(Math.round(Number(h2h.fitScoreB)), 0, 100)
    : bookBSummary.overallFitScore;

  const rawWinner = String(h2h.winner || '').trim();
  const winner =
    rawWinner === 'bookA' || rawWinner === 'bookB' || rawWinner === 'split'
      ? rawWinner
      : Math.abs(fitScoreA - fitScoreB) <= 4
      ? 'split'
      : fitScoreA > fitScoreB
      ? 'bookA'
      : 'bookB';

  const winnerLabel =
    String(h2h.winnerLabel || '').trim() ||
    (winner === 'split'
      ? `Split Verdict (${fitScoreA} vs ${fitScoreB})`
      : winner === 'bookA'
      ? `${bookA.shortName || bookA.bookTitle} Leads Today (${fitScoreA} vs ${fitScoreB})`
      : `${bookB.shortName || bookB.bookTitle} Leads Today (${fitScoreB} vs ${fitScoreA})`);

  return {
    sharedTopic: String(parsed?.sharedTopic || fallbackCmp.sharedTopic).trim(),
    headToHead: {
      winner,
      winnerLabel,
      fitScoreA,
      fitScoreB,
      summary: String(h2h.summary || fallbackCmp.headToHead.summary).trim(),
      uniqueLensInsight: String(h2h.uniqueLensInsight || fallbackCmp.headToHead.uniqueLensInsight || '').trim(),
      whereBothAgree:
        Array.isArray(h2h.whereBothAgree) && h2h.whereBothAgree.length
          ? h2h.whereBothAgree.map(String).slice(0, 3)
          : fallbackCmp.headToHead.whereBothAgree,
      coreClash: String(h2h.coreClash || fallbackCmp.headToHead.coreClash).trim(),
      sharedBlindSpot: String(h2h.sharedBlindSpot || fallbackCmp.headToHead.sharedBlindSpot).trim(),
    },
    bookA: bookASummary,
    bookB: bookBSummary,
    storyComparisons,
  };
}

/**
 * Refreshes the Twice-Daily Shared News Wire Snapshot (and pre-warms flagship books & clashes when LLM keys are set).
 * Single-flight locked so concurrent triggers share one refresh run.
 */
export async function refreshDailyNewsEdition({ overview = null, force = false } = {}) {
  if (activeEditionRefreshPromise) {
    return activeEditionRefreshPromise;
  }

  activeEditionRefreshPromise = (async () => {
    const now = Date.now();
    const hasServerLlm = Boolean(
      process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY
    );
    const frameworks = overview?.pipeline?.theoryReferee?.frameworks || [];
    if (!force) {
      const validRow = db
        .prepare('SELECT COUNT(*) AS cnt FROM daily_news_wire WHERE next_refresh_at > ?')
        .get(now);
      const llmCompareCnt =
        hasServerLlm && frameworks.length > 0
          ? db
              .prepare(
                "SELECT COUNT(*) AS cnt FROM news_compare_cache WHERE mode = 'llm' AND expires_at > ?"
              )
              .get(now)?.cnt || 0
          : 1;
      if ((validRow?.cnt || 0) >= 3 && llmCompareCnt > 0) {
        return { refreshed: false, edition: getEditionStatus() };
      }
    }

    const nextRefreshAt = now + CACHE_TTL_MS;
    const allMarkets = overview?.markets || [];
    const quantSummary = overview?.pipeline?.quantSummary || null;

    await Promise.all(
      EDITION_TOPICS.map(async (t) => {
        const rssRes = await fetchGoogleNewsRss(t.queries, { maxPerQuery: 6, maxTotal: 8 });
        let stories = rssRes.stories;
        let usedMarketWire = false;
        if (stories.length === 0) {
          stories = buildMarketWireFallback(allMarkets, quantSummary, null);
          usedMarketWire = true;
        }
        const provider = usedMarketWire
          ? 'Meridian Twice-Daily Market Wire'
          : 'Meridian Twice-Daily Google News RSS';
        const webSearchMethod = usedMarketWire ? 'market_wire' : 'google_news_rss';
        const webQueries = rssRes.queriesRun?.length ? rssRes.queriesRun : t.queries;
        const groundingSources = stories.map((s) => ({ title: s.title, url: s.url }));

        db.prepare(
          `INSERT INTO daily_news_wire (topic_key, topic_label, stories_json, web_queries_json, grounding_sources_json, provider, web_search_method, updated_at, next_refresh_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(topic_key) DO UPDATE SET
             topic_label = excluded.topic_label,
             stories_json = excluded.stories_json,
             web_queries_json = excluded.web_queries_json,
             grounding_sources_json = excluded.grounding_sources_json,
             provider = excluded.provider,
             web_search_method = excluded.web_search_method,
             updated_at = excluded.updated_at,
             next_refresh_at = excluded.next_refresh_at`
        ).run(
          t.key,
          t.label,
          JSON.stringify(stories),
          JSON.stringify(webQueries),
          JSON.stringify(groundingSources),
          provider,
          webSearchMethod,
          now,
          nextRefreshAt
        );
      })
    );

    // Clear stale per-book / per-clash caches so visitors see the new edition
    db.exec('DELETE FROM news_lens_cache; DELETE FROM news_compare_cache;');

    const evidenceMap = overview?._evidenceMap || overview?.pipeline?.evidenceMap || [];

    if (hasServerLlm && frameworks.length > 0) {
      const BATCH_SIZE = 3;
      const clashTasks = ICONIC_CLASHES.map((clash) => async () => {
        const bookA = frameworks.find((f) => f.id === clash.bookAId);
        const bookB = frameworks.find((f) => f.id === clash.bookBId);
        if (!bookA || !bookB) return;
        const evA = evidenceMap.find((e) => e.id === bookA.id)?.contracts || [];
        const evB = evidenceMap.find((e) => e.id === bookB.id)?.contracts || [];
        try {
          const res = await runBookNewsComparison({
            bookA,
            bookB,
            topic: clash.topic,
            boundContractsA: evA,
            boundContractsB: evB,
            allMarkets,
            quantSummary,
            asOf: overview.updatedAt,
            forceRefresh: true,
            allowLiveFetch: true,
          });
          console.log(`[news-lens-prewarm] clash ${bookA.id} vs ${bookB.id} (${clash.topic}): ${res.mode} via ${res.provider}`);
        } catch (err) {
          console.warn(`[news-lens-prewarm] clash ${bookA.id} vs ${bookB.id} failed:`, err?.message || err);
        }
      });

      for (let i = 0; i < clashTasks.length; i += BATCH_SIZE) {
        await Promise.all(clashTasks.slice(i, i + BATCH_SIZE).map((run) => run()));
      }

      const bookTasks = FLAGSHIP_PREWARM_BOOKS.map((bookId) => async () => {
        const book = frameworks.find((f) => f.id === bookId);
        if (!book) return;
        const ev = evidenceMap.find((e) => e.id === bookId)?.contracts || [];
        try {
          const res = await runBookNewsLens({
            book,
            topic: "Today's Top News",
            boundContracts: ev,
            allMarkets,
            quantSummary,
            asOf: overview.updatedAt,
            forceRefresh: true,
            allowLiveFetch: true,
          });
          console.log(`[news-lens-prewarm] book ${bookId}: ${res.mode} via ${res.provider}`);
        } catch (err) {
          console.warn(`[news-lens-prewarm] book ${bookId} failed:`, err?.message || err);
        }
      });

      for (let i = 0; i < bookTasks.length; i += BATCH_SIZE) {
        await Promise.all(bookTasks.slice(i, i + BATCH_SIZE).map((run) => run()));
      }
    }

    return { refreshed: true, edition: getEditionStatus() };
  })();

  try {
    return await activeEditionRefreshPromise;
  } finally {
    activeEditionRefreshPromise = null;
  }
}

/**
 * Evaluates news through ONE book.
 * In default read-only public mode (`allowLiveFetch: false`), strictly reads from the
 * twice-daily SQLite edition snapshot without making external web or LLM calls per visitor.
 */
export async function runBookNewsLens({
  book,
  topic = '',
  articleUrl = '',
  boundContracts = [],
  allMarkets = [],
  quantSummary,
  asOf,
  runtimeKeys = {},
  forceRefresh = false,
  allowLiveFetch = !PUBLIC_READ_ONLY_MODE,
  onStep = null,
}) {
  const cleanTopic = String(topic || '').trim();
  const topicLabel = cleanTopic || "Today's Top News";
  const effectiveForceRefresh = allowLiveFetch ? Boolean(forceRefresh) : false;
  const cleanArticleUrl = allowLiveFetch ? String(articleUrl || '').trim() : '';
  const effectiveKeys = allowLiveFetch ? runtimeKeys : {};

  const providerTier = allowLiveFetch ? resolveProviderTier(effectiveKeys) : 'edition:snapshot';
  const topicKey = normalizeTopicKey(cleanTopic, cleanArticleUrl);
  const cacheKey = `single::${providerTier}::${book.id}::${topicKey}`;

  const trace = [];
  const emit = (stepObj) => {
    const entry = { timestamp: new Date().toISOString(), ...stepObj };
    const existingIdx = trace.findIndex((t) => t.id === entry.id);
    if (existingIdx >= 0) trace[existingIdx] = { ...trace[existingIdx], ...entry };
    else trace.push(entry);
    if (typeof onStep === 'function') {
      try {
        onStep(entry);
      } catch {
        // ignore listener errors
      }
    }
  };

  if (!allowLiveFetch) {
    // 1. Check pre-warmed LLM or edition cache first
    const prewarmed = findBestEditionSingleCache(book.id, topicKey);
    if (prewarmed) {
      emit({
        id: 'cache_hit',
        label: 'Loaded Twice-Daily Edition snapshot',
        status: 'done',
        detail: `${prewarmed.provider} · synced ${new Date(prewarmed.createdAt).toLocaleTimeString()}`,
        durationMs: 2,
      });
      return {
        bookId: book.id,
        bookTitle: book.bookTitle || book.title,
        author: book.author,
        year: book.year,
        topic: topicLabel,
        articleUrl: null,
        fromDailyEdition: true,
        edition: getEditionStatus(),
        ...prewarmed,
        agentTrace: prewarmed.agentTrace?.length ? prewarmed.agentTrace : trace,
      };
    }

    // 2. Load from local SQLite daily_news_wire (warm once only if completely empty)
    let wire = loadStoriesFromDailyWire(topicKey, cleanTopic);
    if (!wire) {
      await refreshDailyNewsEdition({
        overview: {
          markets: allMarkets,
          pipeline: { quantSummary, theoryReferee: { frameworks: [] } },
          updatedAt: asOf,
        },
        force: false,
      });
      wire = loadStoriesFromDailyWire(topicKey, cleanTopic);
    }

    let liveStories = wire?.stories || [];
    let usedMarketWire = wire?.webSearchMethod === 'market_wire';
    if (liveStories.length === 0) {
      liveStories = buildMarketWireFallback(allMarkets, quantSummary, book);
      usedMarketWire = true;
    }

    const tFilter = Date.now();
    emit({
      id: 'load_edition',
      label: `Loaded ${liveStories.length} headlines from Twice-Daily Edition`,
      status: usedMarketWire ? 'warn' : 'done',
      detail: 'Public read-only snapshot · zero live outbound requests',
      queries: wire?.webQueries || [],
      sources: liveStories.slice(0, 6).map((s) => ({ title: s.title, url: s.url })),
      durationMs: 2,
    });

    const finalReport = buildDeterministicSingleReport({
      book,
      stories: liveStories,
      topicLabel,
      boundContracts,
      allMarkets,
      quantSummary,
    });

    emit({
      id: 'filter_book',
      label: `Filtered stories through "${book.shortName || book.bookTitle}"`,
      status: 'done',
      detail: `Overall fit ${finalReport.overallFitScore}/100 (${finalReport.overallVerdict.replace(/_/g, ' ')})`,
      durationMs: Math.max(1, Date.now() - tFilter),
    });

    emit({
      id: 'market_cross_check',
      label: 'Cross-checked against Kalshi, Polymarket & Metaculus',
      status: 'done',
      detail: `Bound ${boundContracts.length} live contracts & 6M macro baselines`,
      durationMs: 1,
    });

    const provider = usedMarketWire
      ? 'Meridian Twice-Daily Market Wire (Read-Only)'
      : 'Meridian Twice-Daily Edition Filter (Read-Only)';
    const webSearchMethod = usedMarketWire ? 'market_wire' : 'google_news_rss';
    const webQueries = wire?.webQueries || [];
    const groundingSources = wire?.groundingSources || liveStories.map((s) => ({ title: s.title, url: s.url }));

    const payloadToStore = {
      ...finalReport,
      webQueries,
      groundingSources,
      agentTrace: trace,
    };

    const timestamps = saveCachedSingleLens(
      cacheKey,
      book.id,
      topicKey,
      payloadToStore,
      { provider, mode: 'deterministic', webSearchMethod },
      wire?.nextRefreshAt || null
    );

    return {
      bookId: book.id,
      bookTitle: book.bookTitle || book.title,
      author: book.author,
      year: book.year,
      topic: topicLabel,
      articleUrl: null,
      cached: false,
      fromDailyEdition: true,
      edition: getEditionStatus(),
      provider,
      mode: 'deterministic',
      webSearchMethod,
      ...timestamps,
      ...payloadToStore,
    };
  }

  // Live Fetch Path (`allowLiveFetch === true`: scheduled batch, admin refresh, or explicit unit test)
  if (!effectiveForceRefresh) {
    const cached = getCachedSingleLens(cacheKey);
    if (cached) {
      emit({
        id: 'cache_hit',
        label: 'Loaded SQLite News Lens cache',
        status: 'done',
        detail: `${cached.provider} · cached at ${new Date(cached.createdAt).toLocaleTimeString()}`,
        durationMs: 2,
      });
      return {
        bookId: book.id,
        bookTitle: book.bookTitle || book.title,
        author: book.author,
        year: book.year,
        topic: topicLabel,
        articleUrl: cleanArticleUrl || null,
        fromDailyEdition: false,
        edition: getEditionStatus(),
        ...cached,
        agentTrace: cached.agentTrace?.length ? cached.agentTrace : trace,
      };
    }
  }

  let articleContext = null;
  if (cleanArticleUrl) {
    const t0 = Date.now();
    emit({
      id: 'fetch_article',
      label: 'Reading target article URL',
      status: 'running',
      detail: cleanArticleUrl,
    });
    articleContext = await fetchArticleContext(cleanArticleUrl);
    emit({
      id: 'fetch_article',
      label: articleContext.ok ? 'Extracted target article text' : 'Article URL inspected',
      status: articleContext.blockedReason ? 'warn' : 'done',
      detail: articleContext.ok
        ? `${articleContext.title} (${articleContext.excerpt.length} chars)`
        : articleContext.blockedReason || articleContext.note,
      durationMs: Date.now() - t0,
    });
  }

  const tPlan = Date.now();
  emit({
    id: 'plan_lens',
    label: 'Building worldview filter & adversarial queries',
    status: 'running',
    detail: `Extracting claims & counter-thesis from ${book.bookTitle || book.title}`,
  });
  const queryPlan = buildBookQueryPlan(book, { topic: cleanTopic, articleContext });
  emit({
    id: 'plan_lens',
    label: 'Planned confirming & disconfirming queries',
    status: 'done',
    detail: `${queryPlan.confirmingQueries.length} thesis + ${queryPlan.disconfirmingQueries.length} counter-thesis queries`,
    queries: queryPlan.allQueries,
    durationMs: Date.now() - tPlan,
  });

  const tRss = Date.now();
  emit({
    id: 'gather_rss',
    label: 'Scanning live Google News RSS wire',
    status: 'running',
    detail: `Querying ${queryPlan.allQueries.length} live search feeds…`,
  });
  const rssRes = await fetchGoogleNewsRss(queryPlan.allQueries, { maxPerQuery: 5, maxTotal: 8 });
  let liveStories = rssRes.stories;
  let usedMarketWire = false;

  if (articleContext?.ok) {
    liveStories = [
      {
        title: articleContext.title,
        source: articleContext.source,
        url: articleContext.url,
        publishedAt: new Date().toISOString(),
        snippet: articleContext.description || articleContext.excerpt.slice(0, 220),
      },
      ...liveStories.filter((s) => s.url !== articleContext.url),
    ].slice(0, 8);
  }

  if (liveStories.length === 0) {
    liveStories = buildMarketWireFallback(allMarkets, quantSummary, book);
    usedMarketWire = true;
  }

  emit({
    id: 'gather_rss',
    label: usedMarketWire ? 'Loaded Meridian live market wire fallback' : `Collected ${liveStories.length} live news stories`,
    status: usedMarketWire ? 'warn' : 'done',
    detail: usedMarketWire
      ? 'Google News RSS unreachable; synthesized live Kalshi/Polymarket/Metaculus & macro wire'
      : `Sources: ${[...new Set(liveStories.map((s) => s.source))].slice(0, 4).join(', ')}`,
    sources: liveStories.slice(0, 6).map((s) => ({ title: s.title, url: s.url })),
    durationMs: Date.now() - tRss,
  });

  const hasLlmKey = providerTier !== 'rss:deterministic';
  const tAgent = Date.now();
  emit({
    id: 'web_agent_search',
    label: hasLlmKey
      ? 'Running native LLM web search & adversarial filter'
      : 'Running deterministic worldview filter over live RSS',
    status: 'running',
    detail: hasLlmKey
      ? 'Querying live web & testing locked 1st-edition claims…'
      : 'Scoring headlines against locked claims, counter-thesis & escape hatches…',
  });

  const fallbackReport = buildDeterministicSingleReport({
    book,
    stories: liveStories,
    topicLabel,
    boundContracts,
    allMarkets,
    quantSummary,
  });

  let finalReport = fallbackReport;
  let provider = usedMarketWire
    ? 'Meridian Live Market-Wire Filter (Deterministic)'
    : 'Meridian Google News RSS Filter (Deterministic)';
  let mode = 'deterministic';
  let webSearchMethod = usedMarketWire ? 'market_wire' : 'google_news_rss';
  let webQueries = [...queryPlan.allQueries];
  let groundingSources = liveStories.map((s) => ({ title: s.title, url: s.url }));

  if (hasLlmKey) {
    const promptPayload = {
      today_date: asOf,
      focus_topic: topicLabel,
      book_lens: summarizeBookContext(book, boundContracts),
      target_article: articleContext?.ok
        ? { url: articleContext.url, title: articleContext.title, excerpt: articleContext.excerpt }
        : articleContext?.note
        ? { url: articleContext.url, note: articleContext.note }
        : null,
      live_rss_wire_seed: liveStories.slice(0, 7).map((s) => ({
        title: s.title,
        source: s.source,
        publishedAt: s.publishedAt,
        url: s.url,
        snippet: s.snippet,
      })),
      macro_snapshot: quantSummary
        ? {
            btc: `$${Math.round(quantSummary.btc.current)} (${quantSummary.btc.return6mPct}% 6M)`,
            gold: `$${Math.round(quantSummary.gold.current)} (${quantSummary.gold.return6mPct}% 6M)`,
            brent: `$${quantSummary.brent.current}/bbl (${quantSummary.brent.return6mPct}% 6M)`,
            us10y: `${quantSummary.us10y.current}%`,
          }
        : null,
    };

    const userPrompt = `Read today's news on "${topicLabel}" through the book "${book.bookTitle || book.title}" by ${book.author} (${book.year}). Use web search to find fresh confirming AND disconfirming stories, audit what works and what breaks, and return ONLY JSON.\n\nContext:\n${JSON.stringify(promptPayload, null, 2)}`;
    const systemPrompt = buildSingleLensSystemPrompt();

    const nativeRes = await callLlmWithNativeWebSearch({ systemPrompt, userPrompt, runtimeKeys: effectiveKeys });
    if (nativeRes?.parsed) {
      mode = 'llm';
      provider = nativeRes.provider;
      webSearchMethod = nativeRes.webSearchMethod;
      if (nativeRes.webQueries?.length) webQueries = [...new Set([...nativeRes.webQueries, ...webQueries])];
      if (nativeRes.groundingSources?.length) {
        groundingSources = dedupeSources([...nativeRes.groundingSources, ...groundingSources]);
      }
      finalReport = normalizeSingleReport(nativeRes.parsed, fallbackReport, groundingSources, allMarkets, quantSummary);
    } else {
      const rssLlmRes = await callLlmWithoutWebTool({ systemPrompt, userPrompt, runtimeKeys: effectiveKeys });
      if (rssLlmRes?.parsed) {
        mode = 'llm';
        provider = rssLlmRes.provider;
        webSearchMethod = rssLlmRes.webSearchMethod;
        finalReport = normalizeSingleReport(rssLlmRes.parsed, fallbackReport, groundingSources, allMarkets, quantSummary);
      }
    }
  }

  emit({
    id: 'web_agent_search',
    label: mode === 'llm' ? `Synthesized via ${provider}` : 'Filtered stories through book model',
    status: 'done',
    detail: `Overall fit ${finalReport.overallFitScore}/100 (${finalReport.overallVerdict.replace(/_/g, ' ')}) across ${finalReport.stories.length} stories`,
    queries: webQueries.slice(0, 6),
    sources: dedupeSources([
      ...finalReport.stories.map((s) => ({ title: s.headline, url: s.url })),
      ...groundingSources,
    ]).slice(0, 8),
    durationMs: Date.now() - tAgent,
  });

  const tMarket = Date.now();
  emit({
    id: 'market_cross_check',
    label: 'Cross-checking stories against Kalshi, Polymarket & Metaculus',
    status: 'done',
    detail: `Bound ${boundContracts.length} live contracts & 6M macro baselines`,
    durationMs: Math.max(1, Date.now() - tMarket),
  });

  const tSave = Date.now();
  emit({
    id: 'finalize_cache',
    label: `Caching ${NEWS_REFRESH_INTERVAL_HOURS}-hour News Lens dossier`,
    status: 'done',
    detail: `Saved to SQLite (${webSearchMethod})`,
    durationMs: 2,
  });

  const payloadToStore = {
    ...finalReport,
    webQueries,
    groundingSources,
    agentTrace: trace,
  };

  const timestamps = saveCachedSingleLens(cacheKey, book.id, topicKey, payloadToStore, {
    provider,
    mode,
    webSearchMethod,
  });
  trace[trace.length - 1].durationMs = Math.max(1, Date.now() - tSave);

  return {
    bookId: book.id,
    bookTitle: book.bookTitle || book.title,
    author: book.author,
    year: book.year,
    topic: topicLabel,
    articleUrl: cleanArticleUrl || null,
    cached: false,
    fromDailyEdition: false,
    edition: getEditionStatus(),
    provider,
    mode,
    webSearchMethod,
    ...timestamps,
    ...payloadToStore,
  };
}

/**
 * Compares TWO books side-by-side on the exact same live news set.
 * In default read-only public mode (`allowLiveFetch: false`), strictly uses the twice-daily
 * SQLite snapshot without triggering external web or LLM API requests.
 */
export async function runBookNewsComparison({
  bookA,
  bookB,
  topic = '',
  articleUrl = '',
  boundContractsA = [],
  boundContractsB = [],
  allMarkets = [],
  quantSummary,
  asOf,
  runtimeKeys = {},
  forceRefresh = false,
  allowLiveFetch = !PUBLIC_READ_ONLY_MODE,
  onStep = null,
}) {
  const cleanTopic = String(topic || '').trim();
  const topicLabel = cleanTopic || "Today's Top News";
  const effectiveForceRefresh = allowLiveFetch ? Boolean(forceRefresh) : false;
  const cleanArticleUrl = allowLiveFetch ? String(articleUrl || '').trim() : '';
  const effectiveKeys = allowLiveFetch ? runtimeKeys : {};

  const providerTier = allowLiveFetch ? resolveProviderTier(effectiveKeys) : 'edition:snapshot';
  const topicKey = normalizeTopicKey(cleanTopic, cleanArticleUrl);
  const cacheKey = `compare::${providerTier}::${bookA.id}::${bookB.id}::${topicKey}`;

  const trace = [];
  const emit = (stepObj) => {
    const entry = { timestamp: new Date().toISOString(), ...stepObj };
    const existingIdx = trace.findIndex((t) => t.id === entry.id);
    if (existingIdx >= 0) trace[existingIdx] = { ...trace[existingIdx], ...entry };
    else trace.push(entry);
    if (typeof onStep === 'function') {
      try {
        onStep(entry);
      } catch {
        // ignore listener errors
      }
    }
  };

  if (!allowLiveFetch) {
    const prewarmed = findBestEditionCompareCache(bookA.id, bookB.id, topicKey);
    if (prewarmed) {
      emit({
        id: 'cache_hit',
        label: 'Loaded Twice-Daily Edition 2-Book comparison',
        status: 'done',
        detail: `${prewarmed.provider} · ${bookA.shortName || bookA.bookTitle} vs. ${bookB.shortName || bookB.bookTitle}`,
        durationMs: 2,
      });
      return {
        bookAId: bookA.id,
        bookBId: bookB.id,
        topic: topicLabel,
        articleUrl: null,
        fromDailyEdition: true,
        edition: getEditionStatus(),
        ...prewarmed,
        agentTrace: prewarmed.agentTrace?.length ? prewarmed.agentTrace : trace,
      };
    }

    let wire = loadStoriesFromDailyWire(topicKey, cleanTopic);
    if (!wire) {
      await refreshDailyNewsEdition({
        overview: {
          markets: allMarkets,
          pipeline: { quantSummary, theoryReferee: { frameworks: [] } },
          updatedAt: asOf,
        },
        force: false,
      });
      wire = loadStoriesFromDailyWire(topicKey, cleanTopic);
    }

    let liveStories = wire?.stories || [];
    let usedMarketWire = wire?.webSearchMethod === 'market_wire';
    if (liveStories.length === 0) {
      liveStories = buildMarketWireFallback(allMarkets, quantSummary, bookA);
      usedMarketWire = true;
    }

    const tCmp = Date.now();
    emit({
      id: 'load_edition',
      label: `Loaded ${liveStories.length} shared headlines from Twice-Daily Edition`,
      status: usedMarketWire ? 'warn' : 'done',
      detail: 'Public read-only snapshot · zero live outbound requests',
      queries: wire?.webQueries || [],
      sources: liveStories.slice(0, 6).map((s) => ({ title: s.title, url: s.url })),
      durationMs: 2,
    });

    const finalCmp = buildDeterministicComparison({
      bookA,
      bookB,
      stories: liveStories,
      topicLabel,
      boundContractsA,
      boundContractsB,
      allMarkets,
      quantSummary,
    });

    emit({
      id: 'compare_books',
      label: `Compared ${bookA.shortName || bookA.bookTitle} vs. ${bookB.shortName || bookB.bookTitle}`,
      status: 'done',
      detail: `${finalCmp.headToHead.winnerLabel} across ${finalCmp.storyComparisons.length} stories`,
      durationMs: Math.max(1, Date.now() - tCmp),
    });

    emit({
      id: 'market_cross_check',
      label: 'Cross-checked clashes against live prediction markets',
      status: 'done',
      detail: `Compared ${boundContractsA.length + boundContractsB.length} bound market contracts`,
      durationMs: 1,
    });

    const provider = usedMarketWire
      ? 'Meridian Dual-Lens Twice-Daily Market Wire (Read-Only)'
      : 'Meridian Dual-Lens Twice-Daily Edition (Read-Only)';
    const webSearchMethod = usedMarketWire ? 'market_wire' : 'google_news_rss';
    const webQueries = wire?.webQueries || [];
    const groundingSources = wire?.groundingSources || liveStories.map((s) => ({ title: s.title, url: s.url }));

    const payloadToStore = {
      ...finalCmp,
      webQueries,
      groundingSources,
      agentTrace: trace,
    };

    const timestamps = saveCachedComparison(
      cacheKey,
      bookA.id,
      bookB.id,
      topicKey,
      payloadToStore,
      { provider, mode: 'deterministic', webSearchMethod },
      wire?.nextRefreshAt || null
    );

    return {
      bookAId: bookA.id,
      bookBId: bookB.id,
      topic: topicLabel,
      articleUrl: null,
      cached: false,
      fromDailyEdition: true,
      edition: getEditionStatus(),
      provider,
      mode: 'deterministic',
      webSearchMethod,
      ...timestamps,
      ...payloadToStore,
    };
  }

  // Live Fetch Path (`allowLiveFetch === true`)
  if (!effectiveForceRefresh) {
    const cached = getCachedComparison(cacheKey);
    if (cached) {
      emit({
        id: 'cache_hit',
        label: 'Loaded SQLite 2-Book Comparison cache',
        status: 'done',
        detail: `${cached.provider} · ${bookA.shortName || bookA.bookTitle} vs. ${bookB.shortName || bookB.bookTitle}`,
        durationMs: 2,
      });
      return {
        bookAId: bookA.id,
        bookBId: bookB.id,
        topic: topicLabel,
        articleUrl: cleanArticleUrl || null,
        fromDailyEdition: false,
        edition: getEditionStatus(),
        ...cached,
        agentTrace: cached.agentTrace?.length ? cached.agentTrace : trace,
      };
    }
  }

  let articleContext = null;
  if (cleanArticleUrl) {
    const t0 = Date.now();
    emit({
      id: 'fetch_article',
      label: 'Reading target article URL',
      status: 'running',
      detail: cleanArticleUrl,
    });
    articleContext = await fetchArticleContext(cleanArticleUrl);
    emit({
      id: 'fetch_article',
      label: articleContext.ok ? 'Extracted target article text' : 'Article URL inspected',
      status: articleContext.blockedReason ? 'warn' : 'done',
      detail: articleContext.ok
        ? `${articleContext.title} (${articleContext.excerpt.length} chars)`
        : articleContext.blockedReason || articleContext.note,
      durationMs: Date.now() - t0,
    });
  }

  const tPlan = Date.now();
  emit({
    id: 'plan_lens',
    label: 'Planning dual-lens web queries',
    status: 'running',
    detail: `Contrasting ${bookA.shortName || bookA.bookTitle} vs. ${bookB.shortName || bookB.bookTitle}`,
  });
  const queryPlan = buildComparisonQueryPlan(bookA, bookB, { topic: cleanTopic, articleContext });
  emit({
    id: 'plan_lens',
    label: 'Planned dual-lens adversarial queries',
    status: 'done',
    detail: `${queryPlan.allQueries.length} shared web queries covering both worldviews`,
    queries: queryPlan.allQueries,
    durationMs: Date.now() - tPlan,
  });

  const tRss = Date.now();
  emit({
    id: 'gather_rss',
    label: 'Fetching shared live Google News RSS wire',
    status: 'running',
    detail: 'Ensuring both books are tested on identical headlines…',
  });
  const rssRes = await fetchGoogleNewsRss(queryPlan.allQueries, { maxPerQuery: 5, maxTotal: 7 });
  let liveStories = rssRes.stories;
  let usedMarketWire = false;

  if (articleContext?.ok) {
    liveStories = [
      {
        title: articleContext.title,
        source: articleContext.source,
        url: articleContext.url,
        publishedAt: new Date().toISOString(),
        snippet: articleContext.description || articleContext.excerpt.slice(0, 220),
      },
      ...liveStories.filter((s) => s.url !== articleContext.url),
    ].slice(0, 7);
  }

  if (liveStories.length === 0) {
    liveStories = buildMarketWireFallback(allMarkets, quantSummary, bookA);
    usedMarketWire = true;
  }

  emit({
    id: 'gather_rss',
    label: usedMarketWire ? 'Loaded shared Meridian market wire' : `Locked ${liveStories.length} shared live headlines`,
    status: usedMarketWire ? 'warn' : 'done',
    detail: usedMarketWire
      ? 'Fallback wire ready for head-to-head comparison'
      : `Sources: ${[...new Set(liveStories.map((s) => s.source))].slice(0, 4).join(', ')}`,
    sources: liveStories.slice(0, 6).map((s) => ({ title: s.title, url: s.url })),
    durationMs: Date.now() - tRss,
  });

  const hasLlmKey = providerTier !== 'rss:deterministic';
  const tAgent = Date.now();
  emit({
    id: 'web_agent_search',
    label: hasLlmKey
      ? 'Running native LLM web search & side-by-side tribunal'
      : 'Comparing both books on live RSS headlines',
    status: 'running',
    detail: `${bookA.author} vs. ${bookB.author} on "${topicLabel}"`,
  });

  const fallbackCmp = buildDeterministicComparison({
    bookA,
    bookB,
    stories: liveStories,
    topicLabel,
    boundContractsA,
    boundContractsB,
    allMarkets,
    quantSummary,
  });

  let finalCmp = fallbackCmp;
  let provider = usedMarketWire
    ? 'Meridian Dual-Lens Market-Wire Referee'
    : 'Meridian Dual-Lens RSS Referee (Deterministic)';
  let mode = 'deterministic';
  let webSearchMethod = usedMarketWire ? 'market_wire' : 'google_news_rss';
  let webQueries = [...queryPlan.allQueries];
  let groundingSources = liveStories.map((s) => ({ title: s.title, url: s.url }));

  if (hasLlmKey) {
    const promptPayload = {
      today_date: asOf,
      shared_topic: topicLabel,
      bookA: summarizeBookContext(bookA, boundContractsA),
      bookB: summarizeBookContext(bookB, boundContractsB),
      target_article: articleContext?.ok
        ? { url: articleContext.url, title: articleContext.title, excerpt: articleContext.excerpt }
        : articleContext?.note
        ? { url: articleContext.url, note: articleContext.note }
        : null,
      shared_live_rss_wire: liveStories.slice(0, 6).map((s) => ({
        title: s.title,
        source: s.source,
        publishedAt: s.publishedAt,
        url: s.url,
        snippet: s.snippet,
      })),
      macro_snapshot: quantSummary
        ? {
            btc: `$${Math.round(quantSummary.btc.current)} (${quantSummary.btc.return6mPct}% 6M)`,
            gold: `$${Math.round(quantSummary.gold.current)} (${quantSummary.gold.return6mPct}% 6M)`,
            brent: `$${quantSummary.brent.current}/bbl (${quantSummary.brent.return6mPct}% 6M)`,
            us10y: `${quantSummary.us10y.current}%`,
          }
        : null,
    };

    const userPrompt = `Compare Book A ("${bookA.bookTitle}" by ${bookA.author}, ${bookA.year}) vs. Book B ("${bookB.bookTitle}" by ${bookB.author}, ${bookB.year}) side-by-side on the SAME live news stories about "${topicLabel}". Return ONLY JSON.\n\nContext:\n${JSON.stringify(promptPayload, null, 2)}`;
    const systemPrompt = buildCompareSystemPrompt();

    const nativeRes = await callLlmWithNativeWebSearch({ systemPrompt, userPrompt, runtimeKeys: effectiveKeys });
    if (nativeRes?.parsed) {
      mode = 'llm';
      provider = nativeRes.provider;
      webSearchMethod = nativeRes.webSearchMethod;
      if (nativeRes.webQueries?.length) webQueries = [...new Set([...nativeRes.webQueries, ...webQueries])];
      if (nativeRes.groundingSources?.length) {
        groundingSources = dedupeSources([...nativeRes.groundingSources, ...groundingSources]);
      }
      finalCmp = normalizeComparison(nativeRes.parsed, fallbackCmp, bookA, bookB, groundingSources, allMarkets, quantSummary);
    } else {
      const rssLlmRes = await callLlmWithoutWebTool({ systemPrompt, userPrompt, runtimeKeys: effectiveKeys });
      if (rssLlmRes?.parsed) {
        mode = 'llm';
        provider = rssLlmRes.provider;
        webSearchMethod = rssLlmRes.webSearchMethod;
        finalCmp = normalizeComparison(rssLlmRes.parsed, fallbackCmp, bookA, bookB, groundingSources, allMarkets, quantSummary);
      }
    }
  }

  emit({
    id: 'web_agent_search',
    label: mode === 'llm' ? `Compared via ${provider}` : 'Completed side-by-side comparison',
    status: 'done',
    detail: `${finalCmp.headToHead.winnerLabel} across ${finalCmp.storyComparisons.length} stories`,
    queries: webQueries.slice(0, 6),
    sources: dedupeSources([
      ...finalCmp.storyComparisons.map((s) => ({ title: s.headline, url: s.url })),
      ...groundingSources,
    ]).slice(0, 8),
    durationMs: Date.now() - tAgent,
  });

  emit({
    id: 'market_cross_check',
    label: 'Cross-checked clashes against live prediction markets',
    status: 'done',
    detail: `Compared ${boundContractsA.length + boundContractsB.length} bound market contracts`,
    durationMs: 2,
  });

  emit({
    id: 'finalize_cache',
    label: `Cached ${NEWS_REFRESH_INTERVAL_HOURS}-hour head-to-head comparison`,
    status: 'done',
    detail: `Saved to SQLite (${webSearchMethod})`,
    durationMs: 2,
  });

  const payloadToStore = {
    ...finalCmp,
    webQueries,
    groundingSources,
    agentTrace: trace,
  };

  const timestamps = saveCachedComparison(cacheKey, bookA.id, bookB.id, topicKey, payloadToStore, {
    provider,
    mode,
    webSearchMethod,
  });

  return {
    bookAId: bookA.id,
    bookBId: bookB.id,
    topic: topicLabel,
    articleUrl: cleanArticleUrl || null,
    cached: false,
    fromDailyEdition: false,
    edition: getEditionStatus(),
    provider,
    mode,
    webSearchMethod,
    ...timestamps,
    ...payloadToStore,
  };
}
