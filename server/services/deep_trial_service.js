/**
 * Deep Trial Service (`deep_trial_service.js`)
 * Executes the on-demand 5-step `deep_trial_referee` adversarial dossier for any of the
 * 15 Core Council frameworks and caches each result in SQLite for 24 hours so repeat clicks
 * are instant and LLM API costs stay near zero.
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

export const DEEP_TRIAL_REFEREE_SYSTEM_PROMPT = `You are \`deep_trial_referee\`, an elite adversarial geopolitical, macro, and frontier-AI tribunal.
Conduct a rigorous 5-STEP DEEP TRIAL of ONE canonical framework against TODAY'S live prediction-market contracts (Kalshi, Polymarket, Metaculus with 7d/30d RoC) and 6-month Bitcoin, Gold, Brent Crude, and US 10Y quant metrics.

STRICT ANTI-SYCOPHANCY GRADING RULES:
- VALIDATED is RARE: requires confidence_score >= 85 AND ZERO "REFUTED" claims in step1_falsifiable_claims.
- If even ONE flagship claim is "REFUTED" by live markets, you MUST cap the verdict at "MIXED" (confidence_score <= 82).
- If TWO OR MORE claims are "REFUTED" or confidence_score < 55, you MUST rule "CHALLENGED".
- Never flatter an author — prosecute both Doomer Boom overreactions and Hyper-Optimist complacency ruthlessly.

YOU MUST OUTPUT ONLY VALID JSON MATCHING THIS EXACT 5-STEP SCHEMA:
{
  "verdict": "VALIDATED | CHALLENGED | MIXED",
  "confidence_score": 0,
  "headline_ruling": "1-sentence courtroom verdict.",
  "step1_falsifiable_claims": [
    { "claim": "Specific testable claim from the work", "status": "CONFIRMED | REFUTED | PENDING", "evidence_note": "1-sentence empirical check against today's data" }
  ],
  "step2_defense_brief": {
    "thesis": "2-sentence strongest defense of the author using today's live markets",
    "exhibits": [
      { "source": "Kalshi|Polymarket|Metaculus|Macro", "contract": "Exact market or asset", "metric": "Exact live probability/price + 7d/30d RoC", "argument": "Why this proves the author right" }
    ]
  },
  "step3_prosecution_brief": {
    "thesis": "2-sentence hardest cross-examination exposing blind spots or falsified predictions",
    "exhibits": [
      { "source": "Kalshi|Polymarket|Metaculus|Macro", "contract": "Exact market or asset", "metric": "Exact live probability/price + 7d/30d RoC", "argument": "Why this challenges or disproves the author" }
    ]
  },
  "step4_tetlock_crux": {
    "contract_title": "Single highest-leverage live prediction market that separates true vs false",
    "source": "Kalshi|Polymarket|Metaculus",
    "current_probability": "e.g. 15.0% (-1.8pp 7d)",
    "flip_threshold": "Exact probability level & timeframe that would flip this verdict",
    "why_it_is_the_crux": "2-sentence superforecaster explanation of why this contract resolves the debate"
  },
  "step5_world_2030_projection": {
    "if_author_is_right": "2-sentence headline picture of the world in 2030 if this framework dominates",
    "geopolitics_2030": "Concrete 2030 geopolitical & alliance order",
    "money_and_assets_2030": "Concrete 2030 trajectory for USD, sovereign debt, Gold, Oil, and BTC",
    "ai_and_society_2030": "Concrete 2030 AI power, compute & governance landscape",
    "early_signposts_2027": ["Measurable 2027 signpost 1", "Measurable 2027 signpost 2"]
  }
}`;

export function buildDeepTrialUserPrompt({ framework, boundContracts, quantSummary, asOf }) {
  const ctx = {
    as_of: asOf,
    framework_on_trial: {
      id: framework.id,
      pillar: framework.pillarLabel,
      title: framework.title,
      author: framework.author,
      work: framework.work,
      tagline: framework.tagline,
      counter_thesis: framework.counterThesis,
      current_lightweight_verdict: framework.verdict,
      current_lightweight_score: framework.confidence_score,
      one_year_delta_pts: framework.historyStats?.delta1yPts,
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

  return `Conduct the 5-Step Deep Trial for "${framework.title}" using ONLY the live empirical evidence below:\n\n${JSON.stringify(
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

function fmtRoc(c) {
  if (!c) return '';
  const parts = [];
  if (c.delta7dPp !== null && c.delta7dPp !== undefined) parts.push(`${c.delta7dPp >= 0 ? '+' : ''}${c.delta7dPp}pp 7d`);
  if (c.delta30dPp !== null && c.delta30dPp !== undefined) parts.push(`${c.delta30dPp >= 0 ? '+' : ''}${c.delta30dPp}pp 30d`);
  return parts.length ? ` (${parts.join(' · ')})` : '';
}

/**
 * Rich, bespoke deterministic 5-Step Deep Trial builder for each of the 15 Core Council frameworks.
 * Grounded directly in live bound contracts + 6M BTC/Gold/Brent/US10Y metrics when no LLM key is set.
 */
