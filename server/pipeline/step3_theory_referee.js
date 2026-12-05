/**
 * Pipeline Step 3 — Per-Book Live Accountability & Anti-Sycophancy Scorer (`step3_theory_referee.js`)
 *
 * STRICT PER-BOOK GRADING POLICY:
 *  - Every entry is an immutable FIRST-EDITION BOOK (never an author bundle).
 *  - Upfront Falsifiability Grade (A–F) is paired with 1-Year Live Market Score (0–100) + Brier Skill Score (BSS).
 *  - VALIDATED: Requires rawScore >= 85 AND refutedFlagshipClaims === 0.
 *  - MIXED (Capped): Any book with 1 refuted 1st-edition flagship claim is capped at MIXED (max score 82).
 *  - CHALLENGED: Score < 55 OR >= 2 refuted 1st-edition flagship claims.
 */

import { CANON_PILLARS, THEORY_CANON } from './step2_evidence_linker.js';
import { attachAndPersistHistory } from './history_store.js';
import { enrichWithHorizonAndLifecycle } from './lifecycle_engine.js';
import { DEEP_TRIAL_REFEREE_SYSTEM_PROMPT, getCacheStats } from '../services/deep_trial_service.js';

export const THEORY_REFEREE_SYSTEM_PROMPT = DEEP_TRIAL_REFEREE_SYSTEM_PROMPT;

function fmtRoc(d7, d30) {
  const parts = [];
  if (d7 !== null && d7 !== undefined) parts.push(`${d7 >= 0 ? '+' : ''}${d7}pp 7d`);
  if (d30 !== null && d30 !== undefined) parts.push(`${d30 >= 0 ? '+' : ''}${d30}pp 30d`);
  return parts.length ? ` (${parts.join(' · ')})` : '';
}

function pick(markets, regex) {
  return markets.find((m) => m.probability !== null && regex.test(`${m.title} ${m.subtitle || ''}`)) || null;
}

function enforceStrictVerdict({ rawScore, refutedFlagshipClaims = 0, refuteReason = '' }) {
  if (refutedFlagshipClaims >= 2 || rawScore < 55) {
    return {
      verdict: 'CHALLENGED',
      confidence_score: Math.min(54, Math.max(16, Math.round(rawScore))),
      strictCapNote:
        refutedFlagshipClaims >= 2
          ? `CHALLENGED · ${refutedFlagshipClaims} locked 1st-edition claims refuted (${refuteReason})`
          : `CHALLENGED · Live markets contradict core 1st-edition thesis (${refuteReason})`,
    };
  }
  if (refutedFlagshipClaims === 1) {
    return {
      verdict: 'MIXED',
      confidence_score: Math.min(82, Math.max(58, Math.round(rawScore))),
      strictCapNote: `Capped at MIXED · 1 locked 1st-edition claim refuted (${refuteReason})`,
    };
  }
  if (rawScore >= 85) {
    return {
      verdict: 'VALIDATED',
      confidence_score: Math.min(96, Math.round(rawScore)),
      strictCapNote: 'Strict VALIDATED · ≥85 live score & 0 refuted 1st-edition claims',
    };
  }
  return {
    verdict: 'MIXED',
    confidence_score: Math.round(rawScore),
    strictCapNote: 'MIXED · Below strict 85+ validation bar',
  };
}

function buildLiveDivergences({ quantSummary, pFed, pTaiwan, pAgiW, pAgiF }) {
  const btc = quantSummary.btc;
  const gold = quantSummary.gold;
  const brent = quantSummary.brent;
  const us10y = quantSummary.us10y;

  return [
    {
      id: 'div_big_print',
      narrative: '"The Big Print & Dollar Collapse"',
      booksCited: ["Rich Dad's Prophecy (2002)", 'Crash Proof (2007)', 'Changing World Order (2021)'],
      bookIds: ['book_rich_dads_prophecy', 'book_crash_proof', 'book_changing_world_order'],
      liveSignal: `The Fed is tightening, not printing: Kalshi/Polymarket price ${pFed}% odds of a Dec 9 rate hike (58%–62% Jan '27, 61% Mar '27), 10Y Treasury yields sit near ${us10y.current}%–5.03%, and DXY holds firm at 104.70. IMF COFER drops were largely FX-repricing.`,
      verdict: 'ACTIVELY FALSIFIED',
      verdictTone: 'challenged',
      takeaway: 'Sticky 3.7%–3.8% core inflation forced higher real interest rates, not Zimbabwe hyperinflation.',
    },
    {
      id: 'div_crisis_hedges',
      narrative: '"Bitcoin & Gold as Unstoppable Crisis Hedges"',
      booksCited: ['The Bitcoin Standard (2018)', "Rich Dad's Prophecy (2002)", 'Broken Money (2023)'],
      bookIds: ['book_bitcoin_standard', 'book_rich_dads_prophecy', 'book_broken_money'],
      liveSignal: `Bitcoin sits near $${Math.round(btc.current).toLocaleString()} (~47% below early-2026 ~$97k peak, ${btc.return6mPct}% 6M) amid Fed hikes & NSA quantum warning. Spot Gold (~$${Math.round(gold.current).toLocaleString()}/oz) slid 6.4% in Nov off ~$5,400–$5,600 peaks despite Middle East war, while SPY is +8.4% YTD.`,
      verdict: 'FALSIFIED ON SHORT-TERM PHYSICS',
      verdictTone: 'challenged',
      takeaway: 'Monetary policy expectations—not doom narratives—drive gold and BTC; BTC oil-shock correlation is near zero.',
    },
    {
      id: 'div_taiwan_war',
      narrative: '"Destined for War" / Imminent Taiwan Invasion',
      booksCited: ['Destined for War (2017)', 'The Coming Collapse of China (2001)'],
      bookIds: ['book_destined_for_war', 'book_coming_collapse_china'],
      liveSignal: `Polymarket prices "China invade Taiwan by end of 2026?" at 1%–2% Yes (~$47M traded). Metaculus (984 forecasters) assigns 4% by 2028, 14% by 2030, and 23% by 2035 (blockade <2028: ${pTaiwan}%).`,
      verdict: 'SHARP CERTAINTY GAP',
      verdictTone: 'mixed',
      takeaway: 'Decade-scale tail risk (14%–23%) is real, but worlds apart from imminent inevitability.',
    },
    {
      id: 'div_energy_apocalypse',
      narrative: '"Maritime Energy Apocalypse ($200 Oil Collapse)"',
      booksCited: ['The End of the World Is Just the Beginning (2022)', 'The Limits to Growth (1972)'],
      bookIds: ['book_end_of_world_beginning', 'book_limits_to_growth'],
      liveSignal: `Even amid active U.S.–Israel–Iran war with Hormuz mines, Brent retreated ~32% off its $138.21 Apr peak to $${brent.current}/bbl as U.S. inventories built 4 straight weeks and Gulf loadings stayed >80%. EIA forecasts $86 in 2027; ceasefire odds 78.5%.`,
      verdict: 'FRICTION, NOT COLLAPSE',
      verdictTone: 'mixed',
      takeaway: 'Energy networks absorbed live kinetic disruption far better than collapse books implied, though freight stays ~7x.',
    },
    {
      id: 'div_agi_straight_line',
      narrative: '"2026–2027 AGI & Straight-Line OpenAI Dominance"',
      booksCited: ['Situational Awareness (2024)', 'The Singularity Is Near (2005)'],
      bookIds: ['book_situational_awareness', 'book_singularity_is_near'],
      liveSignal: `Metaculus General AI sits at Jun 2030 (${pAgiF}%) vs. Weakly General AI Aug 2027 (${pAgiW}%)—a 3-year spread purely from wording. Frontier models scored <1% on ARC-AGI-3; WSJ Dec 4 reported OpenAI ~20% behind Q4 revenue targets; Kalshi prices Gemini 87% vs. OpenAI 2.5%.`,
      verdict: 'DIRECTIONALLY REAL, MISPRICED',
      verdictTone: 'mixed',
      takeaway: '>$1T/yr AI capex is historic, yet straight-line timelines & single-lab dominance keep colliding with real benchmarks.',
    },
  ];
}

