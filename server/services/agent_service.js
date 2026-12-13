/**
 * Two-Stage Philosophical Agent Service + SQLite 24h Cache.
 *
 * Stage 1 (Selection Agent): Reads a news story and chooses:
 *   - 3–4 most relevant thinkers from the 31-thinker roster
 *   - 1 thinker who would be blindsided / challenged by the story
 *
 * Stage 2 (Reading Agent): Writes a bespoke philosophical reading through a
 * chosen thinker's concepts, articulates their blind spot or why they are blindsided,
 * and offers advice ONLY when genuinely probant.
 *
 * Strictly zero numeric metrics, scores, or market indices.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { THINKERS, THINKER_MAP, getThinkerById } from '../config/thinkers.js';
import { callLlmJson } from './llm_client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'atlas-agent.sqlite');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const PROMPT_VERSION = 'v3';

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS selection_cache (
    cache_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reading_cache (
    cache_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

function hashNews(news = {}) {
  const normalized = [
    String(news.title || '').trim(),
    String(news.url || '').trim(),
    String(news.category || '').trim(),
    String(news.snippet || '').trim(),
    String(news.articleExcerpt || '').slice(0, 600).trim(),
  ].join('|');
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 20);
}

function getCachedRow(table, key) {
  const row = db
    .prepare(`SELECT payload_json, provider, model, created_at, expires_at FROM ${table} WHERE cache_key = ?`)
    .get(key);
  if (!row) return null;
  if (Date.now() > row.expires_at) {
    db.prepare(`DELETE FROM ${table} WHERE cache_key = ?`).run(key);
    return null;
  }
  try {
    return {
      payload: JSON.parse(row.payload_json),
      provider: row.provider,
      model: row.model,
      createdAt: row.created_at,
    };
  } catch {
    return null;
  }
}

function setCachedRow(table, key, payload, provider, model) {
  const now = Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO ${table} (cache_key, payload_json, provider, model, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(key, JSON.stringify(payload), provider, model, now, now + CACHE_TTL_MS);
}

function buildCompactDirectoryForPrompt() {
  return THINKERS.map((t) => ({
    id: t.id,
    name: t.name,
    discipline: t.discipline,
    isPolymath: t.isPolymath,
    keyConcepts: t.keyConcepts,
    textualMechanisms: (t.textualMechanisms || []).map((m) => `${m.text}: ${m.mechanism}`),
    worldviewLens: t.worldviewLens,
    blindSpotTriggers: t.blindSpotTriggers,
  }));
}

function formatNewsContext(news = {}) {
  const lines = [
    `Headline: ${news.title || ''}`,
    `Source: ${news.source || 'Unknown'}`,
    `Category: ${news.category || 'World'}`,
  ];
  if (news.publishedAt) lines.push(`Published: ${news.publishedAt}`);
  if (news.snippet) lines.push(`Summary/Snippet: ${news.snippet}`);
  if (news.articleExcerpt) lines.push(`Article Excerpt: ${news.articleExcerpt.slice(0, 2200)}`);
  return lines.join('\n');
}

function enrichPick(thinker, extra) {
  return {
    thinkerId: thinker.id,
    name: thinker.name,
    lifespan: thinker.lifespan,
    discipline: thinker.discipline,
    isPolymath: thinker.isPolymath,
    portrait: thinker.portrait,
    ...extra,
  };
}

function buildFallbackSelection(news) {
  const text = `${news.title || ''} ${news.snippet || ''} ${news.category || ''}`.toLowerCase();
  const scored = THINKERS.map((t) => {
    let hits = 0;
    for (const kw of t.fallbackKeywords || []) {
      if (text.includes(kw.toLowerCase())) hits += 1;
    }
    return { thinker: t, hits };
  });

  scored.sort((a, b) => b.hits - a.hits);

  const recommended = [];
  const usedIds = new Set();
  for (const item of scored) {
    if (recommended.length >= 3) break;
    if (!usedIds.has(item.thinker.id)) {
      usedIds.add(item.thinker.id);
      recommended.push(
        enrichPick(item.thinker, {
          conceptTriggered: item.thinker.keyConcepts[0],
          whySelected: `${item.thinker.name}'s focus on ${item.thinker.keyConcepts[0].toLowerCase()} directly illuminates the tensions in this story.`,
        })
      );
    }
  }

  const blindCandidate =
    THINKERS.slice()
      .reverse()
      .find((t) => !usedIds.has(t.id)) || THINKERS[THINKERS.length - 1];

  return {
    newsSummary:
      news.snippet ||
      `This story raises competing questions of power, social order, and how people interpret shifting events.`,
    recommended,
    blindsided: enrichPick(blindCandidate, {
      conceptChallenged: blindCandidate.keyConcepts[0],
      whyBlindsided: `${blindCandidate.name} would be challenged here because ${blindCandidate.blindSpotTriggers.charAt(0).toLowerCase()}${blindCandidate.blindSpotTriggers.slice(1)}`,
    }),
  };
}

/**
 * Stage 1: Selection Agent chooses 3–4 relevant thinkers + 1 blindsided thinker for a news item.
 */
