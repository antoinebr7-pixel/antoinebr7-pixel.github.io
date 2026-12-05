/**
 * Meridian Multi-Step AI Synthesis Agent Pipeline Orchestrator
 *
 * Step 1: Quant Metrics Agent       -> 7d/30d RoC for every Kalshi/Polymarket/Metaculus contract + 6M BTC/Gold returns & volatility
 * Step 2: Evidence Linker Agent     -> Maps live contracts + quant metrics to the 4 canonical theory frameworks
 * Step 3: Theory Referee Agent      -> Evaluates Mearsheimer, Zeihan, Dalio, and Miller vs. Kurzweil with strict verdicts & confidence scores
 * Step 4: Big-Picture Synthesizer   -> Combines quant metrics + referee verdicts into executive briefing & interactive causal graph
 */

import { runStep1QuantMetrics } from './step1_quant_metrics.js';
import { runStep2EvidenceLinker } from './step2_evidence_linker.js';
import { runStep3TheoryReferee } from './step3_theory_referee.js';
import { buildBigPicture, mergeWithAnchors } from '../synthesis.js';

export async function runSynthesisPipeline({ rawMarkets, macro, runtimeKeys = {} }) {
  const pipelineStartedAt = Date.now();
  const asOf = new Date().toISOString();

  const mergedMarkets = mergeWithAnchors(rawMarkets);

  // Step 1: Quant Metrics (7d/30d RoC across all contracts + 6M returns & annualized volatility)
  const step1 = await runStep1QuantMetrics({ markets: mergedMarkets, macro });

  // Step 2: Evidence Linker (bind live contracts & quant metrics to the 4 canon frameworks)
  const step2 = runStep2EvidenceLinker({
    markets: step1.markets,
    quantSummary: step1.quantSummary,
  });

  // Step 3: Theory Referee (adjudicate Mearsheimer, Zeihan, Dalio, Miller vs. Kurzweil)
  const step3 = await runStep3TheoryReferee({
    markets: step1.markets,
    quantSummary: step1.quantSummary,
    frameworkEvidence: step2.frameworkEvidence,
    asOf,
    runtimeKeys,
  });

  // Step 4: Big-Picture & Causal Graph Synthesis
  const step4Started = Date.now();
  const bigPicture = buildBigPicture({
    markets: step1.markets,
    macro: step1.macro,
  });
  const step4Duration = Date.now() - step4Started;

  const trace = [
    {
      step: '01 · Quant Metrics',
      agent: 'step1_quant_metrics',
      durationMs: step1.durationMs,
      summary: `Computed 7d/30d RoC (${step1.quantSummary.rocCoverage.with7dRoc}/${step1.quantSummary.rocCoverage.totalContracts} priced) & BTC/Gold 6M vol (${step1.quantSummary.btc.annualizedVolPct}% / ${step1.quantSummary.gold.annualizedVolPct}%)`,
    },
    {
      step: '02 · Evidence Linker',
      agent: 'step2_evidence_linker',
      durationMs: step2.durationMs,
      summary: `Linked live odds to ${step2.frameworkEvidence.length} canon books & essays (${step2.frameworkEvidence.reduce((s, f) => s + f.matchedCount, 0)} contract bindings)`,
    },
    {
      step: '03 · Theory Referee',
      agent: 'step3_theory_referee',
      durationMs: step3.durationMs,
      summary: `${step3.provider} · ${step3.frameworks.filter((f) => f.verdict === 'VALIDATED').length} Validated · ${step3.frameworks.filter((f) => f.verdict === 'MIXED').length} Mixed · ${step3.frameworks.filter((f) => f.verdict === 'CHALLENGED').length} Challenged (12M ledger synced)`,
    },
    {
      step: '04 · Big Picture',
      agent: 'step4_big_picture',
      durationMs: step4Duration,
      summary: `Assembled causal transmission graph (${bigPicture.causalGraph.nodes.length} nodes, ${bigPicture.causalGraph.edges.length} edges)`,
    },
  ];

  return {
    asOf,
    totalDurationMs: Date.now() - pipelineStartedAt,
    trace,
    markets: step1.markets,
    macro: step1.macro,
    quantSummary: step1.quantSummary,
    evidenceMap: step2.frameworkEvidence,
    theoryReferee: {
      provider: step3.provider,
      mode: step3.mode,
      gradingPolicy: step3.gradingPolicy,
      pillars: step3.pillars,
      overall_regime_ruling: step3.overall_regime_ruling,
      frameworks: step3.frameworks,
      falsifiabilityAnalysis: step3.falsifiabilityAnalysis,
      yearSummaryTable: step3.yearSummaryTable,
      ciaNicReview: step3.ciaNicReview,
      liveDivergences: step3.liveDivergences,
      goodhartBlueprint: step3.goodhartBlueprint,
      accountabilityBenchmarks: step3.accountabilityBenchmarks,
      historyLedger: step3.historyLedger,
      backtest4m: step3.backtest4m,
      deepTrialCache: step3.deepTrialCache,
      promptTemplate: step3.promptTemplate,
    },
    bigPicture,
  };
}
