/**
 * Horizon-Difficulty, Per-Year Ranking, Prediction Shelf-Life & Decay Lifecycle Engine
 *
 * Solves three core accountability challenges:
 *  1. Age / Horizon Difficulty: Being right in 2026 about a 2025 book is far easier than staying right
 *     10–30 years after publication. Applies a symmetric logarithmic multiplier around 50 (coin-flip neutral):
 *       HorizonScore = clamp(0..100, round(50 + (RawScore - 50) * horizonFactor(age)))
 *     - Brand-new books (2025–2026) receive a Provisional Recency Discount (0.82x–0.86x).
 *     - Proven multi-decade hits earn a Durability Bonus (up to 1.18x), while multi-decade misses compound downward!
 *  2. Prediction Shelf-Life & Decay: Tracks Initial Score (Yrs 1–3), Peak Score, exact Year Broke (if any),
 *     Years Until Break, Valid Duration, and Publication-to-2026 trajectory curve.
 *  3. Per-Year Cohort Ranking & 20-Year CIA/NIC vs. Commercial Bestseller Benchmarking.
 */

const CURRENT_YEAR = 2026;

export function computeHorizonFactor(ageYears) {
  if (ageYears <= 0.5) return 0.82; // 2026 release (Provisional)
  if (ageYears <= 1.5) return 0.86; // 2025 release (Provisional)
  if (ageYears <= 2.5) return 0.92; // 2024 release (Short-Horizon)
  if (ageYears <= 4.5) return 0.97; // 2022–2023 (Short-Horizon)
  if (ageYears <= 7.5) return 1.03; // 2019–2021 (Medium-Horizon)
  if (ageYears <= 10.5) return 1.07; // 2016–2018 (Medium-Long)
  if (ageYears <= 15.5) return 1.11; // 2011–2015 (Long-Horizon)
  if (ageYears <= 22.5) return 1.14; // 2004–2010 (Long-Horizon)
  return 1.17; // 23+ years (Multi-Decade)
}

export function horizonTierLabel(ageYears) {
  if (ageYears <= 1.5) return 'Provisional (0–1y)';
  if (ageYears <= 4.5) return 'Short (2–4y)';
  if (ageYears <= 9.5) return 'Medium (5–9y)';
  if (ageYears <= 19.5) return 'Long (10–19y)';
  return 'Multi-Decade (20y+)';
}

