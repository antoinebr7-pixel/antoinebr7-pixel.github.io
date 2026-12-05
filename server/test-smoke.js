import assert from 'node:assert/strict';
import { fetchKalshiMarkets } from './connectors/kalshi.js';
import { fetchPolymarketMarkets } from './connectors/polymarket.js';
import { fetchMetaculusMarkets } from './connectors/metaculus.js';
import { fetchMacroAssets } from './connectors/macro.js';
import { runSynthesisPipeline } from './pipeline/index.js';
import { isExcludedMarket } from './filters.js';

// 1. Unit tests for strict zero-sports filter
const sportsSamples = [
  { title: 'Will the Kansas City Chiefs win the Super Bowl?', category: 'Sports' },
  { title: 'NBA Finals: Celtics vs Lakers Game 7 winner', category: 'Basketball' },
  { title: 'Will Arsenal finish top 4 in the Premier League?', category: 'Soccer' },
  { title: 'UFC 325 Heavyweight Championship knockout in Round 1', category: '' },
  { title: 'Taylor Swift Billboard Hot 100 #1 next week?', category: 'Entertainment' },
];
for (const sample of sportsSamples) {
  assert.equal(isExcludedMarket(sample), true, `Expected excluded: ${sample.title}`);
}

const allowedSamples = [
  { title: 'Will Strait of Hormuz traffic return to normal by April 2027?', category: 'Politics' },
  { title: 'Will Bitcoin trade above $80,000 in Q2 2027?', category: 'Crypto' },
  { title: 'Will an AI system pass SWE-bench 95% before 2028?', category: 'Science and Technology' },
];
for (const sample of allowedSamples) {
  assert.equal(isExcludedMarket(sample), false, `Expected allowed: ${sample.title}`);
}
console.log('✓ Strict sports/entertainment filter checks passed');

// 2. Live 4-step agent pipeline integration check
const [kalshi, poly, meta, macro] = await Promise.all([
  fetchKalshiMarkets(),
  fetchPolymarketMarkets(),
  fetchMetaculusMarkets(),
  fetchMacroAssets(),
]);

const pipeline = await runSynthesisPipeline({
  rawMarkets: [...kalshi.markets, ...poly.markets, ...meta.markets],
  macro,
});

// Verify zero sports slipped into final list
for (const m of pipeline.markets) {
  assert.equal(
    isExcludedMarket({ title: m.title, description: m.description || '', category: m.category || '' }),
    false,
    `Sports/entertainment leaked into output: ${m.title}`
  );
  assert.ok(m.quant, `Missing quant 7d/30d RoC object on market ${m.id}`);
}

// Verify Step 1 quant metrics for BTC & Gold
const { btc, gold, rocCoverage } = pipeline.quantSummary;
assert.equal(typeof btc.return6mPct, 'number', 'BTC 6M return missing');
assert.equal(typeof btc.annualizedVolPct, 'number', 'BTC annualized volatility missing');
assert.equal(typeof gold.return6mPct, 'number', 'Gold 6M return missing');
assert.equal(typeof gold.annualizedVolPct, 'number', 'Gold annualized volatility missing');
assert.ok(rocCoverage.with7dRoc > 10, 'Expected live 7d RoC coverage across contracts');
assert.ok(rocCoverage.with30dRoc > 10, 'Expected live 30d RoC coverage across contracts');

import { runDeepTrial } from './services/deep_trial_service.js';