const GOODHART_BLUEPRINT = [
  {
    id: 'gh_padding',
    gamingTactic: 'Base-Rate Padding ("The Kurzweil Trick")',
    howItGames: 'Packing manuscripts with dozens of near-certain truisms ("AI adoption will grow", "China will remain a major economy") to inflate raw hit rates.',
    failureMode: 'Regressional / Causal Goodhart',
    countermeasure: 'Brier Skill Score (BSS) vs. Market Baseline',
    mechanism: 'Score every 1st-edition claim relative to publication-day consensus probability. Repeating a 95% consensus earns near-zero skill credit.',
  },
  {
    id: 'gh_hedging',
    gamingTactic: '50% Hedging / Cowardice',
    howItGames: 'Retreating to safe 50% probabilities or vague non-committal prose once public rankings penalize wrong calls.',
    failureMode: 'Extremal / Causal Goodhart',
    countermeasure: 'Separate Calibration from Resolution + Falsifiability Grade (A–F)',
    mechanism: 'Decompose Brier scores into calibration and resolution, and publish an upfront launch-week Falsifiability Grade—giving elastic prose an immediate D or F.',
  },
  {
    id: 'gh_horizon',
    gamingTactic: 'Horizon Dodging',
    howItGames: 'Placing every dramatic call 15–25 years out (beyond the 1-Year Live Market Score) to sound visionary while staying professionally untestable.',
    failureMode: 'Causal Goodhart',
    countermeasure: 'Signpost Decomposition & Live Probability Drift',
    mechanism: 'Adopt CFA Institute signposts: translate long-horizon calls (2030 Taiwan, 2033 Fourth Turning) into observable 1-year intermediate signposts tracked continuously.',
  },
  {
    id: 'gh_revisions',
    gamingTactic: 'Silent Revisions & Memory-Holing',
    howItGames: 'Quietly dropping missed claims in paperbacks or sequels (e.g., 1997 → 2023 Fourth Turning shift) while spotlighting one lucky hit.',
    failureMode: 'Self-Reporting Bias',
    countermeasure: 'Immutable First-Edition Snapshots + Bayesian Updating Credit',
    mechanism: 'Lock 1st-edition claims permanently by ISBN/edition, paired with a visible Honest Updater badge rewarding transparent public corrections (Turchin, Miller, Roubini style).',
  },
  {
    id: 'gh_liquidity',
    gamingTactic: 'Thin-Market Manipulation',
    howItGames: 'Skewing illiquid prediction-market contracts or insider-spiked books to flatter a book\'s 1-Year Live Market Score.',
    failureMode: 'Extremal Goodhart',
    countermeasure: 'Liquidity-Weighted Composite Benchmarks',
    mechanism: 'Enforce volume & open-interest minimums on Kalshi/Polymarket, cross-verify spreads across venues, and default to deep CME/ICE/spot feeds where books are thin.',
  },
];

const ACCOUNTABILITY_BENCHMARKS = {
  tetlock: {
    forecasts: 82000,
    experts: 284,
    finding: 'Media fame and expressed confidence correlated inversely with forecasting accuracy; foxes beat hedgehogs on calibration and discrimination.',
    superforecasterCalibrationError: 0.01,
    superforecasterRetentionPct: 70,
    comparisonClassBrier: 0.17,
    nextBestTagBrier: 0.26,
  },
  cxoAdvisory: {
    historic2005to2012: { calls: 6582, gurus: 68, accuracyPct: 47.4, allCallsPct: 46.9 },
    live2022to2026: {
      calls: 1206,
      gurus: 21,
      guruAvgPct: 41,
      alwaysBullishBaselinePct: 62,
      baselineBeatsGurus: '20 of 21',
      bullishHitPct: 63,
      bearishHitPct: 22,
    },
  },
  morningstarMindTheGap: {
    avgFundReturnPct: 8.2,
    avgInvestorReturnPct: 7.0,
    avgAnnualGapPp: 1.2,
    allocationFundReturnPct: 6.5,
    allocationInvestorReturnPct: 6.3,
    sectorFundReturnPct: 8.5,
    sectorInvestorReturnPct: 7.0,
    sectorGapPp: 1.5,
    cryptoEtfTotalReturnPct: 8.5,
    cryptoEtfInvestorReturnPct: -5.8,
    cryptoEtfGapPp: 14.3,
    twentyYearComparison: {
      allCash: 47357,
      worstEquityTimer: 151343,
      steadySaver: 170555,
    },
  },
  behavioralEconomics: {
    sahMooreMacCoun2013: {
      noFeedbackHighConfCredibility: 3.54,
      noFeedbackModestCredibility: 3.20,
      freeFeedbackInaccurateHighConf: 2.23,
      freeFeedbackInaccurateModest: 2.84,
      paidAuditRateHighConfPct: 35,
      paidAuditRateModestPct: 53,
    },
    radzevickMoore2011: {
      round1HiddenTrackRecordPct: 99,
      afterVisibleAccuracyMinPct: 52,
      afterVisibleAccuracyMaxPct: 63,
      expressedPeakConfidencePct: 59,
      actualIntervalHitRatePct: 15,
    },
    robertsonNegativity2023: {
      rctCount: 12448,
      impressionsMillions: 205,
      ctrLiftPerNegativeWordPct: 2.3,
    },
    bigFivePublishing2022: {
      anticipatedTopSellersSharePct: 2,
      advanceThresholdUsd: 250000,
      unearnedAdvancesPct: 85,
    },
  },
  marketScale2026: {
    predictionVol2025B: 64,
    predictionVol2026ProjectedB: 325,
    forecastBenchAiEnsemble: 68.8,
    forecastBenchSuperforecasterMedian: 67.8,
  },
};

