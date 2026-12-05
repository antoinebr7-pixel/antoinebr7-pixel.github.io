import React, { useMemo, useState } from 'react';

const PRESETS = [
  { id: 'avg', label: 'U.S. Fund Avg (-1.2 pp/yr)', fundRate: 8.2, investorRate: 7.0, note: 'Morningstar 2026 Mind the Gap decade average (~15% of available returns forfeited).' },
  { id: 'sector', label: 'Narrow Sector Funds (-1.5 pp/yr)', fundRate: 8.5, investorRate: 7.0, note: 'Chasing thematic macro & sector narratives widens the annual timing shortfall.' },
  { id: 'crypto', label: 'Narrative Crypto ETFs (-14.3 pp/yr)', fundRate: 8.5, investorRate: -5.8, note: 'Morningstar 2026 case study (Jan 2024 – Jun 2026): +8.5% fund return vs. -5.8% dollar-weighted investor return.' },
  { id: 'allocation', label: 'Diversified All-in-One (-0.2 pp/yr)', fundRate: 6.5, investorRate: 6.3, note: 'Diversified rules-based allocation captured ~97% of fund returns with minimal behavioral drag.' },
];

function computeLiveCorrelation(subset) {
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

  const gradeBands = [
    { id: 'A', label: 'Grades A / A-', test: (g) => g === 'A' || g === 'A-' },
    { id: 'B', label: 'Grades B+ / B / B-', test: (g) => g.startsWith('B') },
    { id: 'C', label: 'Grades C+ / C / C-', test: (g) => g.startsWith('C') },
    { id: 'DF', label: 'Grades D / F', test: (g) => g === 'D' || g === 'F' },
  ].map((band) => {
    const items = subset.filter((b) => band.test(b.falsifiabilityGrade || ''));
    if (!items.length) {
      return { ...band, count: 0, meanAcc: 0, medianAcc: 0, stdDev: 0, valRate: 0, chalRate: 0, meanBss: 0, min: 0, max: 0 };
    }
    const scores = items.map((b) => b.confidence_score);
    const bssVals = items.map((b) => b.brierMetrics?.brierSkillScore ?? 0);
    return {
      ...band,
      count: items.length,
      meanAcc: Math.round(mean(scores) * 10) / 10,
      medianAcc: Math.round(median(scores) * 10) / 10,
      stdDev: Math.round(stdDev(scores) * 10) / 10,
      valRate: Math.round((items.filter((b) => b.verdict === 'VALIDATED').length / items.length) * 100),
      chalRate: Math.round((items.filter((b) => b.verdict === 'CHALLENGED').length / items.length) * 100),
      meanBss: Math.round(mean(bssVals) * 100) / 100,
      min: Math.min(...scores),
      max: Math.max(...scores),
    };
  });

  const quadrants = {
    calibratedFoxes: subset.filter((b) => (b.falsifiabilityScore || 0) >= 70 && b.confidence_score >= 55).length,
    falsifiableMisses: subset.filter((b) => (b.falsifiabilityScore || 0) >= 70 && b.confidence_score < 55).length,
    elasticLucky: subset.filter((b) => (b.falsifiabilityScore || 0) < 70 && b.confidence_score >= 55).length,
    rubberBandMisses: subset.filter((b) => (b.falsifiabilityScore || 0) < 70 && b.confidence_score < 55).length,
  };

  return { n, r, r2: r * r, rho, rBss, slope, intercept, gradeBands, quadrants };
}

