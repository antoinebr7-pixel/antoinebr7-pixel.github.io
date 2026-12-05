import React, { useState } from 'react';

const PRESETS = [
  { id: 'avg', label: 'U.S. Fund Avg (-1.2 pp/yr)', fundRate: 8.2, investorRate: 7.0, note: 'Morningstar 2026 Mind the Gap decade average (~15% of available returns forfeited).' },
  { id: 'sector', label: 'Narrow Sector Funds (-1.5 pp/yr)', fundRate: 8.5, investorRate: 7.0, note: 'Chasing thematic macro & sector narratives widens the annual timing shortfall.' },
  { id: 'crypto', label: 'Narrative Crypto ETFs (-14.3 pp/yr)', fundRate: 8.5, investorRate: -5.8, note: 'Morningstar 2026 case study (Jan 2024 – Jun 2026): +8.5% fund return vs. -5.8% dollar-weighted investor return.' },
  { id: 'allocation', label: 'Diversified All-in-One (-0.2 pp/yr)', fundRate: 6.5, investorRate: 6.3, note: 'Diversified rules-based allocation captured ~97% of fund returns with minimal behavioral drag.' },
];

export default function AccountabilityLabView({ data, onSelectBook }) {
  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const bench = referee?.accountabilityBenchmarks;

  const [hoveredBook, setHoveredBook] = useState(null);
  const [capital, setCapital] = useState(100000);
  const [years, setYears] = useState(10);
  const [presetId, setPresetId] = useState('avg');

  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const disciplinedEnd = Math.round(capital * Math.pow(1 + preset.fundRate / 100, years));
  const narrativeEnd = Math.round(capital * Math.pow(1 + preset.investorRate / 100, years));
  const behavioralLoss = Math.max(0, disciplinedEnd - narrativeEnd);

  // Scatter plot coordinates (X = Falsifiability 20..100, Y = Live Market Score 10..100)
  const W = 760;
  const H = 360;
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

  return (
    <div className="stagger-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Section Header */}
      <section className="panel">
        <div className="editorial-kicker">Empirical Research &amp; Behavioral Economics</div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 500, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          The Accountability Gap &amp; Its Real-World Bill
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 780, fontSize: 14.5 }}>
          Why Big Five publishing rewards overconfident hedgehogs, how unaudited macro narratives erode real
          portfolios, and why making accuracy feedback free at the point of choice flips the behavioral equilibrium.
        </p>
      </section>

      {/* 2D Falsifiability vs Live Score Matrix */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Falsifiability Grade vs. 1-Year Live Market Score (All 26 Books)</h2>
            <p className="panel-sub">
              Separating Calibrated Foxes (top-right) from Falsifiable Misses (bottom-right) and Rubber-Band Narratives (left). Click any dot to open its Book Dossier.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag tag-valid">Validated</span>
            <span className="tag tag-mixed">Mixed / Capped</span>
            <span className="tag tag-challenged">Challenged</span>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 620, height: 'auto', display: 'block' }}>
            {/* Quadrant Dividers (X=70 Falsifiability, Y=55 Live Score) */}
            <rect x={mapX(70)} y={padT} width={W - padR - mapX(70)} height={mapY(55) - padT} fill="var(--valid-soft)" opacity="0.45" />
            <rect x={padL} y={mapY(55)} width={mapX(70) - padL} height={H - padB - mapY(55)} fill="var(--challenged-soft)" opacity="0.35" />

            {[20, 40, 60, 80, 100].map((xVal) => (
              <g key={xVal}>
                <line x1={mapX(xVal)} y1={padT} x2={mapX(xVal)} y2={H - padB} stroke="var(--border)" strokeDasharray={xVal === 70 ? '4 4' : undefined} />
                <text x={mapX(xVal)} y={H - 22} textAnchor="middle" fontSize="10.5" fill="var(--ink-muted)" className="mono">
                  {xVal}
                </text>
              </g>
            ))}
            <line x1={mapX(70)} y1={padT} x2={mapX(70)} y2={H - padB} stroke="var(--border-strong)" strokeDasharray="4 4" />

            {[20, 40, 55, 70, 85, 100].map((yVal) => (
              <g key={yVal}>
                <line x1={padL} y1={mapY(yVal)} x2={W - padR} y2={mapY(yVal)} stroke={yVal === 55 ? 'var(--border-strong)' : 'var(--border)'} strokeDasharray={yVal === 55 ? '4 4' : undefined} />
                <text x={padL - 10} y={mapY(yVal) + 4} textAnchor="end" fontSize="10.5" fill="var(--ink-muted)" className="mono">
                  {yVal}
                </text>
              </g>
            ))}

            {/* Quadrant Labels */}
            <text x={W - padR - 8} y={padT + 16} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--valid)" className="mono">
              CALIBRATED FOXES (TESTABLE &amp; ACCURATE)
            </text>
            <text x={W - padR - 8} y={H - padB - 10} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--challenged)" className="mono">
              FALSIFIABLE MISSES (HONEST TARGETS, WRONG)
            </text>
            <text x={padL + 8} y={padT + 16} textAnchor="start" fontSize="10" fontWeight="700" fill="var(--mixed)" className="mono">
              ELASTIC / LUCKY HEDGEHOGS
            </text>
            <text x={padL + 8} y={H - padB - 10} textAnchor="start" fontSize="10" fontWeight="700" fill="var(--challenged)" className="mono">
              RUBBER-BAND ESCAPE HATCHES (UNFALSIFIABLE &amp; WRONG)
            </text>

            {/* Axis Titles */}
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

            {/* Book Dots */}
            {books.map((b) => {
              const cx = mapX(b.falsifiabilityScore || 50);
              const cy = mapY(b.confidence_score);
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
                    r={isHover ? 8.5 : 6}
                    fill={dotColor(b.verdict)}
                    stroke="var(--bg-surface)"
                    strokeWidth="2"
                    opacity={hoveredBook && !isHover ? 0.55 : 1}
                  />
                  {(isHover || ['book_superforecasting', 'book_great_crash_ahead', 'book_rich_dads_prophecy', 'book_changing_world_order', 'book_coming_collapse_china', 'book_how_world_really_works'].includes(b.id)) && (
                    <text
                      x={cx + (cx > W - 180 ? -10 : 10)}
                      y={cy + 3}
                      textAnchor={cx > W - 180 ? 'end' : 'start'}
                      fontSize="10.5"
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
                <strong style={{ color: 'var(--ink-primary)' }}>{hoveredBook.bookTitle}</strong> ({hoveredBook.year}) —{' '}
                {hoveredBook.author}
              </span>
              <span className="mono">
                Falsifiability <strong>{hoveredBook.falsifiabilityGrade} ({hoveredBook.falsifiabilityScore})</strong> · 1Y Live{' '}
                <strong>{hoveredBook.confidence_score}/100</strong> · BSS{' '}
                <strong>
                  {hoveredBook.brierMetrics?.brierSkillScore >= 0 ? '+' : ''}
                  {hoveredBook.brierMetrics?.brierSkillScore}
                </strong>
              </span>
            </>
          ) : (
            <span>Hover over any book point to inspect its paired scores; click to open its full first-edition dossier.</span>
          )}
        </div>
      </section>

      {/* Interactive "Mind the Gap" Portfolio Cost Simulator */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Narrative Timing Cost Simulator ("Mind the Gap")</h2>
            <p className="panel-sub">
              Quantifies the compounded portfolio bill of repositioning capital around persuasive macro stories using Morningstar&apos;s 2026 empirical investor-return gaps.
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

      {/* Empirical Evidence Grid (Lab Experiments, CXO, Publishing) */}
      {bench && (
        <section className="grid-3">
          <article className="panel">
            <div className="drawer-kicker">Why Free Scoreboards Flip Incentives</div>
            <h3 className="display" style={{ fontSize: 19, margin: '0 0 10px' }}>
              Sah, Moore &amp; MacCoun (2013)
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              When auditing costs effort or money, only <strong>35%</strong> check high-confidence advisors (vs. 53% for modest ones), letting overconfident experts win (3.54 vs 3.20 credibility).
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