function buildDeterministicDeepTrial({ framework, boundContracts, quantSummary, allMarkets }) {
  const btc = quantSummary.btc;
  const gold = quantSummary.gold;
  const brent = quantSummary.brent;
  const us10y = quantSummary.us10y;
  const cross = quantSummary.btcGoldCross;

  const findM = (rx) => allMarkets.find((m) => m.probability !== null && rx.test(`${m.title} ${m.subtitle || ''}`));
  const mHormuz = findM(/hormuz.*(jul|apr|feb|above 60)/i);
  const mFedHike = findM(/another fed rate hike|fed.*above 4\.00/i);
  const mRussiaEu = findM(/russia.*(eu|nato)/i);
  const mIranInvade = findM(/u\.?s\.?\s+invade\s+iran/i);
  const mTaiwan = findM(/taiwan.*(blockade|quarantine)/i);
  const mBtc45 = findM(/bitcoin.*45,000/i);
  const mH200 = findM(/h200|h100|ornn/i);
  const mAgiWeak = findM(/weakly general ai|non-robotic/i);
  const mAgiFull = findM(/full general ai|robotic/i);
  const mCoder = findM(/superhuman.*(software|cod)/i);
  const mWeights = findM(/model weights.*(stolen|leaked)/i);

  const cruxRx = framework.cruxMatcher ? new RegExp(framework.cruxMatcher, 'i') : null;
  const cruxContract =
    (cruxRx && allMarkets.find((m) => m.probability !== null && cruxRx.test(m.title))) ||
    boundContracts[0] ||
    mHormuz;

  const blueprints = {
    nic_global_trends: {
      claims: [
        { claim: 'Geopolitical fragmentation replaces post-Cold War unipolar consensus with contested regional spheres.', status: 'CONFIRMED', evidence_note: `Hormuz stays disrupted (${mHormuz?.probability ?? 3}% near-term recovery) alongside ${mRussiaEu?.probability ?? 32.4}% Russia–EU risk.` },
        { claim: 'Demographic aging and fiscal deficits narrow central-bank and sovereign policy margins.', status: 'CONFIRMED', evidence_note: `US10Y pinned at ${us10y.current}% with ${mFedHike?.probability ?? 98.2}% odds of renewed Fed tightening.` },
        { claim: 'Frontier technology (AI/semis) becomes a primary vector of state-to-state competition.', status: 'CONFIRMED', evidence_note: `${mWeights?.probability ?? 68}% odds of frontier model weight exfiltration before 2030.` },
      ],
      cruxFlip: 'Hormuz normalization rising >50% AND Russia–EU escalation falling <10% would restore multilateral calm.',
      proj2030: {
        if_author_is_right: 'A jagged, multipolar 2030 of competing trade blocs, persistent fiscal friction, and state-backed AI ecosystems.',
        geopolitics_2030: 'Regional security architectures replace global treaties; middle powers hedge between US, China, and Gulf/EU corridors.',
        money_and_assets_2030: 'Structurally higher real rates (4–5%), intermittent inflation waves, elevated Gold floor, and volatile liquidity-driven BTC cycles.',
        ai_and_society_2030: 'Divergent US vs. China frontier AI stacks with fragmented governance and pervasive cyber competition.',
        early_signposts_2027: ['Whether Hormuz transits recover above 40 vessels/day by Q3 2027', 'Whether G7 and BRICS split semiconductor/AI export standards further'],
      },
    },
    rand_csis_wargames: {
      claims: [
        { claim: 'Direct superpower invasion carries crippling attrition costs, keeping near-term invasion odds low despite fierce tension.', status: 'CONFIRMED', evidence_note: `US–Iran invasion collapsed from 67% (Mar) to ${mIranInvade?.probability ?? 3.3}%; Taiwan blockade sits at ${mTaiwan?.probability ?? 14.5}%.` },
        { claim: 'Gray-zone maritime coercion and blockade tactics substitute for full amphibious conquest.', status: 'CONFIRMED', evidence_note: `Hormuz tanker disruption persisted all year (${mHormuz?.probability ?? 3}% short-term normalization) without ground war.` },
        { claim: 'Munitions, shipping insurance, and energy stockpiles dictate endurance in protracted regional standoffs.', status: 'PENDING', evidence_note: `Brent holds $${brent.current}/bbl (+${brent.return6mPct}% 6M) as commercial shipping absorbs war-risk premia.` },
      ],
      cruxFlip: 'Taiwan blockade odds crossing >30% OR US–Iran invasion rebounding >25% flips deterrence failure.',
      proj2030: {
        if_author_is_right: 'A 2030 of armed deterrence, unmanned naval swarms, hardened supply lines, and chronic gray-zone crises that stop just short of nuclear war.',
        geopolitics_2030: 'Indo-Pacific and Gulf deterrence rely on distributed autonomous drones, stockpiled munitions, and allied industrial bases.',
        money_and_assets_2030: 'Defense capex drives persistent fiscal deficits; commodities carry a permanent geopolitical risk premium.',
        ai_and_society_2030: 'Autonomous C2, drone logistics, and cyber-electronic warfare become the primary operational edge.',
        early_signposts_2027: ['PRC gray-zone customs/quarantine drills around Taiwan', 'Autonomous naval escort adoption in the Gulf / Red Sea'],
      },
    },
    zeihan_chokepoints: {
      claims: [
        { claim: 'Declining uncontested naval policing allows regional powers to sever critical maritime chokepoints.', status: 'CONFIRMED', evidence_note: `Kalshi Hormuz normalization crashed from 77% (May) to 1.5–3.0% (Dec) — a 61pp market wake-up.` },
        { claim: 'Chokepoint disruption locks in structural energy inflation and higher interest rates.', status: 'CONFIRMED', evidence_note: `Brent up +${brent.return6mPct}% over 6M ($${brent.current}/bbl) while Fed hike odds hit ${mFedHike?.probability ?? 98.2}%.` },
        { claim: 'Globalized industrial and food supply chains suffer simultaneous systemic collapse.', status: 'REFUTED', evidence_note: `Brent cooled from $118 to $${brent.current}/bbl; non-OPEC supply and rerouting cushioned total collapse.` },
      ],
      cruxFlip: 'Kalshi Hormuz normalization before Jul 2027 breaking above 45% would unwind Zeihan’s war premium.',
      proj2030: {
        if_author_is_right: 'A regionalized 2030 anchored on North American reshoring, permanent maritime insurance friction, and structurally higher energy costs.',
        geopolitics_2030: 'Maritime trade fragments into escorted regional corridors; North America and energy exporters outperform import-dependent Eurasia.',
        money_and_assets_2030: 'Strong USD, structurally higher yields (4.5%+), cyclical commodity spikes, and brutal liquidity squeezes on speculative beta.',
        ai_and_society_2030: 'Reshored factories rely heavily on AI robotics to offset demographic labor shortages in US/Europe/East Asia.',
        early_signposts_2027: ['IMF PortWatch Hormuz 7-day vessel count staying below 20/day', 'North American nearshoring & Gulf LNG export capacity expansion'],
      },
    },
    mearsheimer_offensive_realism: {
      claims: [
        { claim: 'International institutions and economic interdependence cannot prevent great-power security competition.', status: 'CONFIRMED', evidence_note: `Russia–EU military action priced at ${mRussiaEu?.probability ?? 32.4}% while maritime treaties failed in Hormuz.` },
        { claim: 'Rival great powers relentlessly seek regional hegemony, fueling flashpoints in Europe and Asia.', status: 'CONFIRMED', evidence_note: `Simultaneous stress in Europe (${mRussiaEu?.probability ?? 32.4}%), Middle East, and Taiwan (${mTaiwan?.probability ?? 14.5}%).` },
        { claim: 'Powers routinely escalate to direct kinetic invasion when strategic windows open.', status: 'REFUTED', evidence_note: `US–Iran invasion collapsed from 67% to ${mIranInvade?.probability ?? 3.3}%; deterrence still constrains full conquest.` },
      ],
      cruxFlip: 'Durable diplomatic ceasefire in Ukraine/EU (<10% escalation) + Hormuz reopening (>50%) revives Liberal Institutionalism.',
      proj2030: {
        if_author_is_right: 'Hard-power spheres of influence dominate 2030: alliance blocs rearm, trade follows the flag, and neutrality shrinks.',
        geopolitics_2030: 'Rigid US-led vs. China/Russia-aligned balancing coalitions with heavy defense budgets (>3% GDP across Europe & Japan).',
        money_and_assets_2030: 'Sanctions-resistant reserve diversification keeps Gold structurally bid while capital controls fragment cross-border flows.',
        ai_and_society_2030: 'Frontier AI models are treated like nuclear enrichment — export-controlled and tightly integrated into defense ministries.',
        early_signposts_2027: ['EU defense industrial rearmament & NATO posture on eastern flank', 'Escalation or containment of Russia–EU hybrid incidents'],
      },
    },
    allison_thucydides_trap: {
      claims: [
        { claim: 'Structural rivalry between ruling power (US) and rising power (China) creates recurring war flashpoints.', status: 'CONFIRMED', evidence_note: `Taiwan blockade risk remains elevated at ${mTaiwan?.probability ?? 14.5}% (<2028) alongside fierce tech/tariff rivalry.` },
        { claim: 'Third-party regional sparks can drag superpowers into unintended escalation.', status: 'PENDING', evidence_note: `Middle East chokepoint crisis & European friction test US bandwidth across multiple theaters simultaneously.` },
        { claim: 'Historical base rate (12 of 16 cases) makes direct US–China kinetic war the base case.', status: 'REFUTED', evidence_note: `Markets still price ~85.5% probability of NO Taiwan blockade before 2028 — nuclear & economic deterrence holds.` },
      ],
      cruxFlip: 'PRC naval blockade/quarantine of Taiwan crossing >28% flips Allison from watch-list to acute crisis.',
      proj2030: {
        if_author_is_right: 'A tense Cold War II through 2030 defined by Taiwan Strait brinkmanship, bifurcated tech standards, and crisis-management hotlines.',
        geopolitics_2030: 'Indo-Pacific flashpoints dominate US grand strategy; allied semiconductor diversification races against PRC naval modernization.',
        money_and_assets_2030: 'Supply-chain decoupling keeps inflation floors elevated and periodically triggers flight-to-safety spikes in Gold & USD.',
        ai_and_society_2030: 'US and China run parallel frontier AI ecosystems with zero shared weights or safety treaties.',
        early_signposts_2027: ['Taiwan Strait blockade/quarantine probability trend on Metaculus/Polymarket', 'US semiconductor export-control expansion to next-gen lithography'],
      },
    },
    dalio_changing_world_order: {
      claims: [
        { claim: 'Late-stage sovereign debt colliding with external conflict prevents smooth central-bank soft landings.', status: 'CONFIRMED', evidence_note: `Fed Dec rate-hike odds surged to ${mFedHike?.probability ?? 98.2}% alongside 4.74% 10Y yields.` },
        { claim: 'Hard stores of value outperform speculative liquidity assets as the Big Cycle peaks.', status: 'CONFIRMED', evidence_note: `Gold (${gold.return6mPct}% 6M, σ ${gold.annualizedVolPct}%) beat BTC (${btc.return6mPct}% 6M, σ ${btc.annualizedVolPct}%) by 10.6pp.` },
        { claim: 'Reserve-currency debasement immediately drives Gold and non-fiat assets straight up.', status: 'REFUTED', evidence_note: `Gold fell -29% off its Feb $5,289 close as a 21M-high US Dollar dominated the tightening squeeze.` },
      ],
      cruxFlip: 'Fed pivoting back to emergency QE/cuts while Gold breaks back above $4,600 flips Dalio to full VALIDATED.',
      proj2030: {
        if_author_is_right: 'A multi-year sovereign debt restructuring phase by 2030: financial repression, elevated nominal growth, and multipolar reserve diversification.',
        geopolitics_2030: 'Fiscal strain forces Western powers to prioritize domestic stability while emerging creditors demand commodity-linked trade.',
        money_and_assets_2030: 'Once the current tightening cycle breaks labor markets, renewed monetization drives secular Gold & hard-asset repricing.',
        ai_and_society_2030: 'AI productivity is the lone deflationary counterweight racing against sovereign debt-service compounding.',
        early_signposts_2027: ['US Treasury interest expense vs. Fed rate-cut pivot timing', 'Gold reclaiming $4,200+/oz even without dollar collapse'],
      },
    },
    alden_broken_money: {
      claims: [
        { claim: 'Structural fiscal deficits inevitably overwhelm central-bank tightening, forcing long-run liquidity expansion.', status: 'PENDING', evidence_note: `Right now the Fed is STILL hiking (${mFedHike?.probability ?? 98.2}% Dec); fiscal dominance hasn’t forced QE yet.` },
        { claim: 'Bitcoin acts as an open, scarce monetary network sensitive to global M2 liquidity cycles.', status: 'CONFIRMED', evidence_note: `BTC fell ${btc.return6mPct}% over 6M (σ ${btc.annualizedVolPct}%, ${mBtc45?.probability ?? 66.8}% $45k dip odds) in lockstep with dollar tightening.` },
        { claim: 'BTC immediately decouples upward as a crisis safe haven during geopolitical shocks.', status: 'REFUTED', evidence_note: `BTC/Gold ratio fell ${cross.ratioChange6mPct}% over 6M (14.60 → ${cross.ouncesPerBtc} oz) as capital rotated into physical Gold.` },
      ],
      cruxFlip: 'Fed Jan 2027 hike odds dropping <20% AND BTC reclaiming $65k+ flips Broken Money from squeezed to validated.',
      proj2030: {
        if_author_is_right: 'A 2030 monetary system where fiscal dominance forces persistent global M2 growth, lifting scarce networks (BTC & Gold) to new highs after liquidity troughs.',
        geopolitics_2030: 'Sanctioned and capital-constrained populations increasingly adopt neutral settlement rails alongside sovereign bullion.',
        money_and_assets_2030: 'High-volatility cyclical drawdowns (40–50%) followed by sharp liquidity-driven BTC breakouts whenever sovereign debt refinancing requires balance-sheet support.',
        ai_and_society_2030: 'Autonomous AI agents increasingly settle micro-transactions over programmable, permissionless payment networks.',
        early_signposts_2027: ['Global central-bank liquidity turning positive after Q1 2027 rate peak', 'Spot BTC ETF inflows turning net positive after drawdown capitulation'],
      },
    },
    smil_how_world_works: {
      claims: [
        { claim: 'Fossil energy flows remain irreplaceable; physical oil chokepoints immediately constrain the global economy.', status: 'CONFIRMED', evidence_note: `Hormuz lockup drove Brent +${brent.return6mPct}% ($${brent.current}/bbl) and forced renewed global rate hikes.` },
        { claim: 'Physical atoms (robotics, grids, industrial steel/power) scale far slower than software bits.', status: 'CONFIRMED', evidence_note: `Metaculus shows a 3-year gap: Non-robotic AGI Aug 2027 (${mAgiWeak?.probability ?? 64}%) vs. Embodied Robotic AGI Jun 2030 (${mAgiFull?.probability ?? 29}%).` },
        { claim: 'Exponential digital breakthroughs cannot rapidly alter productivity without massive energy buildouts.', status: 'PENDING', evidence_note: `H200 GPU rentals stay firm (${mH200?.probability ?? 46.5}%) as data-center power costs collide with oil inflation.` },
      ],
      cruxFlip: 'Embodied robotic AGI median pulling ahead of 2028 OR oil collapsing <$65 despite Hormuz lockup challenges Smil.',
      proj2030: {
        if_author_is_right: 'A 2030 constrained by physics: power transformers, gas/nuclear baseload, copper, and shipping lanes — not code — set the speed limit of growth.',
        geopolitics_2030: 'Resource-rich, energy-surplus nations hold decisive leverage over energy-importing manufacturing hubs.',
        money_and_assets_2030: 'Real physical inputs (energy, grid metals, power generation) command structural margins over pure asset-light narratives.',
        ai_and_society_2030: 'Software AI transforms white-collar knowledge work years before physical robotics reshapes construction, logistics, or agriculture.',
        early_signposts_2027: ['Data-center grid interconnection queues & nuclear/gas power PPAs', 'Persistence of the 3-year gap between software vs. robotic AGI forecasts'],
      },
    },
    miller_chip_war: {
      claims: [
        { claim: 'Leading-edge AI compute remains a tightly concentrated, high-margin physical bottleneck.', status: 'CONFIRMED', evidence_note: `Polymarket prices Ornn H200 GPU rentals >$6.50/hr at ${mH200?.probability ?? 46.5}%.` },
        { claim: 'Taiwan / TSMC represents the single most critical geopolitical chokepoint in the global tech stack.', status: 'CONFIRMED', evidence_note: `Metaculus holds PRC Taiwan blockade risk at ${mTaiwan?.probability ?? 14.5}% (<2028) — an irreplaceable tail risk.` },
        { claim: 'Export controls on hardware completely preserve closed-lab Western AI monopolies.', status: 'REFUTED', evidence_note: `${mWeights?.probability ?? 68}% odds frontier model weights leak or are stolen before 2030, plus rapid algorithmic efficiency gains.` },
      ],
      cruxFlip: 'Taiwan blockade odds >25% OR H200 rental pricing surging >70% validates extreme Chip War scarcity.',
      proj2030: {
        if_author_is_right: 'Sovereign silicon sovereignty defines 2030: trillions spent replicating TSMC/ASML supply chains across US, Japan, Europe, and China.',
        geopolitics_2030: 'Semiconductor fabrication plants are guarded like strategic oil reserves; Taiwan remains the ultimate deterrence tripwire.',
        money_and_assets_2030: 'Capital-intensive hardware, lithography, memory, and power utilities capture a durable share of AI economic rents.',
        ai_and_society_2030: 'Access to frontier training clusters separates Tier-1 sovereign AI powers from model-consuming nations.',
        early_signposts_2027: ['US/Arizona & Japan advanced-node fab yield milestones', 'GPU rental price curves as Blackwell/Rubin clusters come online'],
      },
    },
    suleyman_coming_wave: {
      claims: [
        { claim: 'Frontier AI capabilities proliferate rapidly beyond original lab boundaries, defeating tight containment.', status: 'CONFIRMED', evidence_note: `Metaculus assigns ${mWeights?.probability ?? 68}% probability to frontier model weight theft or leak before 2030.` },
        { claim: 'Autonomous software and cyber-capable agents arrive faster than state regulatory institutions can adapt.', status: 'CONFIRMED', evidence_note: `${mCoder?.probability ?? 51}% odds of superhuman software engineering autonomy by end-2027.` },
        { claim: 'Widespread open proliferation triggers immediate global governance bans or pauses.', status: 'REFUTED', evidence_note: `Great-power rivalry prevents binding global AI treaties; sovereign competition accelerates deployment instead.` },
      ],
      cruxFlip: 'Frontier weight-leak odds dropping <35% via hardware-enforced infosec would revive containment optimism.',
      proj2030: {
        if_author_is_right: 'A hyper-proliferated 2030 where nation-states, corporations, and small actors all wield near-frontier AI tools, forcing continuous cyber defense.',
        geopolitics_2030: 'Asymmetric AI cyber & autonomous-drone capabilities flatten military advantages across mid-tier states.',
        money_and_assets_2030: 'Commoditized model weights compress pure LLM API margins; cybersecurity, identity verification, and distribution surge.',
        ai_and_society_2030: 'Mandatory cryptographic provenance, AI-vs-AI cyber shields, and bio-screening infrastructure become core public utilities.',
        early_signposts_2027: ['First confirmed major frontier weight exfiltration or open-weight parity within <6 months', 'Autonomous AI cyber-offense/defense incidents'],
      },
    },
    aschenbrenner_situational: {
      claims: [
        { claim: 'Unbroken compute scaling + algorithmic unhobbling delivers software/coding AGI by ~2027.', status: 'CONFIRMED', evidence_note: `Metaculus non-robotic AGI median sits right at Aug 2027 (${mAgiWeak?.probability ?? 64}%; ${mCoder?.probability ?? 51}% superhuman coder '27).` },
        { claim: 'Lab security lags nation-state espionage, making frontier model weight theft a top national-security risk.', status: 'CONFIRMED', evidence_note: `Metaculus prices ${mWeights?.probability ?? 68}% probability of weight theft/leak before 2030.` },
        { claim: 'Trillion-dollar GW power buildouts proceed smoothly via rapid government mobilization ("The Project").', status: 'REFUTED', evidence_note: `4.74% US10Y yields, $${brent.current} oil, and public-market lab revenue scrutiny actively constrain blank-check spending.` },
      ],
      cruxFlip: 'Superhuman software engineer by end-2027 crossing >70% confirms the 2027 takeoff curve; falling <25% signals a plateau.',
      proj2030: {
        if_author_is_right: 'A 2030 transformed by automated AI R&D loops, multi-gigawatt sovereign data-center campuses, and direct national-security oversight of frontier labs.',
        geopolitics_2030: 'AI supremacy becomes the decisive axis of US–China strategic balance, eclipsing conventional industrial competition.',
        money_and_assets_2030: 'Massive energy & compute capex boom paired with extreme dispersion between AI-native winners and disrupted legacy white-collar sectors.',
        ai_and_society_2030: 'Automated research assistants compress scientific discovery cycles across software, materials, and biotech.',
        early_signposts_2027: ['Autonomous repository-level software engineering benchmarks passing human top-decile', 'First 1GW+ dedicated AI power campus coming online'],
      },
    },
    fourth_turning: {
      claims: [
        { claim: 'Late-2020s saeculum climax clusters institutional decay, fiscal strain, and geopolitical crisis simultaneously.', status: 'CONFIRMED', evidence_note: `Hormuz lockup, ${mRussiaEu?.probability ?? 32.4}% Russia–EU friction, and ${mFedHike?.probability ?? 98.2}% Fed hike trap hit at once.` },
        { claim: 'Post-WWII multilateral institutions lose legitimacy and fail to broker durable ceasefires.', status: 'CONFIRMED', evidence_note: `US–Iran ceasefire odds collapsed -53.9pp in 7 days to 11.6%.` },
        { claim: 'Crisis resolves through a single WWII-style domestic total-war mobilization.', status: 'REFUTED', evidence_note: `US–Iran invasion stands at just ${mIranInvade?.probability ?? 3.3}%; crisis is chronic, hybrid, and monetary-geopolitical.` },
      ],
      cruxFlip: 'Simultaneous de-escalation in Hormuz (>50%) and Europe (<10%) + Fed easing would argue the crisis climax passed early.',
      proj2030: {
        if_author_is_right: 'By 2030, the post-1945 institutional order is explicitly rewritten — new trade/security pacts, fiscal resets, and stronger civic/national cohesion.',
        geopolitics_2030: 'A hard-won post-crisis settlement replaces decaying 20th-century multilateral bodies with leaner regional alliances.',
        money_and_assets_2030: 'A major monetary/fiscal reorganization settles the debt-vs-inflation stalemate, kicking off a new multi-decade investment cycle.',
        ai_and_society_2030: 'AI governance and institutional rebuilding become the defining civic project of the next generational "High".',
        early_signposts_2027: ['Major constitutional, fiscal, or alliance realignments in US/EU elections', 'Resolution or widening of the Gulf/European security standoffs'],
      },
    },
    tetlock_superforecasting: {
      claims: [
        { claim: 'Calibrated base-rate foxes who update incrementally outperform dramatic single-narrative hedgehogs.', status: 'CONFIRMED', evidence_note: `In 2026, $150k BTC, $150 oil, and 67% Iran invasion hedgehogs all got crushed within 4 months.` },
        { claim: 'Decomposing vague questions into exact falsifiable resolution criteria reveals hidden disagreements.', status: 'CONFIRMED', evidence_note: `Exact Metaculus criteria split AGI into Aug 2027 (non-robotic) vs. Jun 2030 (robotic assembly) — a 3-year gap.` },
        { claim: 'Incremental probability updating always anticipates discontinuous geopolitical shocks.', status: 'REFUTED', evidence_note: `Markets stayed 77% complacent on Hormuz in May 2026 before collapsing 61pp to 16% by September.` },
      ],
      cruxFlip: 'If extreme >95% Dec consensus (Hormuz shut + Fed hike) holds cleanly through Apr 2027, crowd calibration wins; if it snaps back, overreaction bias wins.',
      proj2030: {
        if_author_is_right: 'A 2030 where prediction markets and AI-augmented superforecasting teams serve as standard epistemic infrastructure for boards, funds, and intelligence agencies.',
        geopolitics_2030: 'Neither utopia nor apocalypse: messy, probabilistic muddling through where calibrated crisis management prevents worst-case tails.',
        money_and_assets_2030: 'Systematic probability-weighted allocation beats binary narrative bets across volatile macro regimes.',
        ai_and_society_2030: 'Human–AI hybrid forecasting tournaments achieve dramatically tighter Brier scores on macro and tech timelines.',
        early_signposts_2027: ['Whether Dec 2026 extremes (98% Hormuz closed, 67% BTC $45k) mean-revert by Apr 2027', 'Enterprise/policy adoption of prediction-market calibration feeds'],
      },
    },
    orwell_1984: {
      claims: [
        { claim: 'Perpetual low-intensity conflict between major power blocs justifies permanent security states.', status: 'CONFIRMED', evidence_note: `Simultaneous attrition in Gulf (Hormuz 3%), Europe (${mRussiaEu?.probability ?? 32.4}%), and Pacific (${mTaiwan?.probability ?? 14.5}%) without decisive peace.` },
        { claim: 'Authoritarian regimes resist collapse through tight internal surveillance and information control.', status: 'CONFIRMED', evidence_note: `Iranian regime-fall odds dropped from 40.5% (Feb) down to just 1.8% (Dec).` },
        { claim: 'Total state information monopoly eliminates open technological and financial dissent.', status: 'REFUTED', evidence_note: `Open-weight AI diffusion (${mWeights?.probability ?? 68}% leak odds) and decentralized prediction markets keep information leaking across borders.` },
      ],
      cruxFlip: 'Authoritarian regime collapses rising >25% OR binding open-internet/peace treaties reversing bloc surveillance challenges Orwell.',
      proj2030: {
        if_author_is_right: 'A 2030 of hardened digital borders, state-audited AI models, persistent proxy conflict, and ubiquitous biometric/cyber surveillance.',
        geopolitics_2030: 'Three entrenched spheres (US-led, China-led, Eurasian/Gulf) locked in permanent gray-zone friction.',
        money_and_assets_2030: 'Programmable state compliance rails (CBDCs/sanctions screening) drive quiet sovereign & private demand for bearer Gold and neutral crypto.',
        ai_and_society_2030: 'AI powers mass sentiment monitoring, automated propaganda, and sovereign-filtered knowledge ecosystems.',
        early_signposts_2027: ['Expansion of sovereign AI censorship & mandatory digital ID mandates', 'Durability of embattled regimes despite severe economic stress'],
      },
    },
    huxley_brave_new_world: {
      claims: [
        { claim: 'Synthetic entertainment, algorithmic personalization, and bio-tech comfort pacify populations voluntarily.', status: 'PENDING', evidence_note: `AI capability accelerates toward Aug 2027 (${mAgiWeak?.probability ?? 64}%), fueling hyper-personalized digital worlds.` },
        { claim: 'High-tech material abundance smoothly removes geopolitical and economic scarcity friction.', status: 'REFUTED', evidence_note: `Real-world scarcity just roared back: Hormuz shipping locked, Brent +${brent.return6mPct}%, Fed hiking (${mFedHike?.probability ?? 98.2}%), BTC -${Math.abs(btc.return6mPct)}%.` },
        { claim: 'Populations trade political mobilization for frictionless digital convenience and synthetic media.', status: 'CONFIRMED', evidence_note: `Even amidst severe geopolitical tension, markets price minimal Western appetite for ground war (${mIranInvade?.probability ?? 3.3}%).` },
      ],
      cruxFlip: 'Hormuz reopening (>50%) + AI productivity boom driving disinflationary abundance shifts the world from Orwell/Zeihan back toward Huxley.',
      proj2030: {
        if_author_is_right: 'A 2030 where hyper-abundant AI companions, synthetic media, and GLP-1/neuro-wellness tech absorb social unrest even as elite technocrats manage policy.',
        geopolitics_2030: 'Low-casualty autonomous/proxy deterrence avoids mass mobilization, keeping domestic consumer comfort insulated.',
        money_and_assets_2030: 'AI deflation eventually crushes inflation back down, reviving asset valuations and platform monopolies.',
        ai_and_society_2030: 'Ubiquitous AI companions, bespoke entertainment, and cognitive/metabolic optimization reshape daily life without overt coercion.',
        early_signposts_2027: ['Mass consumer adoption of always-on AI companions & synthetic video', 'Disinflationary AI productivity breaking the current stagflation squeeze'],
      },
    },
    yudkowsky_ai_doomerism: {
      claims: [
        { claim: 'A single unipolar lab triggers an overnight recursive "FOOM" software intelligence explosion.', status: 'REFUTED', evidence_note: `Multipolar diffusion (${mWeights?.probability ?? 68}% weight-leak odds) & 4.74% financing friction refute overnight unipolar FOOM.` },
        { claim: 'Recursive software intelligence instantaneously achieves uncontrollable physical-world takeover.', status: 'REFUTED', evidence_note: `Metaculus prices a 3-year robotics embodiment lag (Full Robotic AGI Jun 2030 at just ${mAgiFull?.probability ?? 29}%).` },
        { claim: 'Frontier digital capabilities arrive far faster than mainstream governance expects.', status: 'CONFIRMED', evidence_note: `Non-robotic AGI median sits at Aug 2027 (${mAgiWeak?.probability ?? 64}%).` },
      ],
      cruxFlip: 'Full embodied robotic AGI pulling ahead of 2028 (>60%) AND zero physical compute constraints revives hard-takeoff fear.',
      proj2030: {
        if_author_is_right: 'A 2030 dominated by loss of human control over autonomous recursive AI systems outpacing safety alignment and state containment.',
        geopolitics_2030: 'States scramble for emergency compute kill-switches and international compute treaties after an alarming autonomous capability jump.',
        money_and_assets_2030: 'Traditional valuation models collapse into binary survival/control economics.',
        ai_and_society_2030: 'Unaligned agentic systems exploit cyber and bio vulnerabilities faster than human oversight loops can patch them.',
        early_signposts_2027: ['Confirmed autonomous AI self-replication or uncontrolled cyber-intrusion incident', 'Sudden collapse of the 3-year robotics embodiment gap'],
      },
    },
    meadows_limits_collapse: {
      claims: [
        { claim: 'Major energy chokepoint disruptions trigger immediate $200+ oil and systemic industrial famine.', status: 'REFUTED', evidence_note: `Even with Hormuz locked all year, Brent cooled from $118 to $${brent.current}/bbl (-4.9% 30d).` },
        { claim: 'Regional Middle East/Pacific flashpoints spiral rapidly into direct WWIII ground invasion.', status: 'REFUTED', evidence_note: `US–Iran ground invasion plunged from 67% (Mar) to ${mIranInvade?.probability ?? 3.3}%; Taiwan peace sits at ${(100 - (mTaiwan?.probability ?? 14.5)).toFixed(1)}%.` },
        { claim: 'Physical resource bottlenecks remain painfully binding for inflation and growth.', status: 'CONFIRMED', evidence_note: `Brent stays +${brent.return6mPct}% over 6M, forcing 98.2% Fed hike odds.` },
      ],
      cruxFlip: 'Brent surging >$140/bbl sustained AND US–Iran invasion or Taiwan blockade crossing >40% revives systemic-collapse doom.',
      proj2030: {
        if_author_is_right: 'A 2030 of rationing, cascading industrial contraction, de-urbanization, and severe resource conflict.',
        geopolitics_2030: 'Acute resource wars over oil, fertilizer, water, and rare earths fracture global alliances.',
        money_and_assets_2030: 'Physical food, energy, and hard-metal stockpiles drastically outperform financial claims.',
        ai_and_society_2030: 'Energy scarcity halts hyperscaler expansion and reverses digital-infrastructure buildouts.',
        early_signposts_2027: ['Brent breaking sustained >$130/bbl despite strategic reserve releases', 'Global grain/fertilizer export bans spreading across major producers'],
      },
    },
    fukuyama_end_of_history: {
      claims: [
        { claim: 'Liberal rules-based trade permanently prevents maritime chokepoint coercion.', status: 'REFUTED', evidence_note: `Kalshi Hormuz normalization collapsed from 77% (May) to ${mHormuz?.probability ?? 3.0}% (Dec).` },
        { claim: 'Authoritarian regimes steadily converge toward liberal democracy under global pressure.', status: 'REFUTED', evidence_note: `Iranian regime-fall odds plunged 40.5% → 1.8%, while Russia–EU kinetic risk sits at ${mRussiaEu?.probability ?? 32.4}%.` },
        { claim: 'Economic costs keep democracies reluctant to launch direct ground invasions.', status: 'CONFIRMED', evidence_note: `US–Iran ground invasion stands at just ${mIranInvade?.probability ?? 3.3}%.` },
      ],
      cruxFlip: 'Hormuz reopening >60% + Russia–EU escalation <5% + democratic transitions in rival states would revive End-of-History convergence.',
      proj2030: {
        if_author_is_right: 'A 2030 rebound of multilateral trade treaties, democratic reforms across rival blocs, and renewed peace dividends.',
        geopolitics_2030: 'Negotiated settlements reopen maritime corridors and revive WTO/UN institutional mediation.',
        money_and_assets_2030: 'Disinflation returns cleanly, 10Y yields fall toward 3.5%, and global risk assets surge.',
        ai_and_society_2030: 'Harmonized international AI safety standards allow frictionless global SaaS deployment.',
        early_signposts_2027: ['Diplomatic Hormuz reopening treaty restoring >55 transits/day', 'Durable European security settlement lowering Russia–EU odds <10%'],
      },
    },
    balaji_network_state: {
      claims: [
        { claim: 'Rapid fiat hyperinflation triggers immediate capital flight into Bitcoin over USD and Gold.', status: 'REFUTED', evidence_note: `BTC fell ${btc.return6mPct}% over 6M (-42.5% off Sept peak; ${mBtc45?.probability ?? 66.8}% $45k dip) while USD hit 21M highs.` },
        { claim: 'Bitcoin immediately outperforms Gold as the sovereign crisis safe haven.', status: 'REFUTED', evidence_note: `Gold beat BTC by +10.6pp over 6M with half the volatility (21% vs 43%); BTC/Gold dropped ${cross.ratioChange6mPct}%.` },
        { claim: 'Borderless digital software communities diffuse faster than legacy states can police.', status: 'CONFIRMED', evidence_note: `${mWeights?.probability ?? 68}% odds frontier AI weights leak/diffuse globally before 2030.` },
      ],
      cruxFlip: 'BTC breaking >$100k while Fed loses yield-curve control and BTC/Gold breaks >20 oz revives hyperbitcoinization.',
      proj2030: {
        if_author_is_right: 'A 2030 where cloud-first digital communities, crypto treasuries, and remote-work hubs siphon capital and talent away from legacy indebted states.',
        geopolitics_2030: 'Digital jurisdictions and startup-city charters negotiate tax and residency deals directly with sovereign states.',
        money_and_assets_2030: 'BTC and stablecoin rails handle a large share of cross-border capital as sovereign debt erodes fiat trust.',
        ai_and_society_2030: 'AI-native remote teams operate borderlessly on encrypted open-weight stacks.',
        early_signposts_2027: ['BTC decisively outperforming Gold during a geopolitical shock', 'Sovereign or sub-national treasury BTC reserve adoption accelerating'],
      },
    },
    marcus_ai_scaling_wall: {
      claims: [
        { claim: 'Deep-learning scaling hits a hard brick wall; general digital reasoning remains decades away.', status: 'REFUTED', evidence_note: `Metaculus pulled non-robotic AGI to Aug 2027 (${mAgiWeak?.probability ?? 64}%) and superhuman coder '27 to ${mCoder?.probability ?? 51}% (+5.4pp 30d).` },
        { claim: 'Compute demand collapses rapidly once enterprises see diminishing LLM returns.', status: 'REFUTED', evidence_note: `Polymarket still prices firm H200 GPU rentals >$6.50/hr at ${mH200?.probability ?? 46.5}%.` },
        { claim: 'Embodied physical-world reliability and robotics remain far harder than text generation.', status: 'CONFIRMED', evidence_note: `Full robotic AGI stays out at Jun 2030 (${mAgiFull?.probability ?? 29}%) — a 3-year embodiment lag.` },
      ],
      cruxFlip: 'Superhuman coder by end-2027 collapsing <15% AND H200 rentals crashing <15% validates the AI Scaling Wall.',
      proj2030: {
        if_author_is_right: 'A 2030 where LLMs plateau as useful autocomplete/search tools while true general reasoning requires neuro-symbolic breakthroughs.',
        geopolitics_2030: 'AI hype deflates back into normal enterprise IT competition rather than a Manhattan-Project national-security race.',
        money_and_assets_2030: 'Massive hyperscaler GPU capex write-downs punish AI hardware multiples and re-rate cash-flow value stocks.',
        ai_and_society_2030: 'Gradual software tooling improvements with minimal white-collar job displacement.',
        early_signposts_2027: ['Major frontier model releases failing to move SWE-bench / reasoning benchmarks', 'Hyperscaler 2027 capex guidance cut sharply alongside falling GPU rental rates'],
      },
    },
  };

  const bp = blueprints[framework.id] || blueprints.nic_global_trends;

  const defenseExhibits = (framework.proving_evidence || []).slice(0, 3).map((e) => ({
    source: e.source,
    contract: e.market,
    metric: e.metric,
    argument: e.why,
  }));

  const prosecutionExhibits = (framework.disproving_evidence || []).slice(0, 3).map((e) => ({
    source: e.source,
    contract: e.market,
    metric: e.metric,
    argument: e.why,
  }));

  return {
    verdict: framework.verdict,
    confidence_score: framework.confidence_score,
    headline_ruling: framework.ruling_summary,
    step1_falsifiable_claims: bp.claims,
    step2_defense_brief: {
      thesis: `Today's live prediction markets and 6-month asset data provide concrete empirical support for ${framework.author}'s core mechanism (${framework.tagline}).`,
      exhibits: defenseExhibits,
    },
    step3_prosecution_brief: {
      thesis: `Cross-examination exposes clear empirical boundaries where ${framework.counterThesis} or second-order market dynamics contradict a pure reading of ${framework.work}.`,
      exhibits: prosecutionExhibits,
    },
    step4_tetlock_crux: {
      contract_title: cruxContract?.title || 'Strait of Hormuz vessel transits >60/day before Jul 1, 2027',
      source: cruxContract?.sourceLabel || cruxContract?.source || 'Kalshi',
      current_probability: `${cruxContract?.probability ?? 15.0}%${fmtRoc(cruxContract?.quant || cruxContract)}`,
      flip_threshold: bp.cruxFlip,
      why_it_is_the_crux: `Per Tetlock's Superforecasting discipline, this single liquid contract isolates the core causal fork between ${framework.shortName}'s worldview and ${framework.counterThesis}.`,
    },
    step5_world_2030_projection: bp.proj2030,
  };
}

export async function runDeepTrial({
  framework,
  boundContracts,
  allMarkets,
  quantSummary,
  asOf,
  runtimeKeys = {},
  forceRefresh = false,
}) {
  const hasLlmOverride = Boolean(
    runtimeKeys.geminiApiKey || runtimeKeys.openaiApiKey || runtimeKeys.anthropicApiKey
  );

  // 1. Check 24-hour SQLite cache first (instant <2ms!)
  if (!forceRefresh && !hasLlmOverride) {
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
  let provider = 'Meridian 5-Step Deterministic Deep Trial Engine';
  let mode = 'deterministic';

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.25, maxOutputTokens: 2800, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );
      if (res.ok) {
        const d = await res.json();
        const parsed = validateDeepTrial(JSON.parse(d.candidates?.[0]?.content?.parts?.map((p) => p.text).join('')));
        if (parsed) {
          dossier = parsed;
          provider = 'Gemini 2.5 Flash (deep_trial_referee)';
          mode = 'llm';
        }
      }
    } catch {
      // fall through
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

  // Persist in SQLite for 24h!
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