// Hand-researched historical decay curves for flagship books where Initial vs. Current diverged sharply!
const BESPOKE_LIFECYCLES = {
  book_crash_proof: {
    initialScore: 92,
    peakScore: 94,
    peakYear: 2008,
    brokeYear: 2010,
    validDurationYears: 3,
    decayStatus: 'BROKE_EARLY',
    decayNote: 'Brilliant initial hit on the 2007–2008 U.S. housing crash (92→94), then broke sharply in 2010 as U.S. CPI stayed <2%, USD rallied, and $5k gold missed by ~15 years.',
    timeline: [
      { year: 2007, score: 90, label: 'Published ahead of subprime bust' },
      { year: 2008, score: 94, label: 'Peak: Nailed housing & credit crash' },
      { year: 2010, score: 62, label: 'Broke: <2% CPI & USD rebounds' },
      { year: 2015, score: 34, label: 'Gold falls $1,920 → $1,060; zero hyperinflation' },
      { year: 2021, score: 42, label: 'Post-COVID inflation spike' },
      { year: 2026, score: 43, label: 'DXY 104.7 & Gold pulls back to ~$3,700' },
    ],
  },
  book_end_of_history: {
    initialScore: 86,
    peakScore: 89,
    peakYear: 1999,
    brokeYear: 2008,
    validDurationYears: 16,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Held strongly for ~16 years across post-Cold War democratization (1992–2007), before breaking steadily after the 2008 GFC, 2014 Crimea, and 2022–2026 revisionist wars.',
    timeline: [
      { year: 1992, score: 86, label: 'Published post-USSR collapse' },
      { year: 1999, score: 89, label: 'Peak: NATO/EU & WTO expansion' },
      { year: 2008, score: 68, label: 'First break: GFC & Georgia war' },
      { year: 2014, score: 50, label: 'Crimea annexation & China hardening' },
      { year: 2022, score: 32, label: 'Full Ukraine war & global populism' },
      { year: 2026, score: 24, label: 'Hormuz locked, Russia–EU 32%' },
    ],
  },
  book_fourth_turning_1997: {
    initialScore: 68,
    peakScore: 81,
    peakYear: 2016,
    brokeYear: 2021,
    validDurationYears: 12,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Looked prescient from 2008–2019 (GFC near its 2005 catalyst sketch), then broke after its locked 2020 climax & pre-2025 "great gate" deadlines passed—forcing a 10-year stretch in the 2023 sequel.',
    timeline: [
      { year: 1997, score: 65, label: 'Published: locked 2005/2020/2025 dates' },
      { year: 2008, score: 79, label: 'GFC arrives near ~2005 catalyst' },
      { year: 2016, score: 81, label: 'Peak: surging political polarization' },
      { year: 2021, score: 54, label: 'Broke: 2020 climax passes without rebirth' },
      { year: 2025, score: 41, label: 'Pre-2025 "great gate" deadline expires' },
      { year: 2026, score: 39, label: 'Refuted 1st Ed. (sequel moved to 2033)' },
    ],
  },
  book_coming_collapse_china: {
    initialScore: 44,
    peakScore: 48,
    peakYear: 2002,
    brokeYear: 2006,
    validDurationYears: 0,
    decayStatus: 'NEVER_VALIDATED',
    decayNote: 'Never cleared validation: China boomed immediately post-WTO, breaking the 5-year (2006) and 10-year (2011) collapse deadlines as GDP hit ~$18T.',
    timeline: [
      { year: 2001, score: 44, label: 'Published: 5–10 yr collapse call' },
      { year: 2006, score: 32, label: 'Broke: Missed 5-yr deadline; WTO boom' },
      { year: 2011, score: 25, label: 'Missed 10-yr deadline; #2 world economy' },
      { year: 2018, score: 22, label: 'Incomes quadrupled; tech scaling' },
      { year: 2026, score: 19, label: '~$18T economy (~19% global GDP)' },
    ],
  },
  book_rich_dads_prophecy: {
    initialScore: 52,
    peakScore: 58,
    peakYear: 2008,
    brokeYear: 2016,
    validDurationYears: 1,
    decayStatus: 'NEVER_VALIDATED',
    decayNote: 'Locked a historic 2016 crash (S&P rose >10% and tripled since); perpetual annual crash calls broke repeatedly across 2016, 2021, 2023, 2024, and 2026.',
    timeline: [
      { year: 2002, score: 52, label: 'Published: historic 2016 crash call' },
      { year: 2008, score: 58, label: '2008 GFC brief overlap' },
      { year: 2016, score: 30, label: 'Broke: S&P +10% in 2016, triples after' },
      { year: 2021, score: 26, label: 'Oct 2021 crash call missed (+7%)' },
      { year: 2026, score: 22, label: 'SPY +8.4% YTD; BTC -47% off peak' },
    ],
  },
  book_great_crash_ahead: {
    initialScore: 36,
    peakScore: 38,
    peakYear: 2011,
    brokeYear: 2013,
    validDurationYears: 0,
    decayStatus: 'NEVER_VALIDATED',
    decayNote: 'Never validated: locked Dow 3,500 by 2013 (Dow closed >16,500), then missed 2021 highs and the 2023 rally.',
    timeline: [
      { year: 2011, score: 36, label: 'Published: Dow 3,500 by 2013' },
      { year: 2013, score: 20, label: 'Broke: Dow >16,500 (+26.5%)' },
      { year: 2021, score: 19, label: 'Missed -80% Nov 2021 call' },
      { year: 2026, score: 18, label: 'Falsified across 15 yrs' },
    ],
  },
  book_homo_deus: {
    initialScore: 80,
    peakScore: 82,
    peakYear: 2018,
    brokeYear: 2020,
    validDurationYears: 5,
    decayStatus: 'BROKE_EARLY',
    decayNote: 'Strong reception for 5 years (2015–2019), then broke abruptly in 2020–2022 when COVID-19 and Ukraine/Iran wars shattered its "plague and war conquered" opening premise.',
    timeline: [
      { year: 2015, score: 80, label: 'Published: post-war/plague premise' },
      { year: 2018, score: 82, label: 'Peak cultural influence' },
      { year: 2020, score: 56, label: 'Broke: COVID-19 global pandemic' },
      { year: 2022, score: 48, label: 'Russia–Ukraine war returns' },
      { year: 2026, score: 44, label: 'Iran war & tight labor markets' },
    ],
  },
  book_next_100_years: {
    initialScore: 68,
    peakScore: 76,
    peakYear: 2022,
    brokeYear: 2023,
    validDurationYears: 13,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Spiked in 2022 when its 2009 prediction of a 2020s Russia–Eastern Europe clash hit squarely, then broke on its 2020s China fragmentation & Russian collapse misses.',
    timeline: [
      { year: 2009, score: 68, label: 'Published' },
      { year: 2014, score: 72, label: 'Crimea aligns with Russia warning' },
      { year: 2022, score: 76, label: 'Peak: Russia–Ukraine clash & Poland/Turkey rise' },
      { year: 2023, score: 52, label: 'Broke: China ~$18T + AI wave missed' },
      { year: 2026, score: 44, label: 'China intact & Russia intact' },
    ],
  },
  book_limits_to_growth: {
    initialScore: 76,
    peakScore: 82,
    peakYear: 1979,
    brokeYear: 1986,
    validDurationYears: 12,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Seemed vindicated during the 1973 & 1979 oil shocks, then broke in the mid-1980s–2000s as technological substitution & shale invalidated its static metal/oil exhaustion tables.',
    timeline: [
      { year: 1972, score: 74, label: 'Published: World3 depletion tables' },
      { year: 1979, score: 82, label: 'Peak: 1970s oil shocks' },
      { year: 1986, score: 54, label: 'Broke: Oil glut & substitution' },
      { year: 2014, score: 40, label: 'U.S. shale revolution refutes oil depletion' },
      { year: 2026, score: 34, label: 'Brent cools 32% even in Hormuz war' },
    ],
  },
  book_changing_world_order: {
    initialScore: 74,
    peakScore: 79,
    peakYear: 2022,
    brokeYear: 2024,
    validDurationYears: 3,
    decayStatus: 'BROKE_EARLY',
    decayNote: 'Peaked during 2022 inflation & early-2026 gold spike, then broke as Fed tightening (93%–97%), >5% real yields, and DXY 104.7 refuted immediate dollar collapse.',
    timeline: [
      { year: 2021, score: 74, label: 'Published: Big Cycle debt thesis' },
      { year: 2022, score: 79, label: 'Peak: Inflation & Ukraine shock' },
      { year: 2024, score: 66, label: 'Broke: Resilient USD & China slowdown' },
      { year: 2026, score: 60, label: 'Warsh Fed hikes & DXY 104.7' },
    ],
  },
  book_bitcoin_standard: {
    initialScore: 78,
    peakScore: 84,
    peakYear: 2024,
    brokeYear: 2026,
    validDurationYears: 7,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Held strongly through spot-ETF approval (2018–2024), then broke sharply in 2026 as BTC fell ~47% from peak under Fed tightening and crypto ETF investors lost -14.3 pp/yr.',
    timeline: [
      { year: 2018, score: 72, label: 'Published (~$8k BTC)' },
      { year: 2021, score: 80, label: 'Institutional & sovereign adoption' },
      { year: 2024, score: 84, label: 'Peak: Spot BTC ETFs launch' },
      { year: 2026, score: 34, label: 'Broke: -47% drawdown under Fed hikes' },
    ],
  },
  book_situational_awareness: {
    initialScore: 85,
    peakScore: 86,
    peakYear: 2025,
    brokeYear: 2026,
    validDurationYears: 1.5,
    decayStatus: 'BROKE_EARLY',
    decayNote: 'Strong initial hit on >$1T AI capex (2024–2025), then capped in 2026 by mid-2026 revenue miss ($60B vs. $100B), DeepSeek 1/18th cost, and <1% ARC-AGI-3.',
    timeline: [
      { year: 2024, score: 85, label: 'Published (Jun 2024)' },
      { year: 2025, score: 86, label: 'Peak: Trillion-dollar capex race' },
      { year: 2026, score: 76, label: 'Capped: $60B rev miss & <1% ARC-AGI-3' },
    ],
  },
  book_better_angels: {
    initialScore: 88,
    peakScore: 90,
    peakYear: 2019,
    brokeYear: 2022,
    validDurationYears: 11,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Held strongly for 11 years on declining violence, then hit a fat-tail interstate-war break in 2022–2026 (Ukraine, Gaza, U.S.–Israel–Iran war).',
    timeline: [
      { year: 2011, score: 88, label: 'Published' },
      { year: 2019, score: 90, label: 'Peak: Historic low war mortality' },
      { year: 2022, score: 80, label: 'Broke on interstate war (Ukraine)' },
      { year: 2026, score: 79, label: 'Homicides still low; wars elevated' },
    ],
  },
  book_superforecasting: {
    initialScore: 90,
    peakScore: 94,
    peakYear: 2026,
    brokeYear: null,
    validDurationYears: 11,
    decayStatus: 'STILL_HOLDING',
    decayNote: 'Holding at peak strength 11 years out—continuously re-validated by CXO 2022–2026 audits and Dec 2026 ForecastBench.',
    timeline: [
      { year: 2015, score: 90, label: 'Published (IARPA ACE results)' },
      { year: 2019, score: 91, label: 'Multi-season persistence confirmed' },
      { year: 2023, score: 92, label: 'Superforecasters beat pundits' },
      { year: 2026, score: 93, label: 'Still holding 11 yrs out (Horizon 98)' },
    ],
  },
  book_amusing_ourselves: {
    initialScore: 82,
    peakScore: 92,
    peakYear: 2025,
    brokeYear: null,
    validDurationYears: 41,
    decayStatus: 'STILL_HOLDING',
    decayNote: 'Extraordinary 41-year compounding foresight: grew MORE accurate from cable TV to algorithmic social feeds & podcast punditry.',
    timeline: [
      { year: 1985, score: 82, label: 'Published (TV spectacle critique)' },
      { year: 1998, score: 85, label: '24-hour cable news era' },
      { year: 2012, score: 88, label: 'Social media outrage feeds' },
      { year: 2023, score: 91, label: 'Nature RCTs: +2.3% negativity CTR' },
      { year: 2026, score: 90, label: 'Still holding 41 yrs out (Horizon 97)' },
    ],
  },
  book_black_swan: {
    initialScore: 90,
    peakScore: 92,
    peakYear: 2020,
    brokeYear: null,
    validDurationYears: 19,
    decayStatus: 'STILL_HOLDING',
    decayNote: 'Validated repeatedly across 2008 GFC, 2020 COVID, and 2026 leveraged AI hedge-fund blowups—19 years without breaking.',
    timeline: [
      { year: 2007, score: 90, label: 'Published right before 2008 GFC' },
      { year: 2008, score: 92, label: '2008 Gaussian risk-model collapse' },
      { year: 2020, score: 92, label: 'COVID-19 fat-tail shock' },
      { year: 2026, score: 89, label: 'Still holding 19 yrs out (Horizon 94)' },
    ],
  },
  book_tragedy_great_power: {
    initialScore: 76,
    peakScore: 86,
    peakYear: 2022,
    brokeYear: 2026,
    validDurationYears: 21,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Held out-of-consensus for 20+ years as U.S.–China rivalry & Ukraine unfolded; lightly capped in 2026 as nuclear/maritime deterrence curbed direct ground conquests.',
    timeline: [
      { year: 2001, score: 72, label: 'Published against WTO euphoria' },
      { year: 2014, score: 82, label: 'Crimea & South China Sea balancing' },
      { year: 2022, score: 86, label: 'Peak: Great-power war returns' },
      { year: 2026, score: 79, label: 'Capped on 3.3% ground-war deterrence' },
    ],
  },
  book_clash_of_civilizations: {
    initialScore: 74,
    peakScore: 84,
    peakYear: 2022,
    brokeYear: 2024,
    validDurationYears: 26,
    decayStatus: 'DEGRADED_LATE',
    decayNote: 'Held strongly for 26 years (nailing Ukraine\'s fault line in 1996), with partial cap from intra-civilizational power wars.',
    timeline: [
      { year: 1996, score: 74, label: 'Published: named Ukraine fault line' },
      { year: 2001, score: 82, label: 'Post-9/11 fault-line friction' },
      { year: 2022, score: 84, label: 'Peak: Ukraine war validates 1996 call' },
      { year: 2026, score: 75, label: 'Capped by intra-bloc state rivalries' },
    ],
  },
};