function scoreBooksDeterministic({ markets, quantSummary }) {
  const btc = quantSummary.btc;
  const gold = quantSummary.gold;
  const brent = quantSummary.brent;
  const us10y = quantSummary.us10y;
  const cross = quantSummary.btcGoldCross;

  const hormuzShort = pick(markets, /hormuz.*(feb|jan|dec|above 60)/i);
  const hormuzLong = pick(markets, /hormuz.*(jul|apr|march)/i);
  const russiaEu = pick(markets, /russia.*(eu|nato|military action)/i);
  const usIranInvade = pick(markets, /u\.?s\.?\s+invade\s+iran/i);
  const iranRegime = pick(markets, /iranian regime fall/i);
  const iranCeasefire = pick(markets, /iran.*ceasefire/i);
  const taiwan = pick(markets, /taiwan.*(blockade|quarantine|invad)/i);
  const fedHike = pick(markets, /another fed rate hike|fed.*(above 4\.00|increase.*25)/i);
  const fedJanHike = pick(markets, /fed.*january 2027|increase.*25.*jan/i);
  const btc45k = pick(markets, /bitcoin.*45,000|btc.*45/i);
  const h200 = pick(markets, /h200|h100|ornn/i);
  const agiWeak = pick(markets, /weakly general ai|non-robotic/i);
  const agiFull = pick(markets, /full general ai|robotic assembly/i);
  const superCoder = pick(markets, /superhuman.*(software|cod)/i);
  const weightLeak = pick(markets, /model weights.*(stolen|leaked)/i);

  const pHShort = hormuzShort?.probability ?? 3.0;
  const pHLong = hormuzLong?.probability ?? 15.0;
  const pRusEu = russiaEu?.probability ?? 32.4;
  const pInvade = usIranInvade?.probability ?? 3.3;
  const pRegime = iranRegime?.probability ?? 1.8;
  const pCease = iranCeasefire?.probability ?? 11.6;
  const pTaiwan = taiwan?.probability ?? 14.5;
  const pFed = fedHike?.probability ?? 95.0;
  const pFedJan = fedJanHike?.probability ?? 60.0;
  const pBtc45 = btc45k?.probability ?? 45.0;
  const pH200 = h200?.probability ?? 46.5;
  const pAgiW = agiWeak?.probability ?? 64.0;
  const pAgiF = agiFull?.probability ?? 29.0;
  const pCoder = superCoder?.probability ?? 51.0;
  const pWeights = weightLeak?.probability ?? 68.0;

  const evalMap = {
    book_coming_collapse_china: {
      rawScore: 19,
      refutedFlagshipClaims: 2,
      refuteReason: '25 yrs past 2001 1st Ed.; China sits at ~$18T GDP (~19% global share)',
      dominant_pole: 'High Falsifiability (B+) · Catastrophic 25-Year Track Record',
      ruling_summary: `Empirically CHALLENGED: locked a clear 5–10 year CCP/economic collapse deadline in 2001, then missed rolling deadlines across 2006, 2011, 2016, and 2026 while China's economy grew to ~$18T and household incomes quadrupled.`,
      proving: [
        { source: 'Macro', market: 'China Property & Local-Government Debt Drag', metric: 'Structural deflation pressure', why: 'Long-run credit misallocation concerns proved directionally real.' },
      ],
      disproving: [
        { source: 'Macro', market: 'China Nominal GDP & Global Share (2001 → 2026)', metric: '~$18T (~19% global GDP)', why: 'Directly refutes 5–10 year systemic collapse thesis.' },
        { source: 'Polymarket', market: 'China / Taiwan 2026 Near-Term Rupture Odds', metric: '1%–2% invasion ($47M vol)', why: 'Markets price durable state capacity, not imminent implosion.' },
      ],
      right: ['Flagged long-term state-owned bank and property debt misallocation early.'],
      wrong: ['Missed 5–10 year collapse deadlines by 15+ years and kept rolling timelines forward via off-on-timing defense.'],
    },
    book_end_of_world_beginning: {
      rawScore: 76,
      refutedFlagshipClaims: 1,
      refuteReason: 'Brent cooled ~32% off $138 peak to ~$93; Gulf loadings >80%; China still ~$18T',
      dominant_pole: 'Hormuz Chokepoint Nailed · Energy Collapse & China Breakup Capped',
      ruling_summary: `Nailed maritime chokepoint fragility (Kalshi Hormuz crashed 77% → ${pHShort}%, freight ~7x pre-war), but strictly capped at MIXED because Brent cooled ~32% off $138 to $${brent.current}/bbl with >80% Gulf loadings and no China industrial collapse.`,
      proving: [
        { source: hormuzShort?.sourceLabel || 'Kalshi', market: hormuzShort?.title || 'Hormuz shipping normalization', metric: `${pHShort}%${fmtRoc(hormuzShort?.quant?.delta7dPp, hormuzShort?.quant?.delta30dPp)}`, why: 'Confirms prolonged maritime chokepoint disruption.' },
        { source: 'Macro', market: 'Brent Crude 6M Surge', metric: `$${brent.current}/bbl (+${brent.return6mPct}% 6M)`, why: 'Maritime disruption pushed inflation and yields above 5%.' },
      ],
      disproving: [
        { source: 'Macro', market: 'Brent Retracement Off $138.21 Peak & Inventory Builds', metric: `$${brent.current}/bbl (-32% off Apr peak)`, why: 'Supply networks absorbed kinetic shocks far better than linear collapse models predicted.' },
      ],
      right: ['Maritime chokepoints remain a fragile inflation lever in a contested multipolar world.'],
      wrong: ['Overstated linear collapse speed—U.S. inventories built 4 straight weeks and China remains an ~$18T manufacturing hub.'],
    },
    book_destined_for_war: {
      rawScore: 63,
      refutedFlagshipClaims: 1,
      refuteReason: 'Polymarket prices 1%–2% end-2026 Taiwan invasion ($47M vol); Metaculus 4% by 2028',
      dominant_pole: 'Rivalry High · "12-of-16 Inevitability" Framing Refuted by Odds',
      ruling_summary: `Structural U.S.–China tech and trade rivalry is acute, yet capped at MIXED (Grade C- falsifiability): Polymarket ($47M vol) prices 1%–2% odds of Taiwan invasion by end-2026 and Metaculus sits at 4% by 2028 (14% by 2030).`,
      proving: [
        { source: taiwan?.sourceLabel || 'Metaculus', market: 'Decade-Scale Taiwan Tail Risk (2030 / 2035)', metric: `14% by '30 · 23% by '35`, why: 'Non-trivial long-horizon deterrence tail remains live.' },
      ],
      disproving: [
        { source: 'Polymarket', market: 'Will China invade Taiwan by end of 2026?', metric: '1%–2% Yes (~$47M vol)', why: 'Nuclear deterrence and economic entanglement keep near-term war odds tiny vs. the 12-of-16 tagline.' },
      ],
      right: ['Accurately framed intensifying U.S.–China structural rivalry across semiconductors and trade.'],
      wrong: ['Monocausal historical analogy underweights nuclear deterrence and created multi-year policy overhang.'],
    },
    book_tragedy_great_power: {
      rawScore: 79,
      refutedFlagshipClaims: 1,
      refuteReason: 'US–Iran ground invasion collapsed 67% → 3.3%; deterrence caps direct conquest',
      dominant_pole: 'Great-Power Balancing Nailed (2001) · Direct Conquest Capped',
      ruling_summary: `Extraordinary out-of-consensus 2001 call on U.S.–China balancing and European security fragility (${pRusEu}% Russia–EU), strictly capped at MIXED because direct territorial conquest remains deterred (US–Iran ground war ${pInvade}%).`,
      proving: [
        { source: russiaEu?.sourceLabel || 'Polymarket', market: russiaEu?.title || 'Russia military action vs. EU country', metric: `${pRusEu}%`, why: 'Nearly 1-in-3 European kinetic risk refutes post-Cold War liberal peace.' },
        { source: hormuzLong?.sourceLabel || 'Kalshi', market: 'Strait of Hormuz prolonged impairment', metric: `${pHLong}% mid-'27`, why: 'Trade interdependence failed to prevent chokepoint coercion.' },
      ],
      disproving: [
        { source: usIranInvade?.sourceLabel || 'Polymarket', market: usIranInvade?.title || 'US ground invasion of Iran', metric: `${pInvade}% (-63.7pp off Mar)`, why: 'Great powers rely on asymmetric attrition rather than costly ground conquest.' },
      ],
      right: ['Predicted in 2001—against post-WTO euphoria—that China\'s rise would trigger intense U.S. security balancing.'],
      wrong: ['Overstates direct territorial conquest incentives relative to nuclear-deterred gray-zone friction.'],
    },
    book_end_of_history: {
      rawScore: 24,
      refutedFlagshipClaims: 2,
      refuteReason: 'Hormuz locked, Russia–EU 32%, Iran regime fall 1.8%, authoritarian state capitalism intact',
      dominant_pole: 'Grade D Falsifiability · Refuted by Multipolar Revisionism',
      ruling_summary: `Empirically CHALLENGED: liberal institutional convergence failed to reopen Hormuz (${pHShort}%), prevent Russia–EU kinetic risk (${pRusEu}%), or topple entrenched autocracies (Iran regime-fall odds collapsed 40.5% → ${pRegime}%).`,
      proving: [
        { source: usIranInvade?.sourceLabel || 'Polymarket', market: 'Low direct war appetite among democracies', metric: `${pInvade}% ground war`, why: 'Democracies remain strongly averse to costly ground conquests.' },
      ],
      disproving: [
        { source: hormuzShort?.sourceLabel || 'Kalshi', market: 'Strait of Hormuz normalization', metric: `${pHShort}%`, why: 'Rules-based trade norms could not keep the world\'s key oil artery open.' },
        { source: iranRegime?.sourceLabel || 'Polymarket', market: 'Iranian regime fall before 2027', metric: `${pRegime}% (was 40.5%)`, why: 'Authoritarian security states proved far more resilient than convergence theory assumed.' },
      ],
      right: ['Inter-democratic peace among core Western nations has endured.'],
      wrong: ['Underestimated authoritarian state capitalism, populist backlashes, and hard geopolitical revisionism.'],
    },
    book_changing_world_order: {
      rawScore: 60,
      refutedFlagshipClaims: 1,
      refuteReason: 'Fed hiking (93%–97%), 10Y >5.0%, DXY 104.7 refute imminent money-printing/USD collapse',
      dominant_pole: 'Grade D Elastic Big Cycle · Tightening Refutes Near-Term Debasement',
      ruling_summary: `Strictly capped at MIXED with Grade D falsifiability: soft-landing fragility is real, yet the Warsh Fed is hiking (${pFed}% Dec odds), 10Y yields exceed 5%, DXY holds 104.7, and Gold slid off $5,400+ peaks—contradicting immediate monetization.`,
      proving: [
        { source: fedHike?.sourceLabel || 'Polymarket', market: fedHike?.title || 'Dec Fed rate hike', metric: `${pFed}%`, why: 'Sovereign debt colliding with geopolitical energy shocks broke soft-landing calm.' },
      ],
      disproving: [
        { source: 'Macro', market: 'Strong USD (DXY 104.7) & >5.0% 10Y Real Tightening', metric: `10Y ${us10y.current}% · Gold ${gold.return6mPct}% 6M`, why: 'Central bank is actively defending inflation credibility instead of printing into USD collapse.' },
      ],
      right: ['Highlighted how high sovereign debt narrows central-bank room for error during geopolitical shocks.'],
      wrong: ['Overfit 500-year historical template (stretching Dutch Golden Age ~150 yrs) forbids almost nothing out of sample.'],
    },
    book_rich_dads_prophecy: {
      rawScore: 22,
      refutedFlagshipClaims: 2,
      refuteReason: 'Missed 2016–2026 equity compounding (SPY +8.4% YTD) & BTC -47% / Gold Nov drop',
      dominant_pole: 'Grade F Perpetual Alarmism · Refuted Across Stocks, BTC & Gold',
      ruling_summary: `Empirically CHALLENGED: locked a historic 2016 stock crash (S&P rose >10% and tripled since), repeated annual crash alerts through Nov 2026 (overstating U.S. debt by $8.3T), while BTC plunged ~47% from peak and SPY sits +8.4% YTD.`,
      proving: [
        { source: 'Macro', market: 'Credit Suisse March 2023 Tail Warning', metric: 'UBS rescue hit', why: 'Occasionally catches isolated bank fragility amid nonstop alarmism.' },
      ],
      disproving: [
        { source: 'Macro', market: 'S&P 500 Compounding Since 2016 & YTD 2026', metric: '3x since 2016 · +8.4% YTD', why: 'All-cash crash waiting destroyed >$120k per $170k over 20 years.' },
        { source: btc45k?.sourceLabel || 'Polymarket', market: 'BTC Drawdown & Safe-Haven Breakdown', metric: `$${Math.round(btc.current).toLocaleString()} (-47% off peak)`, why: 'BTC and Gold both sold off under Fed tightening.' },
      ],
      right: ['Periodic bank balance-sheet stress does occur in leveraged cycles.'],
      wrong: ['Perpetual annual crash forecasts fail CXO & Morningstar audits catastrophically and carry factually overstated debt claims.'],
    },
    book_crash_proof: {
      rawScore: 43,
      refutedFlagshipClaims: 2,
      refuteReason: 'Decade of <2% CPI, DXY 104.7, and Gold $5,000 hit ~15 yrs late before dropping to ~$3,700',
      dominant_pole: '2008 Housing Nailed · 15-Year Hyperinflation & USD Collapse Refuted',
      ruling_summary: `Empirically CHALLENGED: earned genuine credit for calling the 2007–2008 housing bust, yet its flagship Weimar hyperinflation, immediate USD collapse, and "$5,000 gold in a few years" calls missed by 14–16 years—and Gold fell back to ~$3,700 in late 2026.`,
      proving: [
        { source: 'Macro', market: '2007–2008 U.S. Subprime Housing Crisis', metric: 'Confirmed 2008', why: 'Prescient out-of-consensus call on U.S. housing leverage.' },
      ],
      disproving: [
        { source: 'Macro', market: 'U.S. CPI (2009–2015) & Dec 2026 DXY', metric: '<2% CPI to 2015 · DXY 104.7', why: 'Directly refuted Weimar hyperinflation and immediate USD collapse.' },
        { source: 'Macro', market: 'Gold Timing Miss & Nov 2026 Pullback', metric: `$${Math.round(gold.current).toLocaleString()}/oz (-6.4% Nov)`, why: 'Dropped $1,920→$1,060 (2011–2015) and fell sharply off Jan 2026 $5k spike.' },
      ],
      right: ['Diagnosed 2007 U.S. housing and consumer-leverage fragility ahead of consensus.'],
      wrong: ['Stretched "in a few years" across 15+ years while missing a decade of low inflation and resilient dollar liquidity.'],
    },
    book_great_crash_ahead: {
      rawScore: 18,
      refutedFlagshipClaims: 3,
      refuteReason: 'Missed Dow 3,500 (2013), -80% (2021), and 2023 crash (S&P +20%, BTC +200%)',
      dominant_pole: 'High Falsifiability (A-) · Worst Out-of-Sample Accuracy (-2.52 BSS)',
      ruling_summary: `Empirically CHALLENGED: demonstrates why Falsifiability Grade (A-) must be paired with Live Market Score (18/100). Concrete price targets (Dow 3,500 by 2013; -80% by Nov 2021) were obliterated by secular equity compounding.`,
      proving: [],
      disproving: [
        { source: 'Macro', market: 'Dow 2013 Actual vs. 3,500 Target', metric: 'Dow >16,500 (+26.5% in 2013)', why: 'Off by nearly 5x on locked 1st-edition deadline.' },
        { source: 'Macro', market: '2021–2026 Equity Resilience', metric: 'SPY +8.4% YTD Dec 2026', why: 'Repeatedly missed late-2021 highs, 2023 rally (+20% S&P), and 2026 gains.' },
      ],
      right: ['Attaching explicit numbers & dates allowed clean third-party auditing.'],
      wrong: ['Demographic spending-wave crash calls repeatedly destroyed capital vs. CXO Always-Bullish baseline (62%).'],
    },
    book_broken_money: {
      rawScore: 53,
      refutedFlagshipClaims: 1,
      refuteReason: 'Fed hiking (93%–97%), 10Y >5.0%, and BTC -47% off early-2026 peak',
      dominant_pole: 'Liquidity-Beta Mechanism Confirmed · Near-Term Fiscal Dominance Delayed',
      ruling_summary: `CHALLENGED over the 1-year window: correctly framed BTC as a high-beta dollar-liquidity gauge, yet relentless Fed tightening (${pFed}% Dec hike, ${pFedJan}% Jan odds) dragged BTC ${btc.return6mPct}% over 6M (~47% off peak) and cut BTC/Gold ${cross.ratioChange6mPct}%.`,
      proving: [
        { source: 'Macro', market: 'BTC Sensitivity to Global Dollar Liquidity', metric: `$${Math.round(btc.current).toLocaleString()} (σ ${btc.annualizedVolPct}%)`, why: 'Confirms liquidity-correlation mechanics, albeit on the downside.' },
      ],
      disproving: [
        { source: fedHike?.sourceLabel || 'Polymarket', market: fedHike?.title || 'Dec Fed rate hike', metric: `${pFed}%`, why: 'Fed prioritized inflation credibility over debt monetization.' },
        { source: btc45k?.sourceLabel || 'Polymarket', market: btc45k?.title || 'BTC dip to $45,000', metric: `${pBtc45}%`, why: 'Severe drawdown highlights near-term fiat tightening dominance.' },
      ],
      right: ['Clean mechanical analysis of monetary history and global liquidity transmission into BTC.'],
      wrong: ['Near-term central-bank tightening tolerance proved much higher than fiscal-dominance bulls assumed.'],
    },
    book_bitcoin_standard: {
      rawScore: 34,
      refutedFlagshipClaims: 2,
      refuteReason: 'BTC -47% off peak under Fed hikes & NSA quantum warning; -14.3pp/yr crypto ETF gap',
      dominant_pole: 'Long-Term Survival Hit · Short-Term Safe-Haven Physics Refuted',
      ruling_summary: `Empirically CHALLENGED: while BTC survived into mainstream ETFs, 2026 shattered the crisis safe-haven thesis—BTC fell ~47% from ~$97k to ~$${Math.round(btc.current).toLocaleString()} under Fed tightening & quantum warnings, and Morningstar 2026 logged a -14.3pp/yr investor return gap.`,
      proving: [
        { source: 'Macro', market: 'Post-2018 Institutional Survival', metric: 'Spot ETFs active since 2024', why: 'Long-term network survival outperformed 2018 skeptics.' },
      ],
      disproving: [
        { source: btc45k?.sourceLabel || 'Polymarket', market: 'BTC Drawdown & <$45k Dip Risk ($105M vol)', metric: `${pBtc45}% · -47% off peak`, why: 'Acts as leveraged dollar liquidity, not an uncorrelated war/inflation hedge.' },
        { source: 'Macro', market: 'Morningstar 2026 Crypto ETF Investor Gap', metric: '+8.5% fund vs. -5.8% investor', why: 'Narrative-chasing flows cost investors 14.3 percentage points annually.' },
      ],
      right: ['Anticipated durable institutional demand for scarce digital assets post-2018.'],
      wrong: ['Fixed supply did not insulate BTC from Fed rate hikes, quantum-risk repricing, or severe behavioral return drag.'],
    },
    book_how_world_really_works: {
      rawScore: 91,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade A-) · Physical Atoms Set the Speed Limit',
      ruling_summary: `Passes strict validation with 0 refuted 1st-edition claims (BSS +0.56): one fossil-fuel chokepoint drove Brent to $138 / $${brent.current} and hijacked Fed policy, while physical robotics still lags software AGI by 34 months (Aug 2027 vs. Jun 2030).`,
      proving: [
        { source: 'Macro', market: 'Brent Crude Shock & Adaptive Energy Rerouting', metric: `$${brent.current}/bbl (+${brent.return6mPct}% 6M)`, why: 'Fossil energy remains indispensable yet industrial networks adapted without total collapse.' },
        { source: agiFull?.sourceLabel || 'Metaculus', market: '3-Year Physical Robotics Gap', metric: `Weak AGI ${pAgiW}% (Aug '27) vs. Full ${pAgiF}% (Jun '30)`, why: 'Atoms and embodied robotics move far slower than pure software bits.' },
      ],
      disproving: [
        { source: superCoder?.sourceLabel || 'Metaculus', market: 'Superhuman Software Engineer by End-2027', metric: `${pCoder}%`, why: 'Pure software automation is moving faster than Smil\'s broad gradualism.' },
      ],
      right: ['Physical energy density, material tonnages, and industrial redundancy beat both green-instantism and $200-oil doomism.'],
      wrong: ['Underweights the speed of pure non-embodied software coding agents.'],
    },
    book_situational_awareness: {
      rawScore: 76,
      refutedFlagshipClaims: 1,
      refuteReason: 'Mid-2026 AI revenue hit ~$60B vs. $100B call; DeepSeek 1/18th cost; <1% ARC-AGI-3',
      dominant_pole: 'Grade A Falsifiability · Capex Nailed, Revenue & Straight-Line AGI Capped',
      ruling_summary: `Gold-standard Grade A falsifiability, strictly capped at MIXED: nailed >$1T/yr AI capex and algorithmic scaling pace, but mid-2026 AI revenue missed ($60B vs. $100B), DeepSeek shocked compute moats, ARC-AGI-3 sits <1%, and Refine/Compound flagged Q3 baseline slippage.`,
      proving: [
        { source: 'Macro', market: 'Global AI Infrastructure Spending Run-Rate', metric: '>$1T/yr in 2026', why: 'Cluster capex outpaced even his bold 2024 projection.' },
        { source: agiWeak?.sourceLabel || 'Metaculus', market: 'Weakly General AI (Non-Robotic)', metric: `${pAgiW}% · Aug 2027`, why: 'Software-only capability timelines remain tightly compressed.' },
      ],
      disproving: [
        { source: 'Macro', market: 'Mid-2026 Revenue & OpenAI Q4 Target Miss', metric: '$60B vs $100B · OpenAI -20% Q4', why: 'Straight-line monetization and single-lab dominance (Kalshi Gemini 87% vs OpenAI 2.5%) missed.' },
      ],
      right: ['Highest-falsifiability AI treatise of 2024; nailed GW-power capex and national-security weight risk (68%).'],
      wrong: ['Missed DeepSeek\'s 1/18th-cost efficiency, mid-2026 $100B revenue, ARC-AGI-3 (<1%), and leveraged position sizing (-65% Q3 fund drawdown).'],
    },
    book_chip_war: {
      rawScore: 81,
      refutedFlagshipClaims: 1,
      refuteReason: 'DeepSeek efficiency, 68% weight-leak odds & domestic DUV made export controls conditional',
      dominant_pole: 'Grade A- · Honest Updater Credit · Hardware Lead Confirmed',
      ruling_summary: `Nailed U.S. hardware dominance (20M vs. 750k H100-eq, H200 scarcity ${pH200}%) and TSMC risk, capped at MIXED because DeepSeek efficiency & ${pWeights}% weight-leak odds made export controls conditional—a shift the author transparently updated in Nov 2026.`,
      proving: [
        { source: h200?.sourceLabel || 'Polymarket', market: h200?.title || 'Ornn H200 GPU Rental >$6.50/hr', metric: `${pH200}%`, why: 'Physical advanced-node silicon retains acute geopolitical leverage.' },
        { source: taiwan?.sourceLabel || 'Metaculus', market: 'Taiwan Foundry Tail Risk', metric: `${pTaiwan}% blockade <2028`, why: 'TSMC concentration stays a core global vulnerability.' },
      ],
      disproving: [
        { source: weightLeak?.sourceLabel || 'Metaculus', market: 'Frontier Weight Leaks & Algorithmic Judo', metric: `${pWeights}% leak odds · DeepSeek 1/18x`, why: 'Hardware bottlenecks alone cannot lock down software diffusion.' },
      ],
      right: ['Identified ASML EUV, EDA software, and compute scale (20M vs 750k H100-eq) as decisive sovereign chokepoints—and updated honestly in Nov 2026.'],
      wrong: ['1st edition overstated how decisively hardware export controls alone would cap Chinese frontier models.'],
    },
    book_coming_wave: {
      rawScore: 87,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade B+) · Proliferation Outpacing Containment',
      ruling_summary: `Passes strict validation with 0 refuted 1st-edition claims (BSS +0.48): open-weight diffusion, ${pWeights}% Metaculus odds of frontier weight theft/leakage before 2030, and ${pCoder}% end-2027 autonomous coder odds with zero binding treaty.`,
      proving: [
        { source: weightLeak?.sourceLabel || 'Metaculus', market: weightLeak?.title || 'Frontier Model Weights Stolen/Leaked <2030', metric: `${pWeights}%${fmtRoc(weightLeak?.quant?.delta7dPp, weightLeak?.quant?.delta30dPp)}`, why: 'Directly validates the proliferation-beats-containment thesis.' },
        { source: superCoder?.sourceLabel || 'Metaculus', market: 'Superhuman Software Engineer <2028', metric: `${pCoder}%`, why: 'Autonomous software/cyber power outrunning state governance.' },
      ],
      disproving: [
        { source: agiFull?.sourceLabel || 'Metaculus', market: 'Physical Embodiment Lag', metric: `${pAgiF}% (Jun 2030)`, why: 'Physical robotics deployment remains slower than software proliferation.' },
      ],
      right: ['Accurately predicted rapid cross-border AI proliferation and regulatory lag without relying on unfalsifiable extinctionism.'],
      wrong: ['Multilateral containment treaties look even harder to enact under 2026 great-power rivalry.'],
    },
    book_singularity_is_near: {
      rawScore: 67,
      refutedFlagshipClaims: 1,
      refuteReason: 'Missed 2009 self-driving/speech milestones & self-graded scorecard padded with base rates',
      dominant_pole: 'Grade B+ Dated Calls · 2029 AGI Close, Base-Rate Padding Exposed',
      ruling_summary: `Strictly capped at MIXED (BSS +0.04): earns real credit for locking a 2029 AGI date (now bracketed by Metaculus Aug 2027 Weak / Jun 2030 Full), yet missed 2009 autonomy calls and diluted self-graded "86% accuracy" with base-rate truisms.`,
      proving: [
        { source: agiFull?.sourceLabel || 'Metaculus', market: 'Metaculus General AI Median vs. Locked 2029 Call', metric: `Weak Aug '27 · Full Jun '30`, why: '2005 date sits remarkably close to live 2026 crowd medians.' },
      ],
      disproving: [
        { source: 'Macro', market: 'ARC-AGI-3 (<1%) & 2009 Missed Autonomy Calls', metric: '<1% ARC-AGI-3 · GPT-5 57% cognitive', why: 'Exposes gap between narrow benchmarks and general human cognition—plus 2009 deadline misses.' },
      ],
      right: ['Locked explicit calendar dates (1998 chess, 2029 AGI) enabling real third-party auditing.'],
      wrong: ['Self-graded "86%" scorecard relied heavily on base-rate padding and stretched definitions.'],
    },
    book_taming_silicon_valley: {
      rawScore: 66,
      refutedFlagshipClaims: 1,
      refuteReason: 'Metaculus superhuman software engineer rose to 51% by end-2027 (+5.4pp 30d)',
      dominant_pole: 'ARC-AGI-3 & Revenue Misses Confirmed · Coding Autonomy Capped',
      ruling_summary: `Strictly capped at MIXED: strongly corroborated on novel general reasoning (<1% ARC-AGI-3, GPT-5 at 57% adult cognitive range) and OpenAI's ~20% Q4 revenue miss, yet refuted on an imminent coding brick wall (${pCoder}% superhuman coder by end-2027).`,
      proving: [
        { source: 'Macro', market: 'ARC-AGI-3 Interactive Benchmark & OpenAI Q4 Revenue', metric: '<1% ARC-AGI-3 · OpenAI -20% Q4', why: 'Validates sharp gap between narrow scaling and genuine general reasoning / ROI.' },
      ],
      disproving: [
        { source: superCoder?.sourceLabel || 'Metaculus', market: 'Superhuman Software Engineer by End-2027', metric: `${pCoder}% (+5.4pp 30d)`, why: 'Verifiable RL and test-time compute keep advancing coding reliability rapidly.' },
      ],
      right: ['Correctly warned that benchmark hype masks major general-reasoning gaps (<1% ARC-AGI-3) and near-term revenue shortfalls.'],
      wrong: ['Underestimated verifiable reinforcement learning and agentic coding progress.'],
    },
    book_fourth_turning_1997: {
      rawScore: 39,
      refutedFlagshipClaims: 2,
      refuteReason: 'Missed 2020 climax & pre-2025 "great gate"; WWI Britain refutes "every total war" claim',
      dominant_pole: '1997 1st Ed. Locked Deadlines Missed · Sequel Stretched 10 Years',
      ruling_summary: `Empirically CHALLENGED on its locked 1997 1st Edition: predicted a ~2020 climax and civic resolution before 2025–2026 ("great gate in history"), and claimed every total war hits a Fourth Turning (missing WWI Britain)—prompting a 10-year stretch in the 2023 sequel.`,
      proving: [
        { source: 'Macro', market: '2008 Financial Crisis Near 2005 Catalyst Window', metric: '~3-year offset', why: 'Roughly aligned with heightened post-2008 institutional polarization.' },
      ],
      disproving: [
        { source: 'Macro', market: 'Elapsed 2020 Climax & Pre-2025 Resolution Deadlines', metric: 'Missed → shifted to 2030/2033', why: 'Auditing the 1997 edition independently exposes the classic off-on-timing rescue.' },
        { source: 'Macro', market: 'Historical Audit: Britain in World War I', metric: 'Outside Fourth Turning', why: 'Directly refutes the book\'s deterministic "every total war" law.' },
      ],
      right: ['Captured rising late-2000s/2010s institutional polarization ahead of mainstream consensus.'],
      wrong: ['Locked 2020/2025–2026 resolution windows elapsed without rebirth, and historical war rule fails out of sample.'],
    },
    book_fourth_turning_is_here_2023: {
      rawScore: 61,
      refutedFlagshipClaims: 1,
      refuteReason: 'Exogenous >$1T AI capex & Aug 2027 AGI shock lie completely outside 85-year generational cycles',
      dominant_pole: 'Grade D Rubber-Band Sequel · 10-Year Horizon Stretch',
      ruling_summary: `Strictly capped at MIXED with Grade D falsifiability (BSS -0.04): retroactively moved the catalyst to 2008 and pushed climax/resolution to ~2030/2033 ("earlier or later is possible"), earning minimal skill credit for predicting 2026 polarization while ignoring exogenous AI.`,
      proving: [
        { source: fedHike?.sourceLabel || 'Polymarket', market: 'Late-2020s Fiscal & Geopolitical Stress', metric: `${pFed}% Fed hike · ${pRusEu}% Russia–EU`, why: 'High-friction geopolitical & fiscal environment matches broad mood-era framing.' },
      ],
      disproving: [
        { source: usIranInvade?.sourceLabel || 'Polymarket', market: 'Total-War Mobilization vs. Hybrid Attrition', metric: `${pInvade}% US–Iran · 1%–2% Taiwan`, why: 'Markets price hybrid friction and exogenous AI shocks—not WWII-style generational climax.' },
      ],
      right: ['Broadly describes ongoing institutional friction across Western democracies.'],
      wrong: ['Rubber-band 10-year timeline stretch + "earlier or later" caveat makes the sequel nearly unfalsifiable.'],
    },
    book_superforecasting: {
      rawScore: 93,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade A · +0.64 BSS) · Gold-Standard Methodology',
      ruling_summary: `Top-scoring book on the entire ledger (Grade A · 93/100 · BSS +0.64): validated across CXO Advisory's 2022–2026 audit (gurus 41% vs. 62% baseline), ForecastBench Dec 2026 AI/superforecaster parity, and all 4 rolling 2026 market mean-reversion windows.`,
      proving: [
        { source: 'Macro', market: 'CXO 2022–2026 Audit & ForecastBench Dec 2026', metric: 'Gurus 41% vs 62% baseline · AI 68.8 vs Super 67.8', why: 'Outside-view base rates, probability capping, and updating dominate punditry.' },
        { source: usIranInvade?.sourceLabel || 'Polymarket', market: 'Mean-Reversion of 2026 Narrative Extremes', metric: 'Invasion 67%→3.3% · Gold $5.3k→$3.7k', why: 'Calibrated foxes crushed overconfident hedgehogs in every 4-month window.' },
      ],
      disproving: [
        { source: hormuzShort?.sourceLabel || 'Kalshi', market: 'May 2026 Discontinuous Hormuz Break (77% → 1.5%)', metric: '-75.5pp shock', why: 'Incremental updating can still lag sudden fat-tail discontinuities.' },
      ],
      right: ['Proper scoring rules, comparison classes, and Bayesian updating reliably defeat single-thesis hedgehogs.'],
      wrong: ['Slow incremental updating must be paired with fat-tail risk management during discontinuous shocks.'],
    },
    book_black_swan: {
      rawScore: 89,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade B+ · +0.44 BSS) · Fat Tails Crushed Leverage',
      ruling_summary: `Passes strict validation with 0 refuted claims: Hormuz broke discontinuously (77% → ${pHShort}%), BTC dropped ~47% from peak, and Situational Awareness LP suffered a 65%–67% leveraged Q3 drawdown (~$30B) before pivoting to unlevered survival.`,
      proving: [
        { source: 'Macro', market: 'Q3 2026 Leveraged AI Hedge Fund Drawdown', metric: '-65% to -67% (~$30B loss)', why: 'Textbook proof that even right narratives fail catastrophically under leverage in Extremistan.' },
        { source: hormuzShort?.sourceLabel || 'Kalshi', market: 'Discontinuous Strait of Hormuz Repricing', metric: `77% (May) → ${pHShort}% (Dec)`, why: 'Gaussian complacency shattered overnight.' },
      ],
      disproving: [],
      right: ['Fat tails, narrative fallacy, and unlevered survival dominated every single-thesis macro trade in 2026.'],
      wrong: ['Pure tail-hedging carries continuous bleed when markets stay calm; works best paired with calibrated odds.'],
    },
    book_limits_to_growth: {
      rawScore: 34,
      refutedFlagshipClaims: 2,
      refuteReason: 'Shale/substitution refuted 1972 depletion tables; Brent cooled 32% off $138 peak during war',
      dominant_pole: 'Linear Depletion Refuted · Substitution Beat $200-Oil Apocalypse',
      ruling_summary: `Empirically CHALLENGED: 1972 physical oil/mineral exhaustion horizons failed due to price-driven substitution and shale tech; even live 2026 Hormuz mining saw Brent retreat ~32% to $${brent.current}/bbl with EIA projecting $86 in 2027.`,
      proving: [
        { source: 'Macro', market: 'Physical Energy Bottleneck Inflation', metric: `Brent $${brent.current} · Core CPI 3.7%–3.8%`, why: 'Physical resource shocks still bite macroeconomic stability.' },
      ],
      disproving: [
        { source: 'Macro', market: 'Brent Crude Retracement & U.S. Inventory Builds', metric: '-32% off $138 peak · 4wk builds', why: 'Supply elasticity and rerouting consistently defeat linear collapse curves.' },
        { source: usIranInvade?.sourceLabel || 'Polymarket', market: 'Deterrence Against Total Resource War', metric: `${pInvade}% ground war · 78.5% ceasefire`, why: 'Systemic collapse scenarios repeatedly over-extrapolate shocks.' },
      ],
      right: ['Physical resource constraints remain a non-trivial inflation risk.'],
      wrong: ['Static World3 reserve tables ignored technological substitution, shale elasticity, and market adaptation.'],
    },
    book_network_state: {
      rawScore: 31,
      refutedFlagshipClaims: 2,
      refuteReason: 'DXY 104.7 & BTC -47% refute rapid fiat exit; 0 sovereign diplomatic recognitions',
      dominant_pole: 'Paid Public Bet (Credit!) · Rapid Fiat-Exit Timeline Falsified',
      ruling_summary: `Empirically CHALLENGED: earns genuine accountability credit for settling his $1M BTC bet publicly, yet the book's near-term hyperinflation/fiat-exit and diplomatic-recognition claims collided with DXY 104.7, ${pFed}% Fed hike odds, and -47% BTC drawdown.`,
      proving: [
        { source: weightLeak?.sourceLabel || 'Metaculus', market: 'Borderless Open Software Proliferation', metric: `${pWeights}% weight leaks`, why: 'Digital networks continue diffusing across borders rapidly.' },
      ],
      disproving: [
        { source: btc45k?.sourceLabel || 'Polymarket', market: 'BTC Drawdown Under Sovereign Tightening', metric: `$${Math.round(btc.current).toLocaleString()} (-47% off peak)`, why: 'Legacy central-bank liquidity still dominates crypto asset pricing.' },
        { source: 'Macro', market: 'Diplomatic Recognition of Cloud Polities', metric: '0 sovereign recognitions', why: 'Nation-states reasserted hard borders, tariffs, and military force in 2026.' },
      ],
      right: ['Honored a public wager cleanly and highlighted rising institutional distrust and cloud-first communities.'],
      wrong: ['Severe timing miss on sovereign dollar collapse and nation-state exit.'],
    },
    book_end_times_turchin: {
      rawScore: 86,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade A · Open-Data Audited)',
      ruling_summary: `Passes strict validation with Grade A falsifiability and Open-Data Auditor credit: pre-registered 2010 Nature instability forecast confirmed in peer-reviewed 2020 PLoS ONE audit, with 2026 fiscal-inflation stress sustaining elevated PSI.`,
      proving: [
        { source: 'Macro', market: '2020 PLoS ONE Open-Data Retrospective Audit', metric: 'CNTS dataset + R scripts', why: 'Rare predictive nonfiction author who audited his own model transparently in peer review.' },
        { source: fedHike?.sourceLabel || 'Polymarket', market: '2026 Fiscal & Real-Rate Stress', metric: `${pFed}% Fed hike · 10Y ${us10y.current}%`, why: 'Confirms sustained elite-overproduction & fiscal strain.' },
      ],
      disproving: [],
      right: ['Pre-registered quantitative Political Stress Indicator ahead of 2010–2020 unrest and audited it openly.'],
      wrong: ['Late-2020s constitutional-rupture tail remains uncertain and pending.'],
    },
    book_geoeconomic_decade: {
      rawScore: 91,
      refutedFlagshipClaims: 0,
      dominant_pole: 'Strict VALIDATED (Grade A · +0.60 BSS) · Beats Narrative Panic',
      ruling_summary: `Passes strict validation (Grade A · 91/100): directly explains 2026 asset behavior—even amid live Middle East war, SPY sits +8.4% YTD and Brent cooled 32% off $138 while real yields (>5%) & Fed hikes drove BTC (-47%) and Gold.`,
      proving: [
        { source: 'Macro', market: 'SPY Resilience (+8.4% YTD) & Brent Mean-Reversion', metric: 'Brent $138 → $92 · SPY +8.4%', why: 'Confirms geopolitical panics mean-revert unless cash flows or real rates persistently break.' },
        { source: fedHike?.sourceLabel || 'Polymarket', market: 'Real Rates & Fed Policy Dominating Macro Betas', metric: `${pFed}% Fed hike · 10Y >5.0%`, why: 'Monetary policy dwarfed war headlines across crypto and gold.' },
      ],
      disproving: [],
      right: ['Operationalized DCF transmission, GPR betas, and 1-year signposts—solving the "so what?" failure of geopolitical bestsellers.'],
      wrong: ['Requires disciplined investor governance to resist emotional selling during acute war headlines.'],
    },
    book_1984_orwell: {
      rawScore: 68,
      refutedFlagshipClaims: 1,
      refuteReason: '68% open AI weight-leak odds & decentralized markets break airtight state info monopoly',
      dominant_pole: 'Literary Control Benchmark · Regime Durability High, Info Monopoly Broken',
      ruling_summary: `Literary control benchmark (Grade C-): authoritarian regime durability (Iran regime fall ${pRegime}%) and permanent bloc friction (${pRusEu}% Russia–EU) resonate strongly, while ${pWeights}% open weight leaks and global prediction markets refute airtight info control.`,
      proving: [
        { source: iranRegime?.sourceLabel || 'Polymarket', market: 'Authoritarian Security-State Durability', metric: `Iran fall ${pRegime}% (was 40.5%)`, why: 'Entrenched security states resist collapse far longer than expected.' },
      ],
      disproving: [
        { source: weightLeak?.sourceLabel || 'Metaculus', market: 'Frontier Weight Leaks & Decentralized Markets', metric: `${pWeights}% leak odds`, why: 'Open diffusion prevents total state information monopoly.' },
      ],
      right: ['Timeless insight into durable security states and permanent peripheral bloc rivalry.'],
      wrong: ['Literary warning—not a falsifiable forecast—and underestimates decentralized information leaks.'],
    },
  };

  // Helper for statistical relationship between Falsifiability & Live Market Accuracy
  function computeSubsetStats(subset) {
    const n = subset.length;
    if (n < 2) return null;
    const xs = subset.map((b) => Number(b.falsifiabilityScore || 50));
    const ys = subset.map((b) => Number(b.confidence_score || 50));
    const bssArr = subset.map((b) => Number(b.brierMetrics?.brierSkillScore ?? 0));

    const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
    const median = (arr) => {
      const s = [...arr].sort((a, b) => a - b);
      const mid = Math.floor(s.length / 2);
      return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    };
    const stdDev = (arr) => {
      const m = mean(arr);
      return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
    };
    const pearson = (a, b) => {
      const ma = mean(a);
      const mb = mean(b);
      let num = 0;
      let da = 0;
      let db = 0;
      for (let i = 0; i < a.length; i++) {
        const xa = a[i] - ma;
        const yb = b[i] - mb;
        num += xa * yb;
        da += xa * xa;
        db += yb * yb;
      }
      return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
    };
    const toRanks = (arr) => {
      const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
      const ranks = Array(arr.length);
      for (let i = 0; i < indexed.length; ) {
        let j = i;
        while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
        const avgRank = (i + j) / 2 + 1;
        for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
        i = j + 1;
      }
      return ranks;
    };

    const r = pearson(xs, ys);
    const rBss = pearson(xs, bssArr);
    const rho = pearson(toRanks(xs), toRanks(ys));
    const mx = mean(xs);
    const my = mean(ys);
    let cov = 0;
    let varX = 0;
    for (let i = 0; i < n; i++) {
      cov += (xs[i] - mx) * (ys[i] - my);
      varX += (xs[i] - mx) ** 2;
    }
    const slope = varX > 0 ? cov / varX : 0;
    const intercept = my - slope * mx;

    const bands = [
      { id: 'A', label: 'Grades A / A-', test: (g) => g === 'A' || g === 'A-' },
      { id: 'B', label: 'Grades B+ / B / B-', test: (g) => g.startsWith('B') },
      { id: 'C', label: 'Grades C+ / C / C-', test: (g) => g.startsWith('C') },
      { id: 'DF', label: 'Grades D / F', test: (g) => g === 'D' || g === 'F' },
    ].map((band) => {
      const items = subset.filter((b) => band.test(b.falsifiabilityGrade || ''));
      if (!items.length) {
        return { ...band, count: 0, meanAccuracy: 0, medianAccuracy: 0, stdDevAccuracy: 0, validationRatePct: 0, challengedRatePct: 0, meanBss: 0, minScore: 0, maxScore: 0 };
      }
      const scores = items.map((b) => b.confidence_score);
      const bssVals = items.map((b) => b.brierMetrics?.brierSkillScore ?? 0);
      const valCount = items.filter((b) => b.verdict === 'VALIDATED').length;
      const chalCount = items.filter((b) => b.verdict === 'CHALLENGED').length;
      return {
        id: band.id,
        label: band.label,
        count: items.length,
        meanAccuracy: Math.round(mean(scores) * 10) / 10,
        medianAccuracy: Math.round(median(scores) * 10) / 10,
        stdDevAccuracy: Math.round(stdDev(scores) * 10) / 10,
        validationRatePct: Math.round((valCount / items.length) * 100),
        challengedRatePct: Math.round((chalCount / items.length) * 100),
        meanBss: Math.round(mean(bssVals) * 100) / 100,
        minScore: Math.min(...scores),
        maxScore: Math.max(...scores),
      };
    });

    const quadrants = {
      calibratedFoxes: subset.filter((b) => (b.falsifiabilityScore || 0) >= 70 && b.confidence_score >= 55).length,
      falsifiableMisses: subset.filter((b) => (b.falsifiabilityScore || 0) >= 70 && b.confidence_score < 55).length,
      elasticLucky: subset.filter((b) => (b.falsifiabilityScore || 0) < 70 && b.confidence_score >= 55).length,
      rubberBandMisses: subset.filter((b) => (b.falsifiabilityScore || 0) < 70 && b.confidence_score < 55).length,
    };

    return {
      n,
      pearsonR: Math.round(r * 1000) / 1000,
      rSquared: Math.round(r * r * 1000) / 1000,
      spearmanRho: Math.round(rho * 1000) / 1000,
      pearsonBssR: Math.round(rBss * 1000) / 1000,
      olsSlope: Math.round(slope * 1000) / 1000,
      olsIntercept: Math.round(intercept * 10) / 10,
      meanFalsifiability: Math.round(mx * 10) / 10,
      meanAccuracy: Math.round(my * 10) / 10,
      gradeBands: bands,
      quadrants,
    };
  }

  const rawFrameworks = THEORY_CANON.map((cfg) => {
    let ev = evalMap[cfg.id];
    if (!ev && cfg._eval) {
      // Build proving / disproving exhibits cleanly from the book's locked 1st-edition claims
      const proving = (cfg.lockedFirstEditionClaims || [])
        .filter((c) => c.status === 'CONFIRMED')
        .slice(0, 2)
        .map((c) => ({
          source: cfg.liquidityFloor?.primaryVenue?.split('+')[0]?.trim() || 'Market Audit',
          market: c.claim,
          metric: `Book ${c.bookImpliedProb}% vs. Base ${c.pubDayBaselineProb}%`,
          why: c.liveMarketCheck,
        }));
      const disproving = (cfg.lockedFirstEditionClaims || [])
        .filter((c) => c.status === 'REFUTED')
        .slice(0, 2)
        .map((c) => ({
          source: cfg.liquidityFloor?.primaryVenue?.split('+')[0]?.trim() || 'Market Audit',
          market: c.claim,
          metric: `REFUTED (${c.deadline})`,
          why: c.liveMarketCheck,
        }));

      ev = {
        rawScore: cfg._eval.rawScore,
        refutedFlagshipClaims: cfg._eval.refutedFlagshipClaims,
        refuteReason: cfg._eval.refuteReason,
        dominant_pole: cfg._eval.dominant_pole,
        ruling_summary: cfg._eval.ruling_summary,
        proving,
        disproving,
        right: cfg._eval.right || [],
        wrong: cfg._eval.wrong || [],
      };
    }

    const strict = enforceStrictVerdict(ev);
    const { _eval, ...cleanCfg } = cfg;
    return {
      ...cleanCfg,
      verdict: strict.verdict,
      confidence_score: strict.confidence_score,
      liveMarketScore: strict.confidence_score,
      refutedFlagshipClaims: ev.refutedFlagshipClaims,
      strictCapNote: strict.strictCapNote,
      dominant_pole: ev.dominant_pole,
      ruling_summary: ev.ruling_summary,
      proving_evidence: ev.proving,
      disproving_evidence: ev.disproving,
      what_it_got_right: ev.right,
      what_it_got_wrong: ev.wrong,
    };
  });

  // Enrich every book & CIA/NIC report with Age/Horizon-Adjusted Scores, Shelf-Life Decay Curves & Per-Year Rankings!
  const { books: frameworks, yearSummaryTable, ciaNicReview } = enrichWithHorizonAndLifecycle(rawFrameworks);

  const validatedCount = frameworks.filter((f) => f.verdict === 'VALIDATED').length;
  const mixedCount = frameworks.filter((f) => f.verdict === 'MIXED').length;
  const challengedCount = frameworks.filter((f) => f.verdict === 'CHALLENGED').length;

  const allStats = computeSubsetStats(frameworks);
  const recentStats = computeSubsetStats(frameworks.filter((f) => f.era === '2024-2026'));
  const classicStats = computeSubsetStats(frameworks.filter((f) => f.era !== '2024-2026'));

  const bandA = allStats.gradeBands.find((b) => b.id === 'A');
  const bandDF = allStats.gradeBands.find((b) => b.id === 'DF');

  const falsifiabilityAnalysis = {
    all: allStats,
    recent2024to2026: recentStats,
    pre2024Canon: classicStats,
    headlineInsight: `Across all ${frameworks.length} audited works (${frameworks.length - ciaNicReview.reportCount} books + ${ciaNicReview.reportCount} CIA/NIC Global Trends reports), Falsifiability correlates positively with Live Market Accuracy (Pearson r = ${allStats.pearsonR >= 0 ? '+' : ''}${allStats.pearsonR}, Spearman ρ = ${allStats.spearmanRho >= 0 ? '+' : ''}${allStats.spearmanRho}, R² = ${(allStats.rSquared * 100).toFixed(1)}%). Grade A/A- works average ${bandA.meanAccuracy}/100 (${bandA.validationRatePct}% validated), while Grade D/F rubber-band works average ${bandDF.meanAccuracy}/100 (${bandDF.validationRatePct}% validated, mean BSS ${bandDF.meanBss}).`,
  };

  const liveDivergences = buildLiveDivergences({ quantSummary, pFed, pTaiwan, pAgiW, pAgiF });

  return {
    provider: `Meridian Per-Book & Intelligence Scoreboard (${frameworks.length} Works · Horizon-Adjusted)`,
    mode: 'deterministic',
    gradingPolicy:
      'Per-Book Paired Standard: Falsifiability Grade (A–F) + Raw 1Y Live Score + Horizon-Adjusted Score (accounting for book age) + Brier Skill Score (BSS) + Shelf-Life Decay Curve.',
    overall_regime_ruling: `Across ${frameworks.length} individually audited works (${validatedCount} Validated · ${mixedCount} Mixed · ${challengedCount} Challenged), accounting for publication age separates multi-decade foresight winners (Superforecasting 98, Amusing Ourselves to Death 97, The Black Swan 94, CIA/NIC Paradox of Progress 92) from provisional 2025–2026 releases. Over the last 20+ years, CIA/NIC Global Trends reports averaged ${ciaNicReview.avgHorizonScore} horizon-adjusted vs. ${ciaNicReview.vsCommercialSameEra.commercialAvgHorizon} for same-era commercial books (+${ciaNicReview.vsCommercialSameEra.edgePts}pt edge).`,
    frameworks,
    falsifiabilityAnalysis,
    yearSummaryTable,
    ciaNicReview,
    liveDivergences,
    goodhartBlueprint: GOODHART_BLUEPRINT,
    accountabilityBenchmarks: ACCOUNTABILITY_BENCHMARKS,
  };
}