export async function selectThinkersForNews({ news, forceRefresh = false, runtimeKeys = {} }) {
  if (!news || !news.title) {
    throw new Error('News item with title is required.');
  }

  const cacheKey = `sel:${PROMPT_VERSION}:${hashNews(news)}`;
  if (!forceRefresh) {
    const cached = getCachedRow('selection_cache', cacheKey);
    if (cached) {
      return {
        ...cached.payload,
        provider: cached.provider,
        model: cached.model,
        cached: true,
      };
    }
  }

  const systemPrompt = `You are the editorial routing agent for Atlas, a minimalist philosophical & social-science reader.
Your job is to inspect a real-world news item and select thinkers from a fixed ${THINKERS.length}-person roster.

RULES:
1. Do NOT force bad fits. Pick 3 or 4 thinkers whose exact concepts genuinely illuminate this specific event.
2. Pick exactly 1 distinct thinker (NOT in the recommended list) who would be BLINDSIDED, surprised, or whose core assumptions are contradicted by this event.
3. Use ONLY exact thinkerId values from the provided roster.
4. Write crisp, concrete, non-generic explanations referencing the actual story.
5. NEVER include numeric scores, percentages, probabilities, rankings, or metrics anywhere in your output.

Return valid JSON with this exact schema:
{
  "newsSummary": "1-2 sharp sentences summarizing what is fundamentally at stake in this news story.",
  "recommended": [
    {
      "thinkerId": "exact_id_from_roster",
      "conceptTriggered": "Short name of their specific concept (2-6 words)",
      "whySelected": "One lucid sentence explaining what this thinker notices in this exact story."
    }
  ],
  "blindsided": {
    "thinkerId": "exact_id_not_in_recommended",
    "conceptChallenged": "Short name of their challenged premise (2-6 words)",
    "whyBlindsided": "One lucid sentence explaining why this real event surprises or undermines their framework."
  }
}`;

  const userPrompt = `NEWS STORY:\n${formatNewsContext(news)}\n\nROSTER OF ${THINKERS.length} THINKERS:\n${JSON.stringify(
    buildCompactDirectoryForPrompt()
  )}`;

  const llmRes = await callLlmJson({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
    maxTokens: 4096,
    runtimeKeys,
  });

  if (!llmRes) {
    const fallback = buildFallbackSelection(news);
    return {
      ...fallback,
      provider: 'fallback',
      model: 'deterministic-offline',
      cached: false,
    };
  }

  const raw = llmRes.data;
  const usedIds = new Set();
  const recommended = [];

  for (const item of Array.isArray(raw.recommended) ? raw.recommended : []) {
    const thinker = getThinkerById(item?.thinkerId);
    if (!thinker || usedIds.has(thinker.id)) continue;
    usedIds.add(thinker.id);
    recommended.push(
      enrichPick(thinker, {
        conceptTriggered: String(item.conceptTriggered || thinker.keyConcepts[0]).trim(),
        whySelected: String(item.whySelected || '').trim() || thinker.worldviewLens,
      })
    );
    if (recommended.length >= 4) break;
  }

  // Ensure at least 3 distinct recommended thinkers if LLM returned fewer valid IDs
  if (recommended.length < 3) {
    const fb = buildFallbackSelection(news);
    for (const item of fb.recommended) {
      if (recommended.length >= 3) break;
      if (!usedIds.has(item.thinkerId)) {
        usedIds.add(item.thinkerId);
        recommended.push(item);
      }
    }
  }

  let blindThinker = getThinkerById(raw?.blindsided?.thinkerId);
  if (!blindThinker || usedIds.has(blindThinker.id)) {
    blindThinker = THINKERS.find((t) => !usedIds.has(t.id)) || THINKERS[THINKERS.length - 1];
  }

  const blindsided = enrichPick(blindThinker, {
    conceptChallenged:
      String(raw?.blindsided?.conceptChallenged || blindThinker.keyConcepts[0]).trim(),
    whyBlindsided:
      String(raw?.blindsided?.whyBlindsided || '').trim() ||
      `${blindThinker.name}'s assumptions face real-world friction here: ${blindThinker.blindSpotTriggers}`,
  });

  const payload = {
    newsSummary:
      String(raw.newsSummary || '').trim() ||
      news.snippet ||
      'This story brings competing ideas of power, culture, and knowledge into sharp focus.',
    recommended,
    blindsided,
  };

  setCachedRow('selection_cache', cacheKey, payload, llmRes.provider, llmRes.model);
  return {
    ...payload,
    provider: llmRes.provider,
    model: llmRes.model,
    cached: false,
  };
}