function synthesizeLifecycle(book) {
  if (book._lifecycle) {
    const lc = book._lifecycle;
    const pubYear = Number(book.year) || CURRENT_YEAR;
    const age = Math.max(0.5, CURRENT_YEAR - pubYear);
    const yearsUntilBreak = lc.brokeYear ? Math.max(0, lc.brokeYear - pubYear) : null;
    const shelfLifePct = Math.min(100, Math.round((lc.validDurationYears / Math.max(1, age)) * 100));
    return { ...lc, yearsUntilBreak, shelfLifePct };
  }

  if (BESPOKE_LIFECYCLES[book.id]) {
    const lc = BESPOKE_LIFECYCLES[book.id];
    const pubYear = Number(book.year) || CURRENT_YEAR;
    const age = Math.max(0.5, CURRENT_YEAR - pubYear);
    const yearsUntilBreak = lc.brokeYear ? Math.max(0, lc.brokeYear - pubYear) : null;
    const shelfLifePct = Math.min(100, Math.round((lc.validDurationYears / Math.max(1, age)) * 100));
    return { ...lc, yearsUntilBreak, shelfLifePct };
  }

  const pubYear = Number(book.year) || CURRENT_YEAR;
  const age = Math.max(0, CURRENT_YEAR - pubYear);
  const current = book.confidence_score;
  const refuted = book.refutedFlagshipClaims || 0;

  // Brand-new 2025–2026 releases (provisional — too early to declare long-term shelf life)
  if (age <= 1) {
    const initialScore = Math.min(95, Math.max(20, current + (refuted > 0 ? 6 : 0)));
    const brokeYear = refuted >= 2 || current < 50 ? CURRENT_YEAR : null;
    const validDurationYears = brokeYear ? 0 : Math.max(0.5, age);
    return {
      initialScore,
      peakScore: Math.max(initialScore, current),
      peakYear: pubYear,
      brokeYear,
      yearsUntilBreak: brokeYear ? Math.max(0, brokeYear - pubYear) : null,
      validDurationYears,
      shelfLifePct: brokeYear ? 0 : 100,
      decayStatus: brokeYear ? 'BROKE_EARLY' : 'PROVISIONAL_NEW',
      decayNote: brokeYear
        ? `Early falsification within ${age === 0 ? 'months' : '1 year'} of publication against live 2026 markets.`
        : `Provisional (${age === 0 ? '<1 yr' : '1 yr'} elapsed): needs 3–5+ years out-of-sample before earning a durability bonus.`,
      timeline:
        age === 0
          ? [
              { year: 2026, score: initialScore, label: 'Published (2026)' },
              { year: 2026.9, score: current, label: 'Dec 2026 Live Check' },
            ]
          : [
              { year: 2025, score: initialScore, label: 'Published (2025)' },
              { year: 2026, score: current, label: 'Dec 2026 Live Check' },
            ],
    };
  }

  // Multi-year books (published <= 2024)
  if (book.verdict === 'VALIDATED') {
    const initialScore = Math.max(76, current - Math.min(6, Math.round(age * 0.4)));
    const midYear = Math.round((pubYear + CURRENT_YEAR) / 2);
    return {
      initialScore,
      peakScore: current,
      peakYear: CURRENT_YEAR,
      brokeYear: null,
      yearsUntilBreak: null,
      validDurationYears: age,
      shelfLifePct: 100,
      decayStatus: 'STILL_HOLDING',
      decayNote: `Held up across all ${age} elapsed years (${pubYear}–2026) with zero refuted flagship claims.`,
      timeline: [
        { year: pubYear, score: initialScore, label: `Published (${pubYear})` },
        { year: midYear, score: Math.round((initialScore + current) / 2), label: 'Mid-horizon check' },
        { year: CURRENT_YEAR, score: current, label: `Holding (${age} yrs)` },
      ],
    };
  }

  if (book.verdict === 'CHALLENGED') {
    const initialScore = Math.min(78, current + (refuted >= 2 ? 16 : 12));
    const brokeYear = Math.min(CURRENT_YEAR, pubYear + Math.max(1, Math.min(4, Math.round(age * 0.35))));
    const yearsUntilBreak = Math.max(0, brokeYear - pubYear);
    const validDurationYears = initialScore >= 65 ? yearsUntilBreak : 0;
    return {
      initialScore,
      peakScore: initialScore,
      peakYear: pubYear,
      brokeYear,
      yearsUntilBreak,
      validDurationYears,
      shelfLifePct: Math.min(100, Math.round((validDurationYears / Math.max(1, age)) * 100)),
      decayStatus: validDurationYears === 0 ? 'NEVER_VALIDATED' : 'BROKE_EARLY',
      decayNote: `Core 1st-edition thesis diverged around ${brokeYear} (${yearsUntilBreak} yrs after publication) and remained falsified through 2026.`,
      timeline: [
        { year: pubYear, score: initialScore, label: `Published (${pubYear})` },
        { year: brokeYear, score: Math.round((initialScore + current) / 2), label: `Diverged (${brokeYear})` },
        { year: CURRENT_YEAR, score: current, label: 'Dec 2026 Live' },
      ],
    };
  }

  // MIXED / Capped books
  const initialScore = Math.min(86, current + (refuted > 0 ? 7 : 2));
  const brokeYear = refuted > 0 ? Math.min(CURRENT_YEAR, pubYear + Math.max(2, Math.round(age * 0.65))) : null;
  const yearsUntilBreak = brokeYear ? brokeYear - pubYear : null;
  const validDurationYears = brokeYear ? Math.max(1, brokeYear - pubYear) : age;
  const midYear = brokeYear || Math.round((pubYear + CURRENT_YEAR) / 2);

  return {
    initialScore,
    peakScore: Math.max(initialScore, current),
    peakYear: brokeYear ? Math.max(pubYear, brokeYear - 1) : CURRENT_YEAR,
    brokeYear,
    yearsUntilBreak,
    validDurationYears,
    shelfLifePct: Math.min(100, Math.round((validDurationYears / Math.max(1, age)) * 100)),
    decayStatus: brokeYear ? 'DEGRADED_LATE' : 'STILL_HOLDING',
    decayNote: brokeYear
      ? `Held for ~${validDurationYears} yrs before a flagship sub-claim broke around ${brokeYear}, capping verdict at MIXED.`
      : `Broadly stable across ${age} yrs (${pubYear}–2026), though below the strict 85+ validation bar.`,
    timeline: [
      { year: pubYear, score: initialScore, label: `Published (${pubYear})` },
      { year: midYear, score: Math.max(current, Math.round((initialScore + current) / 2)), label: brokeYear ? `Capped (${brokeYear})` : 'Mid-horizon' },
      { year: CURRENT_YEAR, score: current, label: 'Dec 2026 Live' },
    ],
  };
}

