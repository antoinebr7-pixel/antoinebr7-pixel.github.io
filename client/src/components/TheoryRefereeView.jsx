import React, { useMemo, useState } from 'react';
import DeepTrialDrawer from './DeepTrialDrawer.jsx';

const SERIES_COLORS = [
  '#265496', '#3878a8', '#d46a2c', '#b54a2b', '#c47b2b',
  '#a86c14', '#8e6220', '#1c6b5c', '#2c6e8f', '#4e5d94',
  '#3569a8', '#8c3b4a', '#247864', '#5a544a', '#9c5a6c',
];

function verdictStyle(verdict) {
  if (verdict === 'VALIDATED') return { bg: 'var(--macro-soft)', color: 'var(--macro)', border: 'var(--macro)' };
  if (verdict === 'CHALLENGED') return { bg: 'var(--geo-soft)', color: 'var(--geo)', border: 'var(--geo)' };
  return { bg: 'var(--amber-soft)', color: 'var(--amber)', border: 'var(--amber)' };
}

function pillarTagClass(pillar) {
  if (pillar === 'geopolitics' || pillar === 'extremes') return 'tag-geopolitics';
  if (pillar === 'macro') return 'tag-macro';
  if (pillar === 'ai' || pillar === 'intelligence') return 'tag-ai';
  return 'tag-neutral';
}

function MiniSparkline({ points = [], color = 'var(--ai)' }) {
  if (points.length < 2) return null;
  const W = 112;
  const H = 28;
  const pad = 3;
  const d = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (W - pad * 2);
      const y = H - pad - ((Math.max(15, Math.min(100, p.score)) - 15) / 85) * (H - pad * 2);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const last = points[points.length - 1];
  const lastY = H - pad - ((Math.max(15, Math.min(100, last.score)) - 15) / 85) * (H - pad * 2);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <circle cx={W - pad} cy={lastY} r="2.8" fill={color} />
    </svg>
  );
}