function buildFallbackReading({ news, thinker, role }) {
  const isBlindsided = role === 'blindsided';
  const mechA = thinker.textualMechanisms?.[0];
  const mechB = thinker.textualMechanisms?.[1] || mechA;
  return {
    thinkerId: thinker.id,
    role,
    headline: `${thinker.name} on ${news.title.slice(0, 68)}`,
    keyConcepts: thinker.keyConcepts.slice(0, 3),
    textsReferenced: [mechA?.text, mechB?.text].filter(Boolean),
    reading: [
      `Examining "${news.title}" alongside ${thinker.name}'s account in ${mechA?.text || thinker.majorWorks[0]} clarifies the structural forces beneath the immediate headline. ${mechA?.mechanism || thinker.worldviewLens}`,
      `A complementary line of analysis from ${mechB?.text || thinker.majorWorks[0]} explains why ordinary institutional responses often misfire here: ${mechB?.mechanism || thinker.worldviewLens}`,
      `Taken together, these mechanisms redirect attention away from surface personalities toward the durable incentives, categories, and expectations shaping how this episode unfolds.`,
    ],
    blindsidedNote: {
      heading: isBlindsided
        ? `Why this blindsides ${thinker.name}`
        : `Where ${thinker.name}'s lens falls short`,
      text: `${thinker.blindSpotTriggers}`,
    },
    advice: {
      isProbant: false,
      title: '',
      points: [],
    },
  };
}

function formatTextualMechanisms(thinker) {
  return (thinker.textualMechanisms || [])
    .map((m) => `- [${m.text}]: ${m.mechanism}`)
    .join('\n');
}

/**
 * Stage 2: Reading Agent writes a full philosophical reading of the news item through a chosen thinker.
 */