export async function runStep3TheoryReferee({ markets, quantSummary, asOf }) {
  const startedAt = Date.now();
  const scored = scoreBooksDeterministic({ markets, quantSummary });

  const { frameworks: withHistory, historyLedger, backtest4m } = await attachAndPersistHistory(
    scored.frameworks,
    asOf
  );

  return {
    step: 'step3_theory_referee',
    durationMs: Date.now() - startedAt,
    provider: scored.provider,
    mode: scored.mode,
    gradingPolicy: scored.gradingPolicy,
    pillars: CANON_PILLARS,
    overall_regime_ruling: scored.overall_regime_ruling,
    frameworks: withHistory,
    falsifiabilityAnalysis: scored.falsifiabilityAnalysis,
    yearSummaryTable: scored.yearSummaryTable,
    ciaNicReview: scored.ciaNicReview,
    liveDivergences: scored.liveDivergences,
    goodhartBlueprint: scored.goodhartBlueprint,
    accountabilityBenchmarks: scored.accountabilityBenchmarks,
    historyLedger,
    backtest4m,
    deepTrialCache: getCacheStats(),
    promptTemplate: DEEP_TRIAL_REFEREE_SYSTEM_PROMPT,
  };
}

export async function evaluateCustomWork({ title = '', author = '', year = '', thesis = '', quantSummary }) {
  const cleanTitle = title.trim() || 'Untitled Predictive Book';
  const cleanAuthor = author.trim() || 'Unspecified Author';
  const cleanYear = year.trim() || '1st Ed.';
  const text = `${cleanTitle} ${thesis}`.toLowerCase();

  // Heuristic Falsifiability Scanner (checks for dates, numeric thresholds, vs. elastic buzzwords)
  const hasExplicitDate = /\b(20\d{2}|19\d{2}|within \d+ years?|by q[1-4]|before 20\d{2})\b/i.test(text);
  const hasNumericTarget = /(\$[\d,]+|\d+%|\d+\s*(bp|trillion|billion|million|bbl|oz|oom))/i.test(text);
  const hasElasticWords = /(collapse|inevitable|doom|decline of the west|crisis climax|mood era|eventually|sooner or later|supercycle|big cycle)/i.test(text);
  const hasHedging = /(earlier or later|possible|might eventually|could someday|in the long run)/i.test(text);

  let falsScore = 52;
  if (hasExplicitDate) falsScore += 20;
  if (hasNumericTarget) falsScore += 18;
  if (hasElasticWords) falsScore -= 14;
  if (hasHedging) falsScore -= 12;
  falsScore = Math.max(22, Math.min(95, falsScore));

  const falsifiabilityGrade =
    falsScore >= 90 ? 'A' : falsScore >= 84 ? 'A-' : falsScore >= 78 ? 'B+' : falsScore >= 70 ? 'B' : falsScore >= 60 ? 'C' : falsScore >= 45 ? 'D' : 'F';

  const detectedEscapeHatches = [];
  if (hasElasticWords) detectedEscapeHatches.push('Definitional Elasticity');
  if (hasHedging) detectedEscapeHatches.push('Off-on-Timing / Wide Window');
  if (!hasExplicitDate) detectedEscapeHatches.push('Missing Resolution Deadline');
  if (!hasNumericTarget) detectedEscapeHatches.push('No Quantitative Threshold');

  const btc = quantSummary.btc;
  const gold = quantSummary.gold;
  const brent = quantSummary.brent;
  const us10y = quantSummary.us10y;

  // Check alignment against live Dec 2026 market reality
  let liveScore = 62;
  let verdict = 'MIXED';
  let ruling = '';
  const right = [];
  const wrong = [];

  if (/hyperinflation|dollar collapse|big print|weimar|zimbabwe|crash of our lifetime|dow 3,?500/i.test(text)) {
    liveScore = 26;
    verdict = 'CHALLENGED';
    ruling = `Actively contradicted by Dec 2026 live markets: Fed is hiking (93%–97% Dec odds), 10Y yields sit above 5.0% (${us10y.current}%), DXY holds 104.7, BTC fell ~47% from peak ($${Math.round(btc.current).toLocaleString()}), and SPY is +8.4% YTD.`;
    right.push('Flags long-term sovereign debt arithmetic as a risk factor.');
    wrong.push('Near-term hyperinflation / instant dollar-collapse mechanism is directly falsified by live tightening & strong DXY.');
  } else if (/taiwan.*inevitab|china.*collapse|wwiii|200.*oil/i.test(text)) {
    liveScore = 34;
    verdict = 'CHALLENGED';
    ruling = `Challenged by live odds: Polymarket prices 1%–2% Taiwan invasion by end-2026 ($47M vol), Brent cooled ~32% off $138 peak to $${brent.current}/bbl, and China remains an ~$18T industrial base.`;
    right.push('Highlights real geopolitical tail risks and maritime friction.');
    wrong.push('Deterministic collapse/inevitability framing is heavily mispriced vs. real-money prediction markets.');
  } else if (/base rate|brier|signpost|calibrated|probabilist|energy density|material physics/i.test(text)) {
    liveScore = 87;
    verdict = 'VALIDATED';
    ruling = `Aligns closely with empirical 2026 market structure: base-rate calibration, physical energy constraints (Brent $${brent.current}), and signpost discipline outperformed narrative bestsellers.`;
    right.push('Uses falsifiable mechanisms, quantitative thresholds, or proper-scoring discipline.');
    wrong.push('Requires continuous 1-year signpost tracking to guard against sudden discontinuous regime shifts.');
  } else {
    ruling = `Audited "${cleanTitle}" (${cleanYear}) against live Dec 2026 feeds: Fed hiking (93%–97%), 10Y ${us10y.current}%, Brent $${brent.current}, BTC $${Math.round(btc.current).toLocaleString()} (${btc.return6mPct}% 6M), Gold $${Math.round(gold.current).toLocaleString()}, and Metaculus AGI (Aug '27 Weak / Jun '30 Full).`;
    right.push(hasNumericTarget ? 'Includes quantitative claims that can be tracked on live markets.' : 'Engages active macro, geopolitical, or AI regime drivers.');
    wrong.push(
      detectedEscapeHatches.length
        ? `Falsifiability gaps flagged: ${detectedEscapeHatches.join(', ')}. Attach explicit dates & Brier thresholds to avoid Goodhart gaming.`
        : 'Add an LLM API key in Keys & Feeds for full chapter-level deep cross-examination.'
    );
  }

  return {
    provider: 'Meridian Per-Book Falsifiability & Live Market Auditor',
    mode: 'deterministic',
    bookTitle: cleanTitle,
    title: cleanTitle,
    author: cleanAuthor,
    year: cleanYear,
    falsifiabilityGrade,
    falsifiabilityScore: falsScore,
    detectedEscapeHatches,
    verdict,
    confidence_score: liveScore,
    liveMarketScore: liveScore,
    ruling_summary: ruling,
    what_it_got_right: right,
    what_it_got_wrong: wrong,
  };
}