export default function AccountabilityLabView({ data, onSelectBook }) {
  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const pillars = referee?.pillars || [];
  const bench = referee?.accountabilityBenchmarks;

  const [sliceMode, setSliceMode] = useState('all'); // all | 2024-2026 | pre-2024 | pillar id
  const [hoveredBook, setHoveredBook] = useState(null);
  const [capital, setCapital] = useState(100000);
  const [years, setYears] = useState(10);
  const [presetId, setPresetId] = useState('avg');

  const slicedBooks = useMemo(() => {
    if (sliceMode === 'all') return books;
    if (sliceMode === '2024-2026' || sliceMode === 'pre-2024') {
      return books.filter((b) => b.era === sliceMode);
    }
    return books.filter((b) => b.pillar === sliceMode);
  }, [books, sliceMode]);

  const corr = useMemo(() => computeLiveCorrelation(slicedBooks), [slicedBooks]);

  const falsifiableMissesList = useMemo(
    () =>
      slicedBooks
        .filter((b) => (b.falsifiabilityScore || 0) >= 70 && b.confidence_score < 55)
        .sort((a, b) => a.confidence_score - b.confidence_score),
    [slicedBooks]
  );

  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const disciplinedEnd = Math.round(capital * Math.pow(1 + preset.fundRate / 100, years));
  const narrativeEnd = Math.round(capital * Math.pow(1 + preset.investorRate / 100, years));
  const behavioralLoss = Math.max(0, disciplinedEnd - narrativeEnd);

  // Scatter plot coordinates (X = Falsifiability 20..100, Y = Live Market Score 10..100)
  const W = 820;
  const H = 390;
  const padL = 56;
  const padR = 28;
  const padT = 26;
  const padB = 46;
  const mapX = (fals) => padL + ((Math.max(20, Math.min(100, fals)) - 20) / 80) * (W - padL - padR);
  const mapY = (live) => padT + ((100 - Math.max(10, Math.min(100, live))) / 90) * (H - padT - padB);

  const dotColor = (verdict) => {
    if (verdict === 'VALIDATED') return 'var(--valid)';
    if (verdict === 'CHALLENGED') return 'var(--challenged)';
    return 'var(--mixed)';
  };

  // Regression line endpoints clamped cleanly inside plot box
  const regX1 = 26;
  const regX2 = 96;
  const regY1 = corr ? Math.max(12, Math.min(98, corr.slope * regX1 + corr.intercept)) : 40;
  const regY2 = corr ? Math.max(12, Math.min(98, corr.slope * regX2 + corr.intercept)) : 88;

  const calloutIds = new Set([
    'book_superforecasting',
    'book_great_crash_ahead',
    'book_coming_collapse_china',
    'book_rich_dads_prophecy',
    'book_i_eat_the_stars',
    'book_if_anyone_builds_it',
    'book_changing_world_order',
    'book_our_dollar_your_problem',
    'book_factfulness',
  ]);

  return (
    <div className="stagger-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Hero Header */}
      <section className="panel">
        <div className="editorial-kicker">Statistical Relationship Analysis · n = {books.length} Audited First Editions</div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 500, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Is There a Relationship Between Falsifiability &amp; Accuracy?
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 820, fontSize: 14.5 }}>
          <strong>Short answer: Yes—strong, positive, and asymmetric.</strong> Across all {books.length} books,
          higher falsifiability correlates strongly with higher live market accuracy (
          <strong className="mono">Spearman ρ = +{corr?.rho.toFixed(2)}</strong>,{' '}
          <strong className="mono">Pearson r = +{corr?.r.toFixed(2)}</strong>), yet falsifiability is a{' '}
          <em>necessary condition, not a guarantee</em>: making bold dated claims creates BOTH the top-validated
          winners AND the sharpest exposed misses, while rubber-band Grade D/F books achieve a{' '}
          <strong>0% validation rate</strong>.
        </p>
      </section>

      {/* Interactive Cohort Slicer + Live Correlation KPIs */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Falsifiability × Live Market Accuracy Scatter &amp; OLS Trendline</h2>
            <p className="panel-sub">
              Slice by era or theme to recompute Pearson r, Spearman ρ, R², OLS slope, and grade-band variance live. Click any book dot to open its dossier.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="tag tag-valid">Validated</span>
            <span className="tag tag-mixed">Mixed</span>
            <span className="tag tag-challenged">Challenged</span>
          </div>
        </div>

        {/* Slice Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          <button type="button" className={`pill-btn ${sliceMode === 'all' ? 'active' : ''}`} onClick={() => setSliceMode('all')}>
            All Books ({books.length})
          </button>
          <button type="button" className={`pill-btn ${sliceMode === '2024-2026' ? 'active' : ''}`} onClick={() => setSliceMode('2024-2026')}>
            2024–2026 Releases ({books.filter((b) => b.era === '2024-2026').length})
          </button>
          <button type="button" className={`pill-btn ${sliceMode === 'pre-2024' ? 'active' : ''}`} onClick={() => setSliceMode('pre-2024')}>
            Pre-2024 Canon ({books.filter((b) => b.era !== '2024-2026').length})
          </button>
          {pillars
            .filter((p) => p.id !== 'all')
            .map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pill-btn ${sliceMode === p.id ? 'active' : ''}`}
                onClick={() => setSliceMode(p.id)}
              >
                {p.label}
              </button>
            ))}
        </div>

        {/* 4 Live Statistical KPIs */}
        {corr && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 10,
              marginBottom: 18,
            }}
          >
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Pearson r (Linear)</div>
              <div className={`kpi-value ${corr.r >= 0.3 ? 'delta-up' : ''}`}>
                {corr.r >= 0 ? '+' : ''}{corr.r.toFixed(3)}
              </div>
              <div className="kpi-sub mono">R² = {(corr.r2 * 100).toFixed(1)}% · n = {corr.n}</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Spearman ρ (Rank)</div>
              <div className={`kpi-value ${corr.rho >= 0.3 ? 'delta-up' : ''}`}>
                {corr.rho >= 0 ? '+' : ''}{corr.rho.toFixed(3)}
              </div>
              <div className="kpi-sub">Robust against bold misses</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Falsif. ↔ BSS Corr</div>
              <div className={`kpi-value ${corr.rBss >= 0.25 ? 'delta-up' : ''}`}>
                {corr.rBss >= 0 ? '+' : ''}{corr.rBss.toFixed(3)}
              </div>
              <div className="kpi-sub">Skill vs. naive baseline</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">OLS Slope</div>
              <div className="kpi-value">+{corr.slope.toFixed(2)}</div>
              <div className="kpi-sub mono">pts accuracy / +1 falsif. pt</div>
            </div>
          </div>
        )}

        {/* Scatter Plot SVG with OLS Regression Line */}
        <div style={{ overflowX: 'auto' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 660, height: 'auto', display: 'block' }}>
            {/* Quadrant Shading */}
            <rect x={mapX(70)} y={padT} width={W - padR - mapX(70)} height={mapY(55) - padT} fill="var(--valid-soft)" opacity="0.45" />
            <rect x={padL} y={mapY(55)} width={mapX(70) - padL} height={H - padB - mapY(55)} fill="var(--challenged-soft)" opacity="0.32" />

            {[20, 40, 60, 80, 100].map((xVal) => (
              <g key={xVal}>
                <line x1={mapX(xVal)} y1={padT} x2={mapX(xVal)} y2={H - padB} stroke="var(--border)" />
                <text x={mapX(xVal)} y={H - 22} textAnchor="middle" fontSize="10.5" fill="var(--ink-muted)" className="mono">
                  {xVal}
                </text>
              </g>
            ))}
            <line x1={mapX(70)} y1={padT} x2={mapX(70)} y2={H - padB} stroke="var(--border-strong)" strokeDasharray="4 4" />

            {[20, 40, 55, 70, 85, 100].map((yVal) => (
              <g key={yVal}>
                <line
                  x1={padL}
                  y1={mapY(yVal)}
                  x2={W - padR}
                  y2={mapY(yVal)}
                  stroke={yVal === 55 ? 'var(--border-strong)' : 'var(--border)'}
                  strokeDasharray={yVal === 55 ? '4 4' : undefined}
                />
                <text x={padL - 10} y={mapY(yVal) + 4} textAnchor="end" fontSize="10.5" fill="var(--ink-muted)" className="mono">
                  {yVal}
                </text>
              </g>
            ))}

            {/* OLS Linear Regression Trendline */}
            {corr && (
              <g>
                <line
                  x1={mapX(regX1)}
                  y1={mapY(regY1)}
                  x2={mapX(regX2)}
                  y2={mapY(regY2)}
                  stroke="var(--accent)"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  opacity="0.88"
                />
                <text
                  x={mapX(regX2) - 4}
                  y={mapY(regY2) - 8}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--accent)"
                  className="mono"
                >
                  OLS: y = {corr.slope.toFixed(2)}x {corr.intercept >= 0 ? '+' : '−'} {Math.abs(corr.intercept).toFixed(1)}
                </text>
              </g>
            )}

            {/* Quadrant Labels with Live Counts */}
            {corr && (
              <>
                <text x={W - padR - 8} y={padT + 16} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--valid)" className="mono">
                  CALIBRATED FOXES ({corr.quadrants.calibratedFoxes})
                </text>
                <text x={W - padR - 8} y={H - padB - 10} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--challenged)" className="mono">
                  FALSIFIABLE MISSES ({corr.quadrants.falsifiableMisses})
                </text>
                <text x={padL + 8} y={padT + 16} textAnchor="start" fontSize="10" fontWeight="700" fill="var(--mixed)" className="mono">
                  ELASTIC / MIXED ({corr.quadrants.elasticLucky})
                </text>
                <text x={padL + 8} y={H - padB - 10} textAnchor="start" fontSize="10" fontWeight="700" fill="var(--challenged)" className="mono">
                  RUBBER-BAND MISSES ({corr.quadrants.rubberBandMisses})
                </text>
              </>
            )}

            <text x={(padL + W - padR) / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--ink-secondary)" fontWeight="600">
              Upfront Falsifiability Score (20 = Grade F · 95 = Grade A) →
            </text>
            <text
              x={16}
              y={(padT + H - padB) / 2}
              textAnchor="middle"
              fontSize="11"
              fill="var(--ink-secondary)"
              fontWeight="600"
              transform={`rotate(-90 16 ${(padT + H - padB) / 2})`}
            >
              1-Year Live Market Score →
            </text>

            {/* Book Points */}
            {slicedBooks.map((b, idx) => {
              // Tiny deterministic jitter (<= 1.2px) so overlapping points stay clickable
              const jx = ((idx % 5) - 2) * 0.45;
              const jy = (((idx * 3) % 5) - 2) * 0.45;
              const cx = mapX((b.falsifiabilityScore || 50) + jx);
              const cy = mapY(b.confidence_score + jy);
              const isHover = hoveredBook?.id === b.id;
              return (
                <g
                  key={b.id}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredBook(b)}
                  onMouseLeave={() => setHoveredBook(null)}
                  onClick={() => onSelectBook(b)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHover ? 8 : 5}
                    fill={dotColor(b.verdict)}
                    stroke="var(--bg-surface)"
                    strokeWidth="1.5"
                    opacity={hoveredBook && !isHover ? 0.35 : 0.92}
                  />
                  {(isHover || (sliceMode === 'all' && calloutIds.has(b.id))) && (
                    <text
                      x={cx + (cx > W - 180 ? -9 : 9)}
                      y={cy + 3}
                      textAnchor={cx > W - 180 ? 'end' : 'start'}
                      fontSize="10"
                      fontWeight={isHover ? '700' : '600'}
                      fill="var(--ink-primary)"
                    >
                      {b.shortName}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Hover Readout */}
        <div
          style={{
            marginTop: 10,
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            fontSize: 12.5,
            color: 'var(--ink-secondary)',
            minHeight: 42,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          {hoveredBook ? (
            <>
              <span>
                <strong style={{ color: 'var(--ink-primary)' }}>{hoveredBook.bookTitle}</strong> ({hoveredBook.year}) — {hoveredBook.author}
              </span>
              <span className="mono">
                Falsif <strong>{hoveredBook.falsifiabilityGrade} ({hoveredBook.falsifiabilityScore})</strong> · Live{' '}
                <strong>{hoveredBook.confidence_score}/100</strong> · BSS{' '}
                <strong>
                  {hoveredBook.brierMetrics?.brierSkillScore >= 0 ? '+' : ''}
                  {hoveredBook.brierMetrics?.brierSkillScore}
                </strong>
              </span>
            </>
          ) : (
            <span>Hover any point to inspect that book&apos;s paired scores; click any dot to open its full first-edition dossier.</span>
          )}
        </div>
      </section>

      {/* Grade-by-Grade Staircase + Popperian Asymmetry Explanation */}
      {corr && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Accuracy, Variance &amp; Validation Rate by Falsifiability Tier</h2>
              <p className="panel-sub">
                Why Spearman ρ (+{corr.rho.toFixed(2)}) exceeds Pearson r (+{corr.r.toFixed(2)}): high-falsifiability tiers win decisively on average while also exposing bold misses cleanly.
              </p>
            </div>
            <span className="tag tag-info mono">Popperian Asymmetry</span>
          </div>

          <div className="data-table-wrap" style={{ marginBottom: 16 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Falsifiability Band</th>
                  <th style={{ textAlign: 'right' }}>Books (n)</th>
                  <th style={{ textAlign: 'right' }}>Mean Accuracy</th>
                  <th style={{ textAlign: 'right' }}>Median</th>
                  <th style={{ textAlign: 'right' }}>Spread (±σ)</th>
                  <th style={{ textAlign: 'right' }}>Strict Validated %</th>
                  <th style={{ textAlign: 'right' }}>Mean BSS</th>
                  <th style={{ minWidth: 140 }}>Score Range</th>
                </tr>
              </thead>
              <tbody>
                {corr.gradeBands.map((band) => (
                  <tr key={band.id}>
                    <td><strong>{band.label}</strong></td>
                    <td className="mono" style={{ textAlign: 'right' }}>{band.count}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{band.meanAcc}/100</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{band.medianAcc}</td>
                    <td className="mono" style={{ textAlign: 'right', color: 'var(--ink-muted)' }}>±{band.stdDev}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: band.valRate > 0 ? 'var(--valid)' : 'var(--challenged)' }}>
                      {band.valRate}%
                    </td>
                    <td className={`mono ${band.meanBss > 0 ? 'delta-up' : band.meanBss < 0 ? 'delta-down' : ''}`} style={{ textAlign: 'right', fontWeight: 700 }}>
                      {band.meanBss >= 0 ? '+' : ''}{band.meanBss.toFixed(2)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="meter-track" style={{ flex: 1 }}>
                          <div
                            className="meter-fill"
                            style={{
                              width: `${band.meanAcc}%`,
                              background: band.meanAcc >= 75 ? 'var(--valid)' : band.meanAcc >= 60 ? 'var(--mixed)' : 'var(--challenged)',
                            }}
                          />
                        </div>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', width: 46, textAlign: 'right' }}>
                          {band.min}–{band.max}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Highlight the Falsifiable Misses Quadrant (Necessary, Not Sufficient!) */}
          {falsifiableMissesList.length > 0 && (
            <div
              style={{
                padding: '14px 16px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <div className="drawer-kicker" style={{ marginBottom: 6 }}>
                Why Falsifiability ≠ Automatic Accuracy — The &quot;Falsifiable Misses&quot; Outlier Group ({falsifiableMissesList.length} Books)
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 12.8, color: 'var(--ink-secondary)' }}>
                These books earned strong Falsifiability Grades (≥70) by locking clear dates or mechanisms—and were then
                cleanly refuted by reality. That is why a Goodhart-proof scoreboard must ALWAYS pair Falsifiability Grade with 1-Year Live Market Score:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {falsifiableMissesList.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="btn"
                    style={{ fontSize: 11.5, padding: '4px 9px' }}
                    onClick={() => onSelectBook(b)}
                  >
                    <strong>{b.shortName}</strong> ({b.year}) · <span className="mono">{b.falsifiabilityGrade} / {b.confidence_score}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Interactive "Mind the Gap" Portfolio Cost Simulator */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Narrative Timing Cost Simulator (&quot;Mind the Gap&quot;)</h2>
            <p className="panel-sub">
              Quantifies the compounded portfolio bill of trading on unaudited macro narratives using Morningstar&apos;s 2026 empirical investor-return gaps.
            </p>
          </div>
          <span className="tag tag-challenged mono">Morningstar 2026 Empirical Data</span>
        </div>

        <div className="grid-2" style={{ alignItems: 'start', gap: 22 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Select Asset / Narrative Regime</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`pill-btn ${presetId === p.id ? 'active' : ''}`}
                    onClick={() => setPresetId(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>{preset.note}</p>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span>Initial Portfolio Capital</span>
                <strong className="mono">${capital.toLocaleString()}</strong>
              </div>
              <input
                type="range"
                className="range-slider"
                min={10000}
                max={1000000}
                step={10000}
                value={capital}
                onChange={(e) => setCapital(Number(e.target.value))}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span>Compounding Horizon</span>
                <strong className="mono">{years} {years === 1 ? 'Year' : 'Years'}</strong>
              </div>
              <input
                type="range"
                className="range-slider"
                min={1}
                max={20}
                step={1}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="kpi-cell">
              <div className="kpi-label">Disciplined Time-Weighted Fund ({preset.fundRate}%/yr)</div>
              <div className="kpi-value delta-up">${disciplinedEnd.toLocaleString()}</div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Narrative-Timed Investor Dollar ({preset.investorRate}%/yr)</div>
              <div className="kpi-value">${narrativeEnd.toLocaleString()}</div>
            </div>
            <div className="kpi-cell" style={{ borderColor: 'var(--challenged)' }}>
              <div className="kpi-label" style={{ color: 'var(--challenged)' }}>
                Compounded Behavioral Cost of Narrative Timing
              </div>
              <div className="kpi-value delta-down">-${behavioralLoss.toLocaleString()}</div>
              <div className="kpi-sub">
                Forfeited wealth over {years} {years === 1 ? 'year' : 'years'} ({(preset.fundRate - preset.investorRate).toFixed(1)} pp/yr gap)
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Empirical Evidence Grid */}
      {bench && (
        <section className="grid-3">
          <article className="panel">
            <div className="drawer-kicker">Why Free Scoreboards Flip Incentives</div>
            <h3 className="display" style={{ fontSize: 19, margin: '0 0 10px' }}>
              Sah, Moore &amp; MacCoun (2013)
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              When auditing costs effort or money, only <strong>35%</strong> check high-confidence advisors (vs. 53% for modest ones), letting overconfident experts win (3.54 vs 3.20).
            </p>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">With Free Point-of-Choice Feedback</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--valid)' }}>
                Credibility flips: 2.23 vs 2.84
              </div>
              <div className="kpi-sub">
                Radzevick &amp; Moore (2011): overconfident selection plunges from 98%–100% down to 52%–63%.
              </div>
            </div>
          </article>

          <article className="panel">
            <div className="drawer-kicker">Wall Street &amp; Pundit Track Records</div>
            <h3 className="display" style={{ fontSize: 19, margin: '0 0 10px' }}>
              CXO Advisory &amp; Tetlock Audits
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              Across <strong>82,000</strong> forecasts (284 experts), media fame inversely correlated with accuracy. In CXO&apos;s 2022–2026 live audit (1,206 calls), gurus hit just <strong>41%</strong>.
            </p>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Naive &quot;Always Bullish&quot; Baseline</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--challenged)' }}>
                62% beats 20 of 21 gurus
              </div>
              <div className="kpi-sub">
                Bearish doom calls succeeded just 22% of the time vs. 63% for bullish calls.
              </div>
            </div>
          </article>

          <article className="panel">
            <div className="drawer-kicker">Publishing Economics &amp; Negativity</div>
            <h3 className="display" style={{ fontSize: 19, margin: '0 0 10px' }}>
              DOJ Trial &amp; Nature RCTs
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              Over <strong>85%</strong> of Big Five top-selling advances ($250k+) never earn out—returns close on launch publicity years before claims resolve.
            </p>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Robertson et al. (2023, 12,448 RCTs)</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 700 }}>
                +2.3% CTR per negative word
              </div>
              <div className="kpi-sub">
                Across 205M impressions, negativity bias + front-loaded advances structurally penalize calibration.
              </div>
            </div>
          </article>
        </section>
      )}
    </div>
  );
}