export async function generateThinkerReading({
  news,
  thinkerId,
  role = 'recommended',
  selectionReason = '',
  forceRefresh = false,
  runtimeKeys = {},
  onStep,
}) {
  const thinker = THINKER_MAP[thinkerId];
  if (!thinker) {
    throw new Error(`Unknown thinker ID: ${thinkerId}`);
  }
  if (!news || !news.title) {
    throw new Error('News item with title is required.');
  }

  const normalizedRole = role === 'blindsided' ? 'blindsided' : role === 'directory' ? 'directory' : 'recommended';

  onStep?.({
    step: 'Reading story',
    detail: news.title,
  });

  onStep?.({
    step: `Consulting ${thinker.name}'s texts`,
    detail: `${thinker.discipline} · ${(thinker.textualMechanisms || []).slice(0, 2).map((m) => m.text).join(', ')}`,
  });

  const cacheKey = `read:${PROMPT_VERSION}:${hashNews(news)}:${thinker.id}:${normalizedRole}`;
  if (!forceRefresh) {
    const cached = getCachedRow('reading_cache', cacheKey);
    if (cached) {
      onStep?.({
        step: 'Loaded cached essay',
        detail: `${thinker.name} (${cached.model})`,
      });
      return {
        ...cached.payload,
        thinker: {
          id: thinker.id,
          name: thinker.name,
          lifespan: thinker.lifespan,
          discipline: thinker.discipline,
          isPolymath: thinker.isPolymath,
          portrait: thinker.portrait,
          majorWorks: thinker.majorWorks,
          polymathNote: thinker.polymathNote || null,
        },
        provider: cached.provider,
        model: cached.model,
        cached: true,
      };
    }
  }

  onStep?.({
    step: `Drafting analytical essay via ${thinker.name}`,
    detail:
      normalizedRole === 'blindsided'
        ? 'Testing which textual premise breaks against this event'
        : 'Grounding story facts in textual mechanisms and evaluating advice',
  });

  const mechanismsBlock = formatTextualMechanisms(thinker);
  const bannedList = (thinker.bannedCliches || []).map((c) => `"${c}"`).join(', ');

  const systemPrompt = `You are the senior analytical essayist for Atlas. Write a sharp, unsentimental, third-person analytical essay interpreting a real news story through the specific textual mechanisms of ${thinker.name} (${thinker.lifespan}).

ANTI-CARICATURE & VOICE RULES (STRICTLY ENFORCED):
1. THIRD-PERSON ANALYTICAL VOICE ONLY: Write in crisp editorial third-person (e.g., "Through ${thinker.name}'s lens...", "Measured against ${thinker.name}'s argument in...", "${thinker.name}'s account of..."). NEVER write in first person as the thinker ("I argue", "In my view", "As ${thinker.name}, I...", "Take my advice"), NEVER do theatrical cosplay or archaic costume-party dialogue.
2. MECHANISM GROUNDING (MANDATORY): Anchor your diagnosis explicitly in AT LEAST TWO of the specific textual mechanisms listed below for ${thinker.name}, citing the actual text/chapter naturally and applying its causal logic to concrete actors, institutions, or tensions in this news story.
3. BAN CATCHPHRASES & CARICATURES: Do NOT reduce ${thinker.name} to cartoon slogans. Explicitly avoid these banned clichés/tropes: ${bannedList || 'generic textbook slogans'}.
4. VARY YOUR OPENINGS: Begin directly with the analytical tension in the story—do not open mechanically with generic biography or filler.
5. ZERO METRICS: Never include numeric scores, confidence percentages, probabilities, or market tickers.
6. HONEST BLIND SPOT ("blindsidedNote"):
   - If role is "blindsided": detail precisely which textual premise or historical assumption of ${thinker.name} this real event contradicts or catches unprepared.
   - Otherwise: explain honestly where ${thinker.name}'s framework reaches its analytical limit or misreads part of this story.
7. PROBANT ADVICE RULE ("advice"):
   - Set "isProbant": true ONLY if ${thinker.name}'s textual mechanisms yield genuinely illuminating, non-trivial, concrete guidance for citizens, policymakers, or observers navigating this specific situation (2 to 3 crisp points written in third-person analytical framing, e.g., "Audit...", "Distinguish...", never costume roleplay).
   - If giving advice would feel forced, anachronistic, or preachy for this thinker/story, set "isProbant": false, "title": "", and "points": [].

Return valid JSON with this exact schema:
{
  "headline": "6-11 word crisp editorial title capturing ${thinker.name}'s analytical angle on this story",
  "keyConcepts": ["2 to 4 exact mechanisms/concepts from ${thinker.name} applied here"],
  "textsReferenced": ["1 to 3 specific texts/chapters invoked in the essay"],
  "reading": [
    "Paragraph 1: Direct diagnosis of the news story anchored in ${thinker.name}'s first specific textual mechanism and work.",
    "Paragraph 2: Deeper structural dynamic—applying a second textual mechanism from ${thinker.name} to reveal what conventional coverage misses.",
    "Paragraph 3: Broader analytical consequence for institutions, power, knowledge, or culture going forward."
  ],
  "blindsidedNote": {
    "heading": "${normalizedRole === 'blindsided' ? `Why this blindsides ${thinker.name}` : `Where ${thinker.name}'s lens falls short`}",
    "text": "One rigorous paragraph detailing the exact textual premise that breaks down or blind spot exposed."
  },
  "advice": {
    "isProbant": true,
    "title": "Practical orientation from ${thinker.name}'s analysis",
    "points": ["Concrete analytical/practical point 1", "Concrete analytical/practical point 2"]
  }
}`;

  const userPrompt = `THINKER PROFILE:
Name: ${thinker.name} (${thinker.lifespan})
Discipline: ${thinker.discipline}${thinker.isPolymath ? ' (Cross-Disciplinary Polymath)' : ''}
Major Works: ${thinker.majorWorks.join(', ')}

TEXTUAL MECHANISMS TO ANCHOR TO:
${mechanismsBlock}

Worldview Lens: ${thinker.worldviewLens}
Blind Spots: ${thinker.blindSpotTriggers}
When Advice Is Probant: ${thinker.advisoryStyle}
BANNED CLICHÉS: ${bannedList}
Role for This Story: ${normalizedRole}${selectionReason ? `\nRouting Context: ${selectionReason}` : ''}

NEWS STORY:
${formatNewsContext(news)}`;

  const llmRes = await callLlmJson({
    systemPrompt,
    userPrompt,
    temperature: 0.45,
    maxTokens: 4096,
    runtimeKeys,
  });

  if (!llmRes) {
    const fb = buildFallbackReading({ news, thinker, role: normalizedRole });
    return {
      ...fb,
      thinker: {
        id: thinker.id,
        name: thinker.name,
        lifespan: thinker.lifespan,
        discipline: thinker.discipline,
        isPolymath: thinker.isPolymath,
        portrait: thinker.portrait,
        majorWorks: thinker.majorWorks,
        polymathNote: thinker.polymathNote || null,
      },
      provider: 'fallback',
      model: 'deterministic-offline',
      cached: false,
    };
  }

  const raw = llmRes.data;
  const readingParagraphs = Array.isArray(raw.reading)
    ? raw.reading.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 4)
    : [];

  const isProbant = Boolean(raw?.advice?.isProbant);
  const advicePoints =
    isProbant && Array.isArray(raw?.advice?.points)
      ? raw.advice.points.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 3)
      : [];

  const textsReferenced = Array.isArray(raw.textsReferenced)
    ? raw.textsReferenced.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3)
    : (thinker.textualMechanisms || []).slice(0, 2).map((m) => m.text);

  const payload = {
    thinkerId: thinker.id,
    role: normalizedRole,
    headline: String(raw.headline || '').trim() || `${thinker.name} on ${news.title}`,
    keyConcepts:
      Array.isArray(raw.keyConcepts) && raw.keyConcepts.length > 0
        ? raw.keyConcepts.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 4)
        : thinker.keyConcepts.slice(0, 3),
    textsReferenced,
    reading:
      readingParagraphs.length > 0
        ? readingParagraphs
        : buildFallbackReading({ news, thinker, role: normalizedRole }).reading,
    blindsidedNote: {
      heading:
        String(raw?.blindsidedNote?.heading || '').trim() ||
        (normalizedRole === 'blindsided'
          ? `Why this blindsides ${thinker.name}`
          : `Where ${thinker.name}'s lens falls short`),
      text:
        String(raw?.blindsidedNote?.text || '').trim() || thinker.blindSpotTriggers,
    },
    advice: {
      isProbant: isProbant && advicePoints.length > 0,
      title:
        isProbant && advicePoints.length > 0
          ? String(raw?.advice?.title || '').trim() || `Orientation from ${thinker.name}'s framework`
          : '',
      points: advicePoints,
    },
  };

  setCachedRow('reading_cache', cacheKey, payload, llmRes.provider, llmRes.model);
  onStep?.({
    step: 'Complete',
    detail: payload.advice.isProbant
      ? `${thinker.name}'s analytical reading & orientation ready`
      : `${thinker.name}'s analytical reading ready`,
  });

  return {
    ...payload,
    thinker: {
      id: thinker.id,
      name: thinker.name,
      lifespan: thinker.lifespan,
      discipline: thinker.discipline,
      isPolymath: thinker.isPolymath,
      portrait: thinker.portrait,
      majorWorks: thinker.majorWorks,
      polymathNote: thinker.polymathNote || null,
    },
    provider: llmRes.provider,
    model: llmRes.model,
    cached: false,
  };
}