// Verify Step 3 Theory Referee 20-framework Core Council + Extremes, strict anti-sycophancy grading & 52W history
const expectedIds = [
  'nic_global_trends',
  'rand_csis_wargames',
  'zeihan_chokepoints',
  'mearsheimer_offensive_realism',
  'allison_thucydides_trap',
  'dalio_changing_world_order',
  'alden_broken_money',
  'smil_how_world_works',
  'miller_chip_war',
  'suleyman_coming_wave',
  'aschenbrenner_situational',
  'fourth_turning',
  'tetlock_superforecasting',
  'orwell_1984',
  'huxley_brave_new_world',
  'yudkowsky_ai_doomerism',
  'meadows_limits_collapse',
  'fukuyama_end_of_history',
  'balaji_network_state',
  'marcus_ai_scaling_wall',
];
const validVerdicts = new Set(['VALIDATED', 'CHALLENGED', 'MIXED']);
assert.equal(pipeline.theoryReferee.frameworks.length, 20, 'Expected exactly 20 frameworks (15 Council + 5 Extremes)');
assert.equal(pipeline.theoryReferee.pillars.length, 7, 'Expected All + 6 pillars');
assert.equal(pipeline.theoryReferee.historyLedger.months.length, 13, 'Expected 13 monthly points (52W)');
for (let i = 0; i < expectedIds.length; i++) {
  const fw = pipeline.theoryReferee.frameworks[i];
  assert.equal(fw.id, expectedIds[i], `Unexpected framework order at ${i}`);
  assert.ok(validVerdicts.has(fw.verdict), `Invalid verdict ${fw.verdict}`);
  assert.ok(fw.confidence_score >= 0 && fw.confidence_score <= 100, 'Confidence score out of range');
  assert.equal(fw.history12m.length, 13, `Expected 13-month history on ${fw.id}`);
  assert.ok(fw.sourceBookUrl, `Missing sourceBookUrl placeholder on ${fw.id}`);
  // Strict anti-sycophancy invariant: VALIDATED requires >=85 AND 0 refuted flagship claims!
  if (fw.verdict === 'VALIDATED') {
    assert.ok(fw.confidence_score >= 85, `Strict VALIDATED must be >=85 on ${fw.id}`);
    assert.equal(fw.refutedFlagshipClaims, 0, `Strict VALIDATED cannot have refuted claims on ${fw.id}`);
  }
}

const challenged = pipeline.theoryReferee.frameworks.filter((f) => f.verdict === 'CHALLENGED');
const mixed = pipeline.theoryReferee.frameworks.filter((f) => f.verdict === 'MIXED');
const validated = pipeline.theoryReferee.frameworks.filter((f) => f.verdict === 'VALIDATED');
assert.ok(challenged.length >= 6, `Expected >=6 CHALLENGED frameworks (Doomers + Optimists), got ${challenged.length}`);
assert.ok(validated.length <= 6, `Expected strict VALIDATED scarcity (<=6), got ${validated.length}`);

// Verify 5-Step Deep Trial + SQLite 24-hour cache roundtrip on a Pillar 6 Doomer framework
const targetFw = pipeline.theoryReferee.frameworks.find((f) => f.id === 'yudkowsky_ai_doomerism');
const bound = pipeline.evidenceMap.find((e) => e.id === 'yudkowsky_ai_doomerism')?.contracts || [];
const trialFresh = await runDeepTrial({
  framework: targetFw,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
});
assert.equal(trialFresh.cached, false, 'Expected fresh Deep Trial on forceRefresh');
assert.equal(trialFresh.dossier.verdict, 'CHALLENGED', 'Expected CHALLENGED verdict for AI FOOM Doomers');
const trialCached = await runDeepTrial({
  framework: targetFw,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: false,
});
assert.equal(trialCached.cached, true, 'Expected instant SQLite cache hit on repeat Deep Trial');

console.log('✓ 20-framework strict anti-sycophancy Council + Pillar 6 Extremes & SQLite Deep Trial checks passed');
console.log(
  JSON.stringify(
    {
      distribution: { validated: validated.length, mixed: mixed.length, challenged: challenged.length },
      validatedIds: validated.map((f) => `${f.shortName} (${f.confidence_score})`),
      mixedCappedIds: mixed.map((f) => `${f.shortName} (${f.confidence_score})`),
      challengedIds: challenged.map((f) => `${f.shortName} (${f.confidence_score})`),
    },
    null,
    2
  )
);
