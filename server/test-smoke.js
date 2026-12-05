import assert from 'node:assert/strict';
import { fetchKalshiMarkets } from './connectors/kalshi.js';
import { fetchPolymarketMarkets } from './connectors/polymarket.js';
import { fetchMetaculusMarkets } from './connectors/metaculus.js';
import { fetchMacroAssets } from './connectors/macro.js';
import { runSynthesisPipeline } from './pipeline/index.js';
import { isExcludedMarket } from './filters.js';
import { runDeepTrial } from './services/deep_trial_service.js';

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

// 2. Live 4-step pipeline integration check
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

for (const m of pipeline.markets) {
  assert.equal(
    isExcludedMarket({ title: m.title, description: m.description || '', category: m.category || '' }),
    false,
    `Sports/entertainment leaked into output: ${m.title}`
  );
  assert.ok(m.quant, `Missing quant 7d/30d RoC object on market ${m.id}`);
}

const { btc, gold, rocCoverage } = pipeline.quantSummary;
assert.equal(typeof btc.return6mPct, 'number', 'BTC 6M return missing');
assert.equal(typeof gold.return6mPct, 'number', 'Gold 6M return missing');
assert.ok(rocCoverage.with7dRoc > 10, 'Expected live 7d RoC coverage across contracts');

// 3. Per-Book Accountability Scoreboard invariants (26 first-edition books)
const validVerdicts = new Set(['VALIDATED', 'CHALLENGED', 'MIXED']);
const validGrades = new Set(['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F']);
const books = pipeline.theoryReferee.frameworks;

assert.equal(books.length, 26, `Expected 26 first-edition books, got ${books.length}`);
assert.equal(pipeline.theoryReferee.pillars.length, 5, 'Expected All + 4 book categories');
assert.equal(pipeline.theoryReferee.historyLedger.months.length, 13, 'Expected 13 monthly points (52W)');
assert.equal(pipeline.theoryReferee.liveDivergences.length, 5, 'Expected 5 Dec 2026 live market divergences');
assert.equal(pipeline.theoryReferee.goodhartBlueprint.length, 5, 'Expected 5 Goodhart countermeasures');

// Ensure 1997 Fourth Turning and 2023 Fourth Turning Is Here are audited separately!
const ft1997 = books.find((b) => b.id === 'book_fourth_turning_1997');
const ft2023 = books.find((b) => b.id === 'book_fourth_turning_is_here_2023');
assert.ok(ft1997 && ft2023, 'Expected separate per-book audits for 1997 and 2023 Fourth Turning editions');
assert.equal(ft1997.verdict, 'CHALLENGED', 'Expected 1997 1st Ed. Fourth Turning to be CHALLENGED on elapsed deadlines');
assert.equal(ft2023.falsifiabilityGrade, 'D', 'Expected 2023 sequel to receive Grade D falsifiability');

for (const b of books) {
  assert.ok(b.id.startsWith('book_'), `Expected per-book ID prefix on ${b.id}`);
  assert.ok(b.bookTitle && b.author && b.edition, `Missing book metadata on ${b.id}`);
  assert.ok(validGrades.has(b.falsifiabilityGrade), `Invalid grade ${b.falsifiabilityGrade} on ${b.id}`);
  assert.ok(validVerdicts.has(b.verdict), `Invalid verdict ${b.verdict} on ${b.id}`);
  assert.ok(b.confidence_score >= 0 && b.confidence_score <= 100, `Score out of range on ${b.id}`);
  assert.ok(typeof b.brierMetrics?.brierSkillScore === 'number', `Missing BSS on ${b.id}`);
  assert.ok(Array.isArray(b.lockedFirstEditionClaims) && b.lockedFirstEditionClaims.length >= 3, `Missing locked 1st-ed claims on ${b.id}`);
  assert.equal(b.history12m.length, 13, `Expected 13-month curve on ${b.id}`);
  if (b.verdict === 'VALIDATED') {
    assert.ok(b.confidence_score >= 85, `Strict VALIDATED must be >=85 on ${b.id}`);
    assert.equal(b.refutedFlagshipClaims, 0, `Strict VALIDATED cannot have refuted claims on ${b.id}`);
  }
}

const challenged = books.filter((b) => b.verdict === 'CHALLENGED');
const mixed = books.filter((b) => b.verdict === 'MIXED');
const validated = books.filter((b) => b.verdict === 'VALIDATED');
assert.ok(challenged.length >= 8, `Expected >=8 CHALLENGED books, got ${challenged.length}`);
assert.ok(validated.length <= 7, `Expected strict VALIDATED scarcity (<=7), got ${validated.length}`);

// 4. Verify 5-Step Per-Book Deep Trial + SQLite 24h cache roundtrip
const targetBook = books.find((b) => b.id === 'book_coming_collapse_china');
const bound = pipeline.evidenceMap.find((e) => e.id === 'book_coming_collapse_china')?.contracts || [];
const trialFresh = await runDeepTrial({
  framework: targetBook,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
});
assert.equal(trialFresh.cached, false, 'Expected fresh Deep Trial on forceRefresh');
assert.equal(trialFresh.dossier.verdict, 'CHALLENGED', 'Expected CHALLENGED verdict for The Coming Collapse of China');

const trialCached = await runDeepTrial({
  framework: targetBook,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: false,
});
assert.equal(trialCached.cached, true, 'Expected instant SQLite cache hit on repeat Deep Trial');

console.log('✓ 26-Book Per-Book Accountability Scoreboard, Goodhart Metrics & SQLite Deep Trial checks passed');
console.log(
  JSON.stringify(
    {
      distribution: { validated: validated.length, mixed: mixed.length, challenged: challenged.length },
      validatedBooks: validated.map((b) => `${b.bookTitle} (${b.falsifiabilityGrade} · ${b.confidence_score})`),
      challengedBooks: challenged.map((b) => `${b.bookTitle} (${b.falsifiabilityGrade} · ${b.confidence_score})`),
    },
    null,
    2
  )
);