function OneYearTrajectoryChart({ frameworks, ledger }) {
  const [selectedIds, setSelectedIds] = useState([
    'smil_how_world_works',
    'zeihan_chokepoints',
    'dalio_changing_world_order',
    'alden_broken_money',
    'yudkowsky_ai_doomerism',
    'fukuyama_end_of_history',
  ]);
  const [activeMonthIdx, setActiveMonthIdx] = useState((ledger?.months?.length || 13) - 1);

  const months = ledger?.months || [];
  const events = ledger?.events || [];

  const colorMap = useMemo(
    () => Object.fromEntries(frameworks.map((f, idx) => [f.id, SERIES_COLORS[idx % SERIES_COLORS.length]])),
    [frameworks]
  );

  function toggleSeries(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  }

  const W = 900;
  const H = 250;
  const padL = 40;
  const padR = 20;
  const padT = 26;
  const padB = 40;
  const mapX = (idx) => padL + (idx / Math.max(1, months.length - 1)) * (W - padL - padR);
  const mapY = (score) => padT + ((100 - Math.max(15, Math.min(100, score))) / 85) * (H - padT - padB);

  const activeMonth = months[activeMonthIdx];
  const activeEvent = events.find((e) => e.month === activeMonth);

  return (
    <section className="panel" style={{ marginBottom: 24 }}>
      <div className="panel-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="panel-title" style={{ fontSize: 20 }}>
            52-Week Keyless Calibration History ({months[0]} → {months[months.length - 1]})
          </h2>
          <div className="panel-sub">
            Zero API keys used · Live daily history pulled from CoinGecko 365D, Kalshi Candlesticks &amp; Polymarket CLOB.
          </div>
        </div>
        <span className="tag tag-macro">
          Keyless Backtest · {(ledger?.totalDailyPoints || 1545).toLocaleString()} Daily Pts
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
        {frameworks.map((fw) => {
          const active = selectedIds.includes(fw.id);
          const col = colorMap[fw.id];
          const d1y = fw.historyStats?.delta1yPts ?? 0;
          return (
            <button
              key={fw.id}
              type="button"
              onClick={() => toggleSeries(fw.id)}
              className="btn"
              style={{
                padding: '3px 8px',
                fontSize: 11.5,
                borderColor: active ? col : 'var(--border)',
                opacity: active ? 1 : 0.5,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 99, background: col, display: 'inline-block' }} />
              <span>{fw.shortName}</span>
              <span className={`mono ${d1y >= 0 ? 'delta-up' : 'delta-down'}`} style={{ fontSize: 10.5 }}>
                {d1y >= 0 ? '+' : ''}
                {d1y}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 680, height: 'auto', display: 'block' }}>
          {[20, 40, 55, 70, 85, 100].map((v) => (
            <g key={v}>
              <line
                x1={padL}
                y1={mapY(v)}
                x2={W - padR}
                y2={mapY(v)}
                stroke={v === 78 ? 'var(--macro)' : 'var(--border)'}
                strokeDasharray={v === 78 ? '4 4' : undefined}
                opacity={v === 78 ? 0.65 : 1}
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

          <line x1={mapX(activeMonthIdx)} y1={padT} x2={mapX(activeMonthIdx)} y2={H - padB} stroke="var(--ink-primary)" strokeWidth="1.4" opacity="0.4" />

          {frameworks
            .filter((fw) => selectedIds.includes(fw.id))
            .map((fw) => {
              const col = colorMap[fw.id];
              const pathD = fw.history12m
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(pt.score).toFixed(1)}`)
                .join(' ');
              const activePt = fw.history12m[activeMonthIdx];
              return (
                <g key={fw.id}>
                  <path d={pathD} fill="none" stroke={col} strokeWidth="2.3" strokeLinejoin="round" />
                  {activePt && (
                    <circle cx={mapX(activeMonthIdx)} cy={mapY(activePt.score)} r="4.2" fill={col} stroke="var(--bg-surface)" strokeWidth="1.6" />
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
          marginTop: 8,
          padding: '9px 12px',
          borderRadius: 8,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }} className="mono">
          {frameworks
            .filter((fw) => selectedIds.includes(fw.id))
            .map((fw) => (
              <span key={fw.id} style={{ fontSize: 11.5 }}>
                <span style={{ color: colorMap[fw.id] }}>●</span> {fw.shortName}:{' '}
                <strong>{fw.history12m[activeMonthIdx]?.score}</strong>
              </span>
            ))}
        </div>
      </div>
    </section>
  );
}

export default function TheoryRefereeView({ data, apiKeys }) {
  const [activePillar, setActivePillar] = useState('all');
  const [verdictFilter, setVerdictFilter] = useState('all'); // all | VALIDATED | MIXED | CHALLENGED
  const [selectedFramework, setSelectedFramework] = useState(null);
  const [showAudit4m, setShowAudit4m] = useState(true);

  const pipeline = data.pipeline;
  const referee = pipeline?.theoryReferee;
  const quant = pipeline?.quantSummary;

  if (!pipeline || !referee || !quant) {
    return (
      <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
        Pipeline output unavailable — click Refresh to run the Core Council pipeline.
      </div>
    );
  }

  const pillars = referee.pillars || [
    { id: 'all', label: 'All Council (20)' },
    { id: 'intelligence', label: 'Intelligence Baseline' },
    { id: 'geopolitics', label: 'Geopolitics' },
    { id: 'macro', label: 'Macro & Energy' },
    { id: 'ai', label: 'AI & Tech Power' },
    { id: 'cycles', label: 'Cycles & Classics' },
    { id: 'extremes', label: 'Doomers vs. Optimists' },
  ];

  const valCount = referee.frameworks.filter((f) => f.verdict === 'VALIDATED').length;
  const mixCount = referee.frameworks.filter((f) => f.verdict === 'MIXED').length;
  const chlCount = referee.frameworks.filter((f) => f.verdict === 'CHALLENGED').length;

  const visibleFrameworks = referee.frameworks
    .filter((fw) => (activePillar === 'all' ? true : fw.pillar === activePillar))
    .filter((fw) => (verdictFilter === 'all' ? true : fw.verdict === verdictFilter));

  return (
    <div>
      {/* Editorial Hero */}
      <section className="editorial-hero" style={{ paddingBottom: 18, marginBottom: 22 }}>
        <div className="kicker">20-Framework Core Council + Falsified Extremes · Strict Anti-Sycophancy Grading</div>
        <h1 className="hero-headline" style={{ fontSize: 'clamp(25px, 3vw, 36px)' }}>
          Who Is Right vs. Who Is Getting Crushed by Live Odds?
        </h1>
        <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 960 }}>
          {referee.overall_regime_ruling}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <span className="tag tag-macro">{valCount} Strict Validated (≥85 · 0 Refuted)</span>
          <span className="tag tag-neutral">{mixCount} Mixed / Capped</span>
          <span className="tag tag-geopolitics">{chlCount} Challenged (Doomers &amp; Optimists)</span>
          <span className="tag tag-ai">SQLite 24h Cache ({referee.deepTrialCache?.activeCachedTrials ?? 0} warm)</span>
        </div>
      </section>

      {/* Pillar Filter Pills + Verdict Quick-Filter */}
      <div className="filters-toolbar" style={{ marginBottom: 16 }}>
        <div className="filter-pills">
          {pillars.map((p) => {
            const count =
              p.id === 'all'
                ? referee.frameworks.length
                : referee.frameworks.filter((f) => f.pillar === p.id).length;
            return (
              <button
                key={p.id}
                id={`pillar-${p.id}`}
                className={`filter-pill ${activePillar === p.id ? 'active' : ''}`}
                onClick={() => setActivePillar(p.id)}
              >
                {p.id === 'all' ? `All (${count})` : `${p.label} (${count})`}
              </button>
            );
          })}
        </div>

        <div className="filter-pills">
          {[
            { id: 'all', label: 'All Verdicts' },
            { id: 'VALIDATED', label: `Validated (${valCount})` },
            { id: 'MIXED', label: `Mixed (${mixCount})` },
            { id: 'CHALLENGED', label: `Challenged (${chlCount})` },
          ].map((v) => (
            <button
              key={v.id}
              className={`filter-pill ${verdictFilter === v.id ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '4px 10px' }}
              onClick={() => setVerdictFilter(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* 20-Card Core Council Grid */}
      <section className="council-grid" style={{ marginBottom: 28 }}>
        {visibleFrameworks.map((fw) => {
          const vs = verdictStyle(fw.verdict);
          const hs = fw.historyStats;
          return (
            <article
              key={fw.id}
              id={`council-card-${fw.id}`}
              className="council-card"
              onClick={() => setSelectedFramework(fw)}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span className={`tag ${pillarTagClass(fw.pillar)}`}>{fw.pillarLabel}</span>
                  <span
                    className="mono"
                    style={{
                      padding: '3px 8px',
                      borderRadius: 5,
                      fontSize: 11,
                      fontWeight: 700,
                      background: vs.bg,
                      color: vs.color,
                      border: `1px solid ${vs.border}`,
                    }}
                  >
                    {fw.verdict} · {fw.confidence_score}
                  </span>
                </div>

                <h2 className="serif" style={{ fontSize: 18, fontWeight: 600, margin: '0 0 3px', lineHeight: 1.25 }}>
                  {fw.shortName}
                </h2>
                <div style={{ fontSize: 11.8, color: 'var(--ink-muted)', marginBottom: 6 }}>
                  <em>{fw.work}</em> ({fw.year})
                </div>
                {fw.strictCapNote && (
                  <div
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      color: vs.color,
                      marginBottom: 7,
                      lineHeight: 1.35,
                    }}
                  >
                    {fw.strictCapNote}
                  </div>
                )}
                <p style={{ margin: 0, fontSize: 12.6, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  {fw.ruling_summary}
                </p>
              </div>

              <div>
                {/* 52-Week Mini Sparkline & YoY Shift */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    marginBottom: 10,
                  }}
                >
                  <MiniSparkline points={fw.history12m} color={vs.color} />
                  <div style={{ textAlign: 'right' }} className="mono">
                    <div style={{ fontSize: 10, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>52W Trend</div>
                    <div style={{ fontSize: 12, fontWeight: 600 }} className={hs?.delta1yPts >= 0 ? 'delta-up' : 'delta-down'}>
                      {hs?.delta1yPts >= 0 ? '+' : ''}
                      {hs?.delta1yPts} pts
                    </div>
                  </div>
                </div>

                {/* Card Action Row + Source Book Affiliate Placeholder */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ai)' }}>
                    Open 5-Step Deep Trial →
                  </span>
                  <a
                    href={fw.sourceBookUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      fontSize: 11.5,
                      color: 'var(--ink-muted)',
                      padding: '3px 8px',
                      borderRadius: 5,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                    }}
                    title="Affiliate-ready Source Book placeholder link (configure in canon_config.json)"
                  >
                    Source Book ↗
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* 52-Week Keyless Multi-Book Chart */}
      {referee.historyLedger && (
        <OneYearTrajectoryChart frameworks={referee.frameworks} ledger={referee.historyLedger} />
      )}

      {/* 4-Month Historical Market Right/Wrong Audit (Collapsible) */}
      {referee.backtest4m && (
        <section className="panel">
          <div className="panel-header" style={{ marginBottom: showAudit4m ? 12 : 0 }}>
            <div>
              <div className="kicker" style={{ marginBottom: 4 }}>
                4-Month Forward Forecast × Historical Market Right/Wrong Audit
              </div>
              <h2 className="panel-title" style={{ fontSize: 20 }}>
                {referee.backtest4m.forward4mWorld.headline}
              </h2>
            </div>
            <button className="btn" onClick={() => setShowAudit4m((v) => !v)}>
              {showAudit4m ? 'Collapse Audit' : 'Expand 4M Audit'}
            </button>
          </div>

          {showAudit4m && (
            <div>
              <div className="grid-2" style={{ gap: 12, marginBottom: 14 }}>
                {referee.backtest4m.checkpoints.map((cp) => (
                  <div
                    key={cp.window}
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: 13,
                      fontSize: 12.2,
                      lineHeight: 1.5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong className="mono">{cp.window}</strong>
                      <span className="tag tag-geopolitics">{cp.marketRuling}</span>
                    </div>
                    <div style={{ color: 'var(--ink-secondary)', marginBottom: 4 }}>
                      <strong style={{ color: 'var(--ink-primary)' }}>T₀:</strong> {cp.marketPricedAtT0}
                    </div>
                    <div style={{ color: 'var(--ink-secondary)' }}>
                      <strong style={{ color: 'var(--ink-primary)' }}>+4M:</strong> {cp.whatActuallyHappened4mLater}
                    </div>
                  </div>
                ))}
              </div>
              <div className="tldr-box geo-accent" style={{ marginBottom: 0 }}>
                <strong>April 2027 Contrarian Watch:</strong> {referee.backtest4m.forward4mWorld.historicalCaution}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Slide-Over 5-Step Deep Trial Dossier Drawer */}
      {selectedFramework && (
        <DeepTrialDrawer
          framework={selectedFramework}
          apiKeys={apiKeys}
          onClose={() => setSelectedFramework(null)}
        />
      )}
    </div>
  );
}