/**
 * Answers a user follow-up question on the active story from a chosen thinker's perspective.
 */
export async function askThinkerFollowUp({
  news,
  thinkerId,
  question,
  priorReading = null,
  runtimeKeys = {},
}) {
  const thinker = THINKER_MAP[thinkerId];
  if (!thinker) {
    throw new Error(`Unknown thinker ID: ${thinkerId}`);
  }
  const cleanQ = String(question || '').trim();
  if (!cleanQ) {
    throw new Error('Please enter a question.');
  }

  const mechanismsBlock = formatTextualMechanisms(thinker);
  const bannedList = (thinker.bannedCliches || []).map((c) => `"${c}"`).join(', ');

  const systemPrompt = `You are answering a reader's follow-up question about a live news story using the analytical framework of ${thinker.name} (${thinker.lifespan}).
RULES:
- STRICT THIRD-PERSON ANALYTICAL VOICE: Never write in first-person roleplay as ${thinker.name}. Write concisely as an analyst ("Through ${thinker.name}'s account of...", "In ${thinker.textualMechanisms?.[0]?.text || thinker.majorWorks[0]}...").
- Anchor your response in specific mechanisms from ${thinker.name}'s texts below rather than bare slogans.
- AVOID BANNED CLICHÉS: ${bannedList || 'generic catchphrases'}.
- Never invent numeric metrics or scores. If the question exposes a blind spot in ${thinker.name}'s framework, acknowledge it briefly and honestly.

Return valid JSON:
{
  "answer": "1 to 2 crisp analytical paragraphs directly answering the user's question in light of the news story."
}`;

  const priorContext = priorReading?.headline
    ? `\nPRIOR READING HEADLINE: ${priorReading.headline}\nKEY CONCEPTS USED: ${(priorReading.keyConcepts || []).join(', ')}`
    : '';

  const userPrompt = `THINKER TEXTUAL MECHANISMS:\n${mechanismsBlock}\n\nNEWS STORY:\n${formatNewsContext(news)}${priorContext}\n\nUSER QUESTION: ${cleanQ}`;

  const llmRes = await callLlmJson({
    systemPrompt,
    userPrompt,
    temperature: 0.4,
    maxTokens: 2500,
    runtimeKeys,
  });

  if (!llmRes) {
    return {
      thinkerId: thinker.id,
      answer: `Examined through ${thinker.name}'s analysis in ${thinker.textualMechanisms?.[0]?.text || thinker.majorWorks[0]}, this question turns on a concrete mechanism: ${thinker.textualMechanisms?.[0]?.mechanism || thinker.worldviewLens}`,
      provider: 'fallback',
      model: 'deterministic-offline',
    };
  }

  return {
    thinkerId: thinker.id,
    answer:
      String(llmRes.data?.answer || '').trim() ||
      `Through ${thinker.name}'s framework in ${thinker.textualMechanisms?.[0]?.text || thinker.majorWorks[0]}, this turns on ${thinker.keyConcepts[0]}.`,
    provider: llmRes.provider,
    model: llmRes.model,
  };
}