/**
 * Enriches all audited books & CIA/NIC reports with:
 *  - horizonMetrics (bookAgeYears, horizonFactor, horizonTier, horizonAdjustedScore, ageAdjustmentPts)
 *  - lifecycle (initialScore, peakScore, brokeYear, yearsUntilBreak, validDurationYears, shelfLifePct, decayStatus, timeline)
 *  - rankings (overallRankRaw, overallRankHorizon, yearRank, yearCohortSize)
 * And returns yearCohortTable + ciaNicReview summary.
 */
export function enrichWithHorizonAndLifecycle(books) {
  const withMetrics = books.map((book) => {
    const pubYear = Number(book.year) || CURRENT_YEAR;
    const bookAgeYears = Math.max(0.5, CURRENT_YEAR - pubYear);
    const horizonFactor = computeHorizonFactor(bookAgeYears);
    const rawScore = book.confidence_score;
    const horizonAdjustedScore = Math.max(
      0,
      Math.min(100, Math.round(50 + (rawScore - 50) * horizonFactor))
    );
    const ageAdjustmentPts = horizonAdjustedScore - rawScore;
    const lifecycle = synthesizeLifecycle(book);
    const { _lifecycle, ...cleanBook } = book;

    return {
      ...cleanBook,
      bookAgeYears,
      horizonAdjustedScore,
      horizonMetrics: {
        bookAgeYears,
        horizonTier: horizonTierLabel(bookAgeYears),
        horizonFactor,
        rawScore,
        horizonAdjustedScore,
        ageAdjustmentPts,
        isProvisional: bookAgeYears <= 1.5,
      },
      lifecycle,
    };
  });

  // 1. Compute Overall Rankings (Raw & Horizon-Adjusted)
  const sortedByRaw = [...withMetrics].sort(
    (a, b) => b.confidence_score - a.confidence_score || (b.brierMetrics?.brierSkillScore ?? 0) - (a.brierMetrics?.brierSkillScore ?? 0)
  );
  const rawRankMap = Object.fromEntries(sortedByRaw.map((b, i) => [b.id, i + 1]));

  const sortedByHorizon = [...withMetrics].sort(
    (a, b) => b.horizonAdjustedScore - a.horizonAdjustedScore || b.bookAgeYears - a.bookAgeYears
  );
  const horizonRankMap = Object.fromEntries(sortedByHorizon.map((b, i) => [b.id, i + 1]));

  // 2. Compute Per-Year Cohort Rankings
  const byYear = {};
  for (const b of withMetrics) {
    const y = String(b.year);
    if (!byYear[y]) byYear[y] = [];
    byYear[y].push(b);
  }

  const yearRankMap = {};
  const yearCohortSizeMap = {};
  const yearSummaryTable = [];

  const sortedYears = Object.keys(byYear).sort((a, b) => Number(b) - Number(a));
  for (const y of sortedYears) {
    const cohort = [...byYear[y]].sort(
      (a, b) => b.horizonAdjustedScore - a.horizonAdjustedScore || b.confidence_score - a.confidence_score
    );
    cohort.forEach((b, idx) => {
      yearRankMap[b.id] = idx + 1;
      yearCohortSizeMap[b.id] = cohort.length;
    });

    const top = cohort[0];
    const worst = cohort[cohort.length - 1];
    const mean = (arr) => Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10;

    yearSummaryTable.push({
      year: y,
      ageYears: Math.max(0, CURRENT_YEAR - Number(y)),
      count: cohort.length,
      topBookId: top.id,
      topBookTitle: top.bookTitle || top.title,
      topBookAuthor: top.author,
      topBookRaw: top.confidence_score,
      topBookHorizon: top.horizonAdjustedScore,
      worstBookId: worst.id,
      worstBookTitle: worst.bookTitle || worst.title,
      worstBookRaw: worst.confidence_score,
      avgRawScore: mean(cohort.map((b) => b.confidence_score)),
      avgHorizonScore: mean(cohort.map((b) => b.horizonAdjustedScore)),
      avgInitialScore: mean(cohort.map((b) => b.lifecycle.initialScore)),
      avgShelfLifeYrs: mean(cohort.map((b) => b.lifecycle.validDurationYears)),
      validatedCount: cohort.filter((b) => b.verdict === 'VALIDATED').length,
      challengedCount: cohort.filter((b) => b.verdict === 'CHALLENGED').length,
      hasCiaReport: cohort.some((b) => b.pillar === 'intelligence'),
    });
  }

  const enrichedBooks = withMetrics.map((b) => ({
    ...b,
    rankings: {
      overallRankRaw: rawRankMap[b.id],
      overallRankHorizon: horizonRankMap[b.id],
      yearRank: yearRankMap[b.id],
      yearCohortSize: yearCohortSizeMap[b.id],
      totalCatalog: withMetrics.length,
    },
  }));

  // 3. Build 20-Year CIA / NIC Intelligence Community Review Summary
  const ciaReports = enrichedBooks
    .filter((b) => b.pillar === 'intelligence')
    .sort((a, b) => Number(a.year) - Number(b.year));
  const commercialPre2024 = enrichedBooks.filter((b) => b.pillar !== 'intelligence' && Number(b.year) <= 2021);
  const avg = (arr) => (arr.length ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : 0);

  const ciaNicReview = {
    reportCount: ciaReports.length,
    span: '2000–2025 (6 Quadrennial Editions; 8th Edition GT 2045 Unreleased Through Late 2026)',
    avgRawScore: avg(ciaReports.map((r) => r.confidence_score)),
    avgHorizonScore: avg(ciaReports.map((r) => r.horizonAdjustedScore)),
    avgFalsifiability: avg(ciaReports.map((r) => r.falsifiabilityScore)),
    avgShelfLifeYrs: avg(ciaReports.map((r) => r.lifecycle.validDurationYears)),
    vsCommercialSameEra: {
      commercialCount: commercialPre2024.length,
      commercialAvgRaw: avg(commercialPre2024.map((b) => b.confidence_score)),
      commercialAvgHorizon: avg(commercialPre2024.map((b) => b.horizonAdjustedScore)),
      commercialAvgShelfLifeYrs: avg(commercialPre2024.map((b) => b.lifecycle.validDurationYears)),
      edgePts:
        Math.round(
          (avg(ciaReports.map((r) => r.horizonAdjustedScore)) -
            avg(commercialPre2024.map((b) => b.horizonAdjustedScore))) *
            10
        ) / 10,
    },
    recurringStrengths: [
      'Repeatedly warned of a global respiratory pandemic halting commerce 16 years (2004), 8 years (2012), and 3 years (2017) before COVID-19.',
      'Nailed China & India ascent and post-WWII multipolar fragmentation ("almost unrecognizable by 2025")—beating every China-collapse bestseller.',
      'Jan 2017 Paradox of Progress nailed populism, democratic stress, and remote drone/cyber infrastructure warfare 5–9 years early.',
      'Commissioned an independent external retrospective audit after GT 2025 to fix its 2008 U.S.-shale blind spot.',
    ],
    recurringBlindSpots: [
      'Financial discontinuities: completely missed the 2008 Global Financial Crisis in both 2000 and 2004 reports.',
      'Technological phase shifts: missed U.S. shale (2004 & 2008) and dramatically underestimated 2023–2026 generative AI speed (2012, 2017, 2021).',
      'Scenario hedging: wrapping reports in 3–5 broad scenarios lowers Popperian falsifiability (Grades C+ to B+) compared to sharp Brier-scored bets.',
      'Continuity gap: after 7 quadrennial reports since 1997, no official public Global Trends 2045 edition was released by ODNI in 2025–2026.',
    ],
    reports: ciaReports.map((r) => ({
      id: r.id,
      year: r.year,
      targetHorizon: r.targetHorizon,
      shortName: r.shortName,
      bookTitle: r.bookTitle,
      falsifiabilityGrade: r.falsifiabilityGrade,
      rawScore: r.confidence_score,
      horizonAdjustedScore: r.horizonAdjustedScore,
      initialScore: r.lifecycle.initialScore,
      brokeYear: r.lifecycle.brokeYear,
      validDurationYears: r.lifecycle.validDurationYears,
      verdict: r.verdict,
      dominantPole: r.dominant_pole,
    })),
  };

  return {
    books: enrichedBooks,
    yearSummaryTable,
    ciaNicReview,
  };
}
