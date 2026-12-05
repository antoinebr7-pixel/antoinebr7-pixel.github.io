import React, { useMemo, useState } from 'react';

const LINE_PALETTE = ['#1b6353', '#b83a22', '#254f85', '#8d5c13', '#6b4c7a', '#4d4840', '#2b7a78', '#a83224'];

function toneTag(tone) {
  if (tone === 'challenged') return 'tag-challenged';
  if (tone === 'validated') return 'tag-valid';
  return 'tag-mixed';
}

export default function LiveDivergenceView({ data, onSelectBook }) {
  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const divergences = referee?.liveDivergences || [];
  const ledger = referee?.historyLedger;
  const backtest4m = referee?.backtest4m;

  const [selectedIds, setSelectedIds] = useState([
    'book_superforecasting',
    'book_how_world_really_works',
    'book_end_of_world_beginning',
    'book_changing_world_order',
    'book_rich_dads_prophecy',
    'book_coming_collapse_china',
  ]);
  const [activeMonthIdx, setActiveMonthIdx] = useState((ledger?.months?.length || 13) - 1);

  const bookMap = useMemo(() => Object.fromEntries(books.map((b) => [b.id, b])), [books]);
  const colorMap = useMemo(
    () => Object.fromEntries(books.map((b, i) => [b.id, LINE_PALETTE[i % LINE_PALETTE.length]])),
    [books]
  );

  const months = ledger?.months || [];
  const events = ledger?.events || [];
  const activeMonth = months[activeMonthIdx];
  const activeEvent = events.find((e) => e.month === activeMonth);

  function toggleBook(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  }

  const W = 900;
  const H = 260;
  const padL = 42;
  const padR = 20;
  const padT = 26;
  const padB = 38;
  const mapX = (idx) => padL + (idx / Math.max(1, months.length - 1)) * (W - padL - padR);
  const mapY = (score) => padT + ((100 - Math.max(10, Math.min(100, score))) / 90) * (H - padT - padB);

  return (
    <div className="stagger-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <section className="panel">
        <div className="editorial-kicker">December 2026 Empirical Audit</div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 500, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Live Markets vs. the Bestseller List
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 780, fontSize: 14.5 }}>
          Five dominant narratives circulating on macro, geopolitics, and AI podcasts stacked directly against
          real-money pricing from Kalshi, Polymarket, Metaculus, and global spot markets. Click any cited book to open its full first-edition dossier.
        </p>
      </section>

      {/* 5 Live Divergences Table */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Five Flagship Bestseller Divergences</h2>
            <p className="panel-sub">Snapshot hydrated from live API feeds · Zero sports / entertainment</p>
          </div>
          <span className="tag tag-info mono">Real-Money Ground Truth</span>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 210 }}>Bestseller Narrative &amp; Books</th>
                <th style={{ minWidth: 320 }}>Live Market &amp; Macro Signal</th>
                <th style={{ minWidth: 190 }}>Verdict on Divergence</th>
              </tr>
            </thead>
            <tbody>
              {divergences.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="display" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
                      {row.narrative}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {row.bookIds.map((bid, idx) => {
                        const b = bookMap[bid];
                        return (
                          <button
                            key={bid}
                            type="button"
                            className="btn"
                            style={{ fontSize: 11, padding: '3px 8px' }}
                            onClick={() => b && onSelectBook(b)}
                          >
                            {row.booksCited[idx]} {b ? `(${b.falsifiabilityGrade} · ${b.confidence_score})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td style={{ color: 'var(--ink-secondary)', lineHeight: 1.55 }}>{row.liveSignal}</td>
                  <td>
                    <span className={`tag mono ${toneTag(row.verdictTone)}`} style={{ marginBottom: 6 }}>
                      {row.verdict}
                    </span>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                      {row.takeaway}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 52-Week Per-Book Calibration Trajectory */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              52-Week Keyless Per-Book Calibration ({months[0]} → {months[months.length - 1]})
            </h2>
            <p className="panel-sub">
              Click any book pill to compare its 1-year trajectory; click any month column to inspect market inflection points.
            </p>
          </div>
          <span className="tag tag-valid mono">
            {(ledger?.totalDailyPoints || 1545).toLocaleString()} Daily Data Points
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 14 }}>
          {books
            .filter((b) => selectedIds.includes(b.id))
            .map((b) => {
              const col = colorMap[b.id];
              const d1y = b.historyStats?.delta1yPts ?? 0;
              return (
                <button
                  key={b.id}
                  type="button"
                  className="btn"
                  onClick={() => toggleBook(b.id)}
                  title="Click to remove from chart"
                  style={{
                    padding: '4px 9px',
                    fontSize: 11.5,
                    borderColor: col,
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: 99, background: col, display: 'inline-block' }} />
                  <span>{b.shortName}</span>
                  <span className={`mono ${d1y >= 0 ? 'delta-up' : 'delta-down'}`} style={{ fontSize: 10.5 }}>
                    {d1y >= 0 ? '+' : ''}{d1y}
                  </span>
                  <span style={{ color: 'var(--ink-muted)', marginLeft: 2 }}>×</span>
                </button>
              );
            })}

          <select
            className="select-field"
            style={{ fontSize: 12, padding: '4px 10px', minHeight: 30 }}
            value=""
            onChange={(e) => {
              if (e.target.value && !selectedIds.includes(e.target.value)) {
                setSelectedIds((prev) => [...prev, e.target.value]);
              }
            }}
            aria-label="Add a book to the 52-week chart"
          >
            <option value="">+ Compare any of the {books.length} books…</option>
            {books
              .filter((b) => !selectedIds.includes(b.id))
              .sort((a, b) => (a.bookTitle || '').localeCompare(b.bookTitle || ''))
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookTitle} ({b.year}) — {b.falsifiabilityGrade} · {b.confidence_score}
                </option>
              ))}
          </select>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 660, height: 'auto', display: 'block' }}>
            {[20, 40, 55, 70, 85, 100].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  y1={mapY(v)}
                  x2={W - padR}
                  y2={mapY(v)}
                  stroke={v === 85 ? 'var(--valid)' : 'var(--border)'}
                  strokeDasharray={v === 85 ? '4 4' : undefined}
                  opacity={v === 85 ? 0.65 : 1}
                />
                <text x={padL - 8} y={mapY(v) + 4} textAnchor="end" fontSize="10.5" fill="var(--ink-muted)" className="mono">
                  {v}
                </text>
              </g>
            ))}

            {events.map((ev) => {
              const idx = months.indexOf(ev.month);
              if (idx < 0) return null;
              return (
                <g key={ev.month}>
                  <line x1={mapX(idx)} y1={padT} x2={mapX(idx)} y2={H - padB} stroke="var(--border-strong)" strokeDasharray="2 3" />
                  <text x={mapX(idx)} y={15} textAnchor="middle" fontSize="9.5" fill="var(--ink-secondary)" fontWeight="600">
                    {ev.short}
                  </text>
                </g>
              );
            })}

            <line x1={mapX(activeMonthIdx)} y1={padT} x2={mapX(activeMonthIdx)} y2={H - padB} stroke="var(--ink-primary)" strokeWidth="1.3" opacity="0.35" />

            {books
              .filter((b) => selectedIds.includes(b.id))
              .map((b) => {
                const col = colorMap[b.id];
                const d = b.history12m
                  .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(pt.score).toFixed(1)}`)
                  .join(' ');
                const pt = b.history12m[activeMonthIdx];
                return (
                  <g key={b.id}>
                    <path d={d} fill="none" stroke={col} strokeWidth="2.2" strokeLinejoin="round" />
                    {pt && (
                      <circle cx={mapX(activeMonthIdx)} cy={mapY(pt.score)} r="4" fill={col} stroke="var(--bg-surface)" strokeWidth="1.5" />
                    )}
                  </g>
                );
              })}

            {months.map((m, i) => (
              <g key={m} style={{ cursor: 'pointer' }} onClick={() => setActiveMonthIdx(i)}>
                <rect x={mapX(i) - 24} y={padT} width="48" height={H - padT - padB + 22} fill="transparent" />
                {(i % 2 === 0 || i === months.length - 1) && (
                  <text
                    x={mapX(i)}
                    y={H - 12}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={i === activeMonthIdx ? '700' : '400'}
                    fill={i === activeMonthIdx ? 'var(--ink-primary)' : 'var(--ink-muted)'}
                    className="mono"
                  >
                    {m.slice(2)}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>

        <div
          style={{
            marginTop: 10,
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 12,
          }}
        >
          <div>
            <strong className="mono">{activeMonth}</strong>
            {activeEvent && (
              <span style={{ marginLeft: 8, color: 'var(--ink-secondary)' }}>
                <strong>{activeEvent.short}:</strong> {activeEvent.detail}
              </span>
            )}
          </div>
          <div className="mono" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {books
              .filter((b) => selectedIds.includes(b.id))
              .map((b) => (
                <span key={b.id}>
                  <span style={{ color: colorMap[b.id] }}>●</span> {b.shortName}:{' '}
                  <strong>{b.history12m[activeMonthIdx]?.score}</strong>
                </span>
              ))}
          </div>
        </div>
      </section>

      {/* 4-Month Rolling Market Accuracy Audit */}
      {backtest4m?.checkpoints && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">4-Month Rolling Market Accuracy Audit</h2>
              <p className="panel-sub">
                Auditing when the crowd itself overreacted or grew complacent—and which books beat consensus 4 months later.
              </p>
            </div>
            <span className="tag tag-mixed mono">
              {backtest4m.forward4mWorld?.stats?.marketWrongCount}/{backtest4m.forward4mWorld?.stats?.windowsEvaluated} Extreme Windows Mean-Reverted
            </span>
          </div>

          <div className="grid-2">
            {backtest4m.checkpoints.map((cp) => (
              <article
                key={cp.window}
                style={{
                  padding: 16,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong className="mono" style={{ fontSize: 13 }}>{cp.window}</strong>
                  <span className="tag tag-challenged mono">{cp.marketBiasType}</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  <strong>At T0:</strong> {cp.marketPricedAtT0}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  <strong>4 Months Later:</strong> {cp.whatActuallyHappened4mLater}
                </div>
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 8,
                    borderTop: '1px solid var(--border)',
                    fontSize: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span><strong className="delta-up">Winner:</strong> {cp.actualWinner4m}</span>
                  <span className="mono" style={{ color: 'var(--ink-muted)' }}>{cp.errorMagnitude}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
