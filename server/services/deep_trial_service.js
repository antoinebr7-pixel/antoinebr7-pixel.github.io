/**
 * Per-Book 5-Step Deep Trial Service (`deep_trial_service.js`)
 * Executes the on-demand 5-step adversarial book tribunal for any of the 26 audited
 * first-edition books and caches each result in SQLite for 24 hours.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'deep-trials.sqlite');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS deep_trials (
    framework_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

export const DEEP_TRIAL_REFEREE_SYSTEM_PROMPT = `You are \`deep_trial_referee\`, an adversarial predictive-nonfiction book auditor.
Conduct a 5-STEP DEEP TRIAL of ONE specific FIRST-EDITION BOOK (never conflating sequels or separate works) against TODAY'S live prediction-market contracts (Kalshi, Polymarket, Metaculus) and 6-month Bitcoin, Gold, Brent Crude, and US 10Y quant metrics.

STRICT ANTI-SYCOPHANCY & GOODHART-PROOF RULES:
- Audit the book's locked 1st-edition claims against publication-day baselines (Brier Skill Score).
- Explicitly expose Karl Popper / Philip Tetlock belief-system escape hatches (Off-on-Timing, Close-Call Counterfactual, Right-Mistake Alarmism, Definitional Elasticity, Base-Rate Padding, Goalpost Shifting).
- VALIDATED requires confidence_score >= 85 AND ZERO REFUTED 1st-edition flagship claims.
- 1 REFUTED flagship claim caps verdict at MIXED (<= 82).
- >= 2 REFUTED claims or score < 55 MUST rule CHALLENGED.

OUTPUT ONLY VALID JSON matching:
{
  "verdict": "VALIDATED | CHALLENGED | MIXED",
  "confidence_score": 0,
  "headline_ruling": "1-sentence courtroom ruling on this specific first-edition book.",
  "step1_falsifiable_claims": [
    { "claim": "Locked 1st-edition claim", "status": "CONFIRMED | REFUTED | PENDING", "evidence_note": "Empirical check against live markets" }
  ],
  "step2_defense_brief": {
    "thesis": "Strongest honest steelman of this book using live evidence.",
    "exhibits": [
      { "source": "Kalshi|Polymarket|Metaculus|Macro", "contract": "Market or asset", "metric": "Live probability or price", "argument": "How this supports the book" }
    ]
  },
  "step3_prosecution_brief": {
    "thesis": "Hardest cross-examination exposing falsified claims, escape hatches, and portfolio/policy costs.",
    "exhibits": [
      { "source": "Kalshi|Polymarket|Metaculus|Macro", "contract": "Market or asset", "metric": "Live probability or price", "argument": "How this contradicts the book" }
    ]
  },
  "step4_tetlock_crux": {
    "contract_title": "Single highest-leverage live contract separating true vs false",
    "source": "Kalshi|Polymarket|Metaculus|Macro",
    "current_probability": "Live odds or price",
    "flip_threshold": "Exact level & timeframe that flips the verdict",
    "why_it_is_the_crux": "2-sentence superforecaster explanation"
  },
  "step5_world_2030_projection": {
    "if_author_is_right": "2-sentence picture of 2030 if this book's thesis dominates",
    "geopolitics_2030": "2030 geopolitical & alliance order",
    "money_and_assets_2030": "2030 USD, rates, Gold, Oil & BTC regime",
    "ai_and_society_2030": "2030 AI capability & governance regime",
    "early_signposts_2027": ["Measurable 2027 signpost 1", "Measurable 2027 signpost 2"]
  }
}`;

export function buildDeepTrialUserPrompt({ framework, boundContracts, quantSummary, asOf }) {
  const ctx = {
    as_of: asOf,
    book_on_trial: {
      id: framework.id,
      bookTitle: framework.bookTitle || framework.title,
      author: framework.author,
      edition: framework.edition,
      publishedDate: framework.publishedDate,
      publisher: framework.publisher,
      isbn13: framework.isbn13,
      falsifiabilityGrade: framework.falsifiabilityGrade,
      brierMetrics: framework.brierMetrics,
      escapeHatches: framework.escapeHatches,
      lockedFirstEditionClaims: framework.lockedFirstEditionClaims,
      currentVerdict: framework.verdict,
      liveMarketScore: framework.confidence_score,
    },
    macro_6m_quant: {
      btc: quantSummary.btc,
      gold: quantSummary.gold,
      brent: quantSummary.brent,
      us10y: quantSummary.us10y,
      btc_gold_cross: quantSummary.btcGoldCross,
    },
    bound_live_contracts: boundContracts.slice(0, 10),
  };

  return `Conduct the 5-Step Per-Book Deep Trial for "${framework.bookTitle || framework.title}" (${framework.edition || framework.year}) using ONLY the empirical data below:\n\n${JSON.stringify(
    ctx,
    null,
    2
  )}`;
}

function getCachedTrial(frameworkId) {
  const row = db
    .prepare('SELECT payload_json, provider, mode, created_at, expires_at FROM deep_trials WHERE framework_id = ?')
    .get(frameworkId);
  if (!row) return null;
  if (Date.now() > row.expires_at) return null;
  try {
    return {
      cached: true,
      provider: row.provider,
      mode: row.mode,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      dossier: JSON.parse(row.payload_json),
    };
  } catch {
    return null;
  }
}

function saveCachedTrial(frameworkId, dossier, provider, mode) {
  const now = Date.now();
  const expiresAt = now + CACHE_TTL_MS;
  db.prepare(
    `INSERT INTO deep_trials (framework_id, payload_json, provider, mode, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(framework_id) DO UPDATE SET
       payload_json = excluded.payload_json,
       provider = excluded.provider,
       mode = excluded.mode,
       created_at = excluded.created_at,
       expires_at = excluded.expires_at`
  ).run(frameworkId, JSON.stringify(dossier), provider, mode, now, expiresAt);

  return {
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export function getCacheStats() {
  const now = Date.now();
  const row = db
    .prepare('SELECT COUNT(*) AS active_count FROM deep_trials WHERE expires_at > ?')
    .get(now);
  return { sqlitePath: DB_PATH, activeCachedTrials: row?.active_count || 0, ttlHours: 24 };
}

function validateDeepTrial(parsed) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.step1_falsifiable_claims)) return null;
  if (!parsed.step2_defense_brief || !parsed.step3_prosecution_brief) return null;
  if (!parsed.step4_tetlock_crux || !parsed.step5_world_2030_projection) return null;
  return parsed;
}

function findCruxContract(framework, boundContracts, allMarkets) {
  const rx = framework.cruxMatcher ? new RegExp(framework.cruxMatcher, 'i') : null;
  if (rx) {
    const hit =
      boundContracts.find((c) => rx.test(c.title)) ||
      allMarkets.find((m) => m.probability !== null && rx.test(`${m.title} ${m.subtitle || ''}`));
    if (hit) return hit;
  }
  return boundContracts[0] || allMarkets.find((m) => m.probability !== null) || null;
}

function buildDeterministicDeepTrial({ framework, boundContracts, quantSummary, allMarkets }) {
  const btc = quantSummary.btc;
  const gold = quantSummary.gold;
  const brent = quantSummary.brent;
  const us10y = quantSummary.us10y;
  const crux = findCruxContract(framework, boundContracts, allMarkets);

  const lockedClaims = (framework.lockedFirstEditionClaims || []).map((c) => ({
    claim: `${c.claim} [${c.section} · Target: ${c.deadline}]`,
    status: c.status,
    evidence_note: `${c.liveMarketCheck} (Pub-day baseline: ${c.pubDayBaselineProb}% vs. Book implied: ${c.bookImpliedProb}%)`,
  }));

  const defenseExhibits = (framework.proving_evidence || []).map((p) => ({
    source: p.source,
    contract: p.market,
    metric: p.metric,
    argument: p.why,
  }));

  if (defenseExhibits.length === 0) {
    defenseExhibits.push({
      source: 'Methodology',
      contract: `${framework.bookTitle || framework.title} (${framework.year}) Falsifiability Audit`,
      metric: `Grade ${framework.falsifiabilityGrade} (${framework.falsifiabilityScore}/100)`,
      argument:
        framework.falsifiabilityScore >= 75
          ? 'Credit for making explicit, dated claims that third-party markets can actually grade rather than hiding behind vague prose.'
          : 'Captures broad macro/geopolitical anxieties that keep readers alert to tail risk, even without calibrated probabilities.',
    });
  }

  const prosecutionExhibits = (framework.disproving_evidence || []).map((d) => ({
    source: d.source,
    contract: d.market,
    metric: d.metric,
    argument: d.why,
  }));

  if (framework.escapeHatches?.length) {
    prosecutionExhibits.push({
      source: 'Goodhart Audit',
      contract: `Escape Hatches Detected: ${framework.escapeHatches.join(' · ')}`,
      metric: `BSS ${framework.brierMetrics?.brierSkillScore >= 0 ? '+' : ''}${framework.brierMetrics?.brierSkillScore}`,
      argument: framework.escapeHatchDetail,
    });
  } else if (prosecutionExhibits.length === 0) {
    prosecutionExhibits.push({
      source: 'Calibration Watch',
      contract: 'Out-of-Sample Continuity & Regime-Shift Risk',
      metric: `Brier ${framework.brierMetrics?.brierScore} vs. ${framework.brierMetrics?.naiveBaselineBrier} baseline`,
      argument:
        'Even top-scoring frameworks must continually re-earn positive Brier Skill Score against shifting 2027 live market baselines.',
    });
  }

  const cruxProbText = crux
    ? `${crux.probability}%${crux.delta7dPp !== null && crux.delta7dPp !== undefined ? ` (${crux.delta7dPp >= 0 ? '+' : ''}${crux.delta7dPp}pp 7d)` : ''}`
    : `10Y ${us10y.current}% · Brent $${brent.current}`;

  const flipThreshold =
    framework.verdict === 'VALIDATED'
      ? `A sustained >25pp reversal on "${crux?.title || 'key signpost contract'}" or a refuted 1st-edition flagship claim within 12 months would strip strict VALIDATED status.`
      : framework.verdict === 'MIXED'
      ? `Requires resolving the refuted 1st-edition claim or a decisive >30pp move in "${crux?.title || 'primary signpost'}" alongside positive Brier Skill Score (> +0.15).`
      : `Would require an extreme regime reversal (>40pp shift in "${crux?.title || 'primary signpost'}" plus reversal of 5%+ real-rate / equity / GDP baselines) before 2028.`;

  const isGeo = framework.pillar === 'geopolitics';
  const isMacro = framework.pillar === 'macro';
  const isAi = framework.pillar === 'ai';

  return {
    verdict: framework.verdict,
    confidence_score: framework.confidence_score,
    headline_ruling: `${framework.bookTitle || framework.title} (${framework.edition || framework.year}) earns Falsifiability Grade ${framework.falsifiabilityGrade} and Live Market Score ${framework.confidence_score}/100 (${framework.verdict}) — ${framework.dominant_pole}.`,
    step1_falsifiable_claims: lockedClaims,
    step2_defense_brief: {
      thesis: `${framework.what_it_got_right?.[0] || framework.tagline} Falsifiability rationale: ${framework.falsifiabilityRationale}`,
      exhibits: defenseExhibits,
    },
    step3_prosecution_brief: {
      thesis: `${framework.what_it_got_wrong?.[0] || framework.strictCapNote} ${framework.updatingCredit?.note || ''}`,
      exhibits: prosecutionExhibits,
    },
    step4_tetlock_crux: {
      contract_title: crux?.title || `${framework.pillarLabel} Composite Signpost`,
      source: crux?.source || crux?.sourceLabel || 'Composite',
      current_probability: cruxProbText,
      flip_threshold: flipThreshold,
      why_it_is_the_crux: `Unlike narrative debates over "${framework.bookTitle || framework.title}", this liquid market contract (${framework.liquidityFloor?.primaryVenue || 'Kalshi/Polymarket'}) forces real-money consensus on the book's core causal mechanism—defeating off-on-timing and definitional elasticity.`,
    },
    step5_world_2030_projection: {
      if_author_is_right: `If "${framework.bookTitle || framework.title}" dominates through 2030, its core thesis ("${framework.tagline}") overrides ${framework.counterThesis.toLowerCase()}.`,
      geopolitics_2030: isGeo
        ? `Maritime chokepoints, bloc deterrence, and Indo-Pacific/European security competition explicitly validate or refute "${framework.bookTitle}" on live conflict odds.`
        : `Great-power competition stays contested across energy, trade, and sovereign tech without linear global convergence.`,
      money_and_assets_2030: isMacro
        ? `Real yields (today ${us10y.current}%), USD strength (DXY 104.7), Gold ($${Math.round(gold.current).toLocaleString()}), and BTC ($${Math.round(btc.current).toLocaleString()}) resolve the tightening-vs.-debasement tug-of-war.`
        : `Higher-for-longer real yields and energy friction ($${brent.current} Brent) discipline capital allocation and penalize leveraged narrative trades.`,
      ai_and_society_2030: isAi
        ? `The spread between Metaculus Weakly General AI (Aug 2027), Robotic General AI (Jun 2030), and ARC-AGI-3 (<1%) settles whether scaling laws or physical/reasoning walls rule 2030.`
        : `Autonomous software proliferation outpaces legacy governance while physical embodiment and power grids set real-world ceilings.`,
      early_signposts_2027: framework.signposts1y || [
        '12-month probability drift across bound Kalshi, Polymarket & Metaculus contracts',
        'Out-of-sample Brier Skill Score relative to publication-day baseline',
      ],
    },
  };
}

export async function runDeepTrial({
  framework,
  boundContracts = [],
  allMarkets = [],
  quantSummary,
  asOf,
  runtimeKeys = {},
  forceRefresh = false,
}) {
  if (!forceRefresh) {
    const cached = getCachedTrial(framework.id);
    if (cached) {
      return {
        frameworkId: framework.id,
        promptTemplate: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT,
        ...cached,
      };
    }
  }

  const userPrompt = buildDeepTrialUserPrompt({ framework, boundContracts, quantSummary, asOf });
  const geminiKey = runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY;
  const openaiKey = runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY;
  const anthropicKey = runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

  let dossier = null;
  let provider = 'Meridian Per-Book 5-Step Tribunal Engine';
  let mode = 'deterministic';

  if (geminiKey) {
    const geminiModels = [
      ...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash', 'gemini-3.5-flash-lite']),
    ];
    for (const model of geminiModels) {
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
              temperature: 0.25,
              max_tokens: 4096,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT },
                { role: 'user', content: userPrompt },
              ],
            }),
            signal: AbortSignal.timeout(35000),
          }
        );
        if (res.ok) {
          const d = await res.json();
          const raw = String(d.choices?.[0]?.message?.content || '').trim();
          const firstBrace = raw.indexOf('{');
          const lastBrace = raw.lastIndexOf('}');
          const cleaned =
            firstBrace >= 0 && lastBrace > firstBrace ? raw.slice(firstBrace, lastBrace + 1) : raw;
          const parsed = validateDeepTrial(JSON.parse(cleaned));
          if (parsed) {
            dossier = parsed;
            provider = `Gemini (${model}, deep_trial_referee)`;
            mode = 'llm';
            break;
          }
        }
      } catch {
        // try next model or fall through
      }
    }
  }

  if (!dossier && openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.25,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (res.ok) {
        const d = await res.json();
        const parsed = validateDeepTrial(JSON.parse(d.choices?.[0]?.message?.content));
        if (parsed) {
          dossier = parsed;
          provider = 'OpenAI GPT-4o-mini (deep_trial_referee)';
          mode = 'llm';
        }
      }
    } catch {
      // fall through
    }
  }

  if (!dossier && anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-latest',
          max_tokens: 2800,
          system: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: userPrompt }],
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (res.ok) {
        const d = await res.json();
        const raw = d.content?.map((c) => c.text).join('') || '';
        const match = raw.match(/\{[\s\S]*\}/);
        const parsed = match ? validateDeepTrial(JSON.parse(match[0])) : null;
        if (parsed) {
          dossier = parsed;
          provider = 'Anthropic Claude (deep_trial_referee)';
          mode = 'llm';
        }
      }
    } catch {
      // fall through
    }
  }

  if (!dossier) {
    dossier = buildDeterministicDeepTrial({ framework, boundContracts, quantSummary, allMarkets });
  }

  const timestamps = saveCachedTrial(framework.id, dossier, provider, mode);

  return {
    frameworkId: framework.id,
    cached: false,
    provider,
    mode,
    ...timestamps,
    promptTemplate: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT,
    dossier,
  };
}
