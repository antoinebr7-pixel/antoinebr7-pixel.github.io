import assert from 'node:assert/strict';
import { fetchKalshiMarkets } from './connectors/kalshi.js';
import { fetchPolymarketMarkets } from './connectors/polymarket.js';
import { fetchMetaculusMarkets } from './connectors/metaculus.js';
import { fetchMacroAssets } from './connectors/macro.js';
import { runSynthesisPipeline } from './pipeline/index.js';
import { isExcludedMarket } from './filters.js';
import { runDeepTrial } from './services/deep_trial_service.js';

// 1. Strict zero-sports filter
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

// 3. Per-Book Accountability Scoreboard invariants (99 first-edition books)
const validVerdicts = new Set(['VALIDATED', 'CHALLENGED', 'MIXED']);
const validGrades = new Set(['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F']);
const books = pipeline.theoryReferee.frameworks;

assert.equal(books.length, 99, `Expected 99 first-edition books, got ${books.length}`);
assert.equal(new Set(books.map((b) => b.id)).size, 99, 'Expected 99 unique book IDs');
assert.equal(pipeline.theoryReferee.pillars.length, 7, 'Expected All + 6 book categories');
assert.equal(pipeline.theoryReferee.historyLedger.months.length, 13, 'Expected 13 monthly points (52W)');

// Verify separate per-book entries for multi-book authors (Howe, Dalio, Smil, Taleb, Harari, Pinker, Diamond, Doctorow)
assert.ok(books.find((b) => b.id === 'book_fourth_turning_1997') && books.find((b) => b.id === 'book_fourth_turning_is_here_2023'));
assert.ok(books.find((b) => b.id === 'book_changing_world_order') && books.find((b) => b.id === 'book_how_countries_go_broke'));
assert.ok(books.find((b) => b.id === 'book_how_world_really_works') && books.find((b) => b.id === 'book_how_to_feed_world') && books.find((b) => b.id === 'book_speed_smil'));
assert.ok(books.find((b) => b.id === 'book_black_swan') && books.find((b) => b.id === 'book_antifragile'));

for (const b of books) {
  assert.ok(b.id.startsWith('book_'), `Expected per-book ID prefix on ${b.id}`);
  assert.ok(b.bookTitle && b.author && b.edition, `Missing book metadata on ${b.id}`);
  assert.ok(validGrades.has(b.falsifiabilityGrade), `Invalid grade ${b.falsifiabilityGrade} on ${b.id}`);
  assert.ok(validVerdicts.has(b.verdict), `Invalid verdict ${b.verdict} on ${b.id}`);
  assert.ok(b.confidence_score >= 0 && b.confidence_score <= 100, `Score out of range on ${b.id}`);
  assert.ok(typeof b.brierMetrics?.brierSkillScore === 'number', `Missing BSS on ${b.id}`);
  assert.ok(Array.isArray(b.lockedFirstEditionClaims) && b.lockedFirstEditionClaims.length >= 3, `Missing claims on ${b.id}`);
  assert.equal(b.history12m.length, 13, `Expected 13-month curve on ${b.id}`);
  if (b.verdict === 'VALIDATED') {
    assert.ok(b.confidence_score >= 85, `Strict VALIDATED must be >=85 on ${b.id}`);
    assert.equal(b.refutedFlagshipClaims, 0, `Strict VALIDATED cannot have refuted claims on ${b.id}`);
  }
}

// 4. Verify Falsifiability vs Accuracy correlation analytics
const fa = pipeline.theoryReferee.falsifiabilityAnalysis;
assert.ok(fa?.all && fa?.recent2024to2026 && fa?.pre2024Canon, 'Missing falsifiabilityAnalysis subsets');
assert.equal(fa.all.n, 99, 'Expected n=99 in falsifiabilityAnalysis.all');
assert.ok(fa.all.pearsonR > 0.3, `Expected positive Pearson r between falsifiability and accuracy, got ${fa.all.pearsonR}`);
assert.equal(fa.all.gradeBands.length, 4, 'Expected 4 grade bands');

// 5. Verify 5-Step Per-Book Deep Trial + SQLite 24h cache on a new 2025 book
const targetBook = books.find((b) => b.id === 'book_breakneck_wang');
const bound = pipeline.evidenceMap.find((e) => e.id === 'book_breakneck_wang')?.contracts || [];
const trialFresh = await runDeepTrial({
  framework: targetBook,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
});
assert.equal(trialFresh.cached, false, 'Expected fresh Deep Trial on forceRefresh');
assert.equal(trialFresh.dossier.verdict, 'VALIDATED', 'Expected VALIDATED verdict for Breakneck');

const trialCached = await runDeepTrial({
  framework: targetBook,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: false,
});
assert.equal(trialCached.cached, true, 'Expected SQLite cache hit on repeat Deep Trial');

console.log('✓ 99-Book Per-Book Scoreboard, Falsifiability–Accuracy Correlation & Deep Trial checks passed');
console.log(
  JSON.stringify(
    {
      totalBooks: books.length,
      distribution: {
        validated: books.filter((b) => b.verdict === 'VALIDATED').length,
        mixed: books.filter((b) => b.verdict === 'MIXED').length,
        challenged: books.filter((b) => b.verdict === 'CHALLENGED').length,
      },
      falsifiabilityVsAccuracy: {
        pearsonR: fa.all.pearsonR,
        spearmanRho: fa.all.spearmanRho,
        rSquared: fa.all.rSquared,
        pearsonBssR: fa.all.pearsonBssR,
        recent2024to2026: { n: fa.recent2024to2026.n, r: fa.recent2024to2026.pearsonR, meanAcc: fa.recent2024to2026.meanAccuracy },
        pre2024Canon: { n: fa.pre2024Canon.n, r: fa.pre2024Canon.pearsonR, meanAcc: fa.pre2024Canon.meanAccuracy },
        gradeBands: fa.all.gradeBands.map((g) => ({
          band: g.label,
          n: g.count,
          meanAcc: g.meanAccuracy,
          stdDev: g.stdDevAccuracy,
          valRate: `${g.validationRatePct}%`,
          meanBss: g.meanBss,
        })),
      },
    },
    null,
    2
  )
);
