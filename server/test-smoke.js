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

// 3. Verify 105 audited works (99 books + 6 CIA/NIC reports) + Horizon + Lifecycle + Per-Year Rankings
const books = pipeline.theoryReferee.frameworks;
assert.equal(books.length, 105, `Expected 105 audited works (99 books + 6 CIA/NIC), got ${books.length}`);
assert.equal(new Set(books.map((b) => b.id)).size, 105, 'Expected 105 unique IDs');
assert.equal(pipeline.theoryReferee.pillars.length, 8, 'Expected All + 7 pillars (incl. CIA/NIC)');
assert.ok(pipeline.theoryReferee.yearSummaryTable.length >= 20, 'Expected multi-year cohort leaderboard');
assert.equal(pipeline.theoryReferee.ciaNicReview.reportCount, 6, 'Expected 6 CIA/NIC quadrennial reports');

for (const b of books) {
  assert.ok(b.horizonMetrics && typeof b.horizonAdjustedScore === 'number', `Missing horizonMetrics on ${b.id}`);
  assert.ok(b.lifecycle && Array.isArray(b.lifecycle.timeline) && b.lifecycle.timeline.length >= 2, `Missing lifecycle on ${b.id}`);
  assert.ok(b.rankings && b.rankings.yearRank >= 1 && b.rankings.overallRankHorizon >= 1, `Missing rankings on ${b.id}`);
  assert.equal(b.history12m.length, 13, `Expected 13-month curve on ${b.id}`);
}

// Verify Horizon Difficulty math: old validated book gets bonus, new 2026 book gets provisional discount, old wrong book penalized
const superforecasting = books.find((b) => b.id === 'book_superforecasting');
const crashProof = books.find((b) => b.id === 'book_crash_proof');
const chinaCollapse = books.find((b) => b.id === 'book_coming_collapse_china');
const doomLoop2026 = books.find((b) => b.id === 'book_doom_loop_prasad');
const nic2017 = books.find((b) => b.id === 'book_nic_gt2035_2017');

assert.ok(superforecasting.horizonAdjustedScore > superforecasting.confidence_score, 'Expected age durability bonus for 2015 Superforecasting');
assert.ok(doomLoop2026.horizonAdjustedScore < doomLoop2026.confidence_score, 'Expected provisional recency discount for 2026 book');
assert.ok(chinaCollapse.horizonAdjustedScore < chinaCollapse.confidence_score, 'Expected multi-decade miss penalty for 2001 China Collapse');
assert.equal(crashProof.lifecycle.initialScore, 92, 'Expected Crash Proof initial score 92 (nailed 2008 housing)');
assert.equal(crashProof.lifecycle.brokeYear, 2010, 'Expected Crash Proof brokeYear 2010');
assert.equal(nic2017.verdict, 'VALIDATED', 'Expected CIA/NIC Paradox of Progress (2017) to be VALIDATED');

// 4. Verify Deep Trial on a CIA/NIC report
const bound = pipeline.evidenceMap.find((e) => e.id === 'book_nic_gt2035_2017')?.contracts || [];
const trial = await runDeepTrial({
  framework: nic2017,
  boundContracts: bound,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
});
assert.equal(trial.dossier.verdict, 'VALIDATED');

console.log('✓ 105-Work Scoreboard (99 Books + 6 CIA/NIC Reports), Horizon Scoring, Per-Year Ranks & Shelf-Life Decay passed');
console.log(
  JSON.stringify(
    {
      top5HorizonAdjusted: [...books]
        .sort((a, b) => b.horizonAdjustedScore - a.horizonAdjustedScore)
        .slice(0, 5)
        .map((b) => `${b.bookTitle} (${b.year}) — Raw ${b.confidence_score} → Horizon ${b.horizonAdjustedScore}`),
      ciaNicReview: {
        avgRaw: pipeline.theoryReferee.ciaNicReview.avgRawScore,
        avgHorizon: pipeline.theoryReferee.ciaNicReview.avgHorizonScore,
        commercialSameEraHorizon: pipeline.theoryReferee.ciaNicReview.vsCommercialSameEra.commercialAvgHorizon,
        edgePts: pipeline.theoryReferee.ciaNicReview.vsCommercialSameEra.edgePts,
      },
      yearCohortsCount: pipeline.theoryReferee.yearSummaryTable.length,
    },
    null,
    2
  )
);
