import React, { useEffect, useState } from 'react';
import BookNewsLensPanel from './BookNewsLensPanel.jsx';

function gradeToneClass(grade = '') {
  if (grade.startsWith('A') || grade === 'B+') return 'grade-high';
  if (grade.startsWith('B') || grade.startsWith('C')) return 'grade-mid';
  return 'grade-low';
}

function verdictTagClass(verdict) {
  if (verdict === 'VALIDATED') return 'tag-valid';
  if (verdict === 'CHALLENGED') return 'tag-challenged';
  return 'tag-mixed';
}

function claimStatusTag(status) {
  if (status === 'CONFIRMED') return 'tag-valid';
  if (status === 'REFUTED') return 'tag-challenged';
  return 'tag-mixed';
}

export default function BookDossierDrawer({ book, apiKeys, onCompareBook, initialTab = 'audit', onClose }) {
  const [activeDrawerTab, setActiveDrawerTab] = useState(initialTab);
  const [trial, setTrial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedBadge, setCopiedBadge] = useState(false);

  async function fetchTrial(forceRefresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/canon/${encodeURIComponent(book.id)}/deep-trial`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKeys, forceRefresh }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setTrial(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setActiveDrawerTab(initialTab || 'audit');
    if (book?.id) fetchTrial(false);
  }, [book?.id]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!book) return null;

  const dossier = trial?.dossier;
  const brier = book.brierMetrics || {};
  const bss = brier.brierSkillScore ?? 0;
  const badgeMarkdown = `**Meridian Book Scoreboard — _${book.bookTitle}_ (${book.year})** | Falsifiability: **${book.falsifiabilityGrade}** | 1Y Live Market Score: **${book.confidence_score}/100 (${book.verdict})** | BSS: **${bss >= 0 ? '+' : ''}${bss.toFixed(2)}**`;

  function handleCopyBadge() {
    navigator.clipboard?.writeText(badgeMarkdown);
    setCopiedBadge(true);
    setTimeout(() => setCopiedBadge(false), 1800);
  }

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Book Accountability Dossier: ${book.bookTitle}`}
    >
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Sticky Book Header */}
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="tag tag-neutral">{book.pillarLabel}</span>
              <span className="tag tag-info">Locked {book.edition}</span>
              <span className={`tag ${verdictTagClass(book.verdict)}`}>{book.verdict}</span>
              {trial && (
                <span className="tag tag-neutral">
                  {trial.cached ? '24h SQLite Cached' : 'Fresh Tribunal'}
                </span>
              )}
            </div>
            <h2 className="display" style={{ fontSize: 25, fontWeight: 500, margin: '0 0 4px', lineHeight: 1.18 }}>
              {book.bookTitle || book.title}
            </h2>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              {book.author} · {book.publishedDate} · {book.publisher}
              {book.isbn13 && book.isbn13 !== 'N/A (Open Monograph)' && (
                <span className="mono" style={{ marginLeft: 8, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  ISBN {book.isbn13}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
            <a
              href={`/api/books/${encodeURIComponent(book.id)}/audit.json`}
              download={`${book.id}-audit.json`}
              className="btn"
              title="Download CFA-style JSON audit report"
            >
              Export JSON
            </a>
            <a
              href={book.sourceBookUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Source ↗
            </a>
            <button id="btn-close-dossier" className="btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        {/* Drawer Mode Switcher */}
        <div className="drawer-mode-bar">
          <div className="segmented-tabs" role="tablist" aria-label="Book dossier mode">
            <button
              id="drawer-tab-audit"
              type="button"
              role="tab"
              aria-selected={activeDrawerTab === 'audit'}
              className={`segmented-tab ${activeDrawerTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveDrawerTab('audit')}
            >
              Accountability Audit
            </button>
            <button
              id="drawer-tab-news-lens"
              type="button"
              role="tab"
              aria-selected={activeDrawerTab === 'news'}
              className={`segmented-tab ${activeDrawerTab === 'news' ? 'active' : ''}`}
              onClick={() => setActiveDrawerTab('news')}
            >
              Read News Through This Book
            </button>
          </div>

          {onCompareBook && (
            <button
              type="button"
              className="btn"
              style={{ fontSize: 11.5, padding: '5px 10px' }}
              onClick={() => onCompareBook(book)}
            >
              Compare Side-by-Side →
            </button>
          )}
        </div>

        {/* Scrollable Dossier Body */}
        <div className="drawer-body">
          {activeDrawerTab === 'news' ? (
            <BookNewsLensPanel
              book={book}
              apiKeys={apiKeys}
              onCompareBook={onCompareBook}
            />
          ) : (
            <>
          {/* Paired Goodhart-Proof Metrics (incl. Horizon-Adjusted Age Difficulty) */}
          <section className="drawer-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div className="drawer-kicker" style={{ marginBottom: 0 }}>
                Paired Goodhart-Proof Scorecard (Immutable 1st-Edition Audit)
              </div>
              {book.rankings && (
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                  Rank <strong>#{book.rankings.yearRank}/{book.rankings.yearCohortSize}</strong> in {book.year} ·{' '}
                  <strong>#{book.rankings.overallRankHorizon}/{book.rankings.totalCatalog}</strong> All-Time (Horizon)
                </div>
              )}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div className="kpi-cell">
                <div className="kpi-label">Falsifiability</div>
                <div className={`kpi-value ${gradeToneClass(book.falsifiabilityGrade)}`}>
                  {book.falsifiabilityGrade}
                </div>
                <div className="kpi-sub mono">{book.falsifiabilityScore}/100 Popper</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Horizon-Adj</div>
                <div className="kpi-value" style={{ color: 'var(--accent)' }}>
                  {book.horizonAdjustedScore ?? book.confidence_score}/100
                </div>
                <div className="kpi-sub mono">
                  {book.horizonMetrics?.horizonTier} ({book.horizonMetrics?.ageAdjustmentPts >= 0 ? '+' : ''}
                  {book.horizonMetrics?.ageAdjustmentPts ?? 0}pt)
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">1Y Live Raw</div>
                <div className="kpi-value">{book.confidence_score}/100</div>
                <div className="kpi-sub">{book.verdict}</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Brier Skill (BSS)</div>
                <div className={`kpi-value ${bss >= 0.15 ? 'delta-up' : bss < 0 ? 'delta-down' : ''}`}>
                  {bss >= 0 ? '+' : ''}
                  {bss.toFixed(2)}
                </div>
                <div className="kpi-sub mono">
                  BS {brier.brierScore?.toFixed(2)} vs {brier.naiveBaselineBrier?.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Publication-to-2026 Lifecycle & Decay Curve */}
            {book.lifecycle && (
              <div
                style={{
                  padding: '12px 14px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: 14,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                  <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                    Prediction Shelf-Life &amp; Decay ({book.year} → 2026)
                  </span>
                  <div className="mono" style={{ fontSize: 11.5, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>Initial: <strong>{book.lifecycle.initialScore}</strong></span>
                    <span>Peak: <strong>{book.lifecycle.peakScore}</strong> ({book.lifecycle.peakYear})</span>
                    <span>
                      {book.lifecycle.brokeYear ? (
                        <strong className="delta-down">Broke {book.lifecycle.brokeYear} (+{book.lifecycle.yearsUntilBreak}y)</strong>
                      ) : (
                        <strong className="delta-up">Still Holding</strong>
                      )}
                    </span>
                    <span>Held: <strong>{book.lifecycle.validDurationYears}y</strong> ({book.lifecycle.shelfLifePct}%)</span>
                  </div>
                </div>

                {Array.isArray(book.lifecycle.timeline) && book.lifecycle.timeline.length >= 2 && (() => {
                  const pts = book.lifecycle.timeline;
                  const W = 720;
                  const H = 126;
                  const pL = 34;
                  const pR = 24;
                  const pT = 16;
                  const pB = 26;
                  const minY = pts[0].year;
                  const maxY = Math.max(minY + 0.5, pts[pts.length - 1].year);
                  const mx = (yr) => pL + ((yr - minY) / (maxY - minY)) * (W - pL - pR);
                  const my = (sc) => pT + ((100 - Math.max(10, Math.min(100, sc))) / 90) * (H - pT - pB);
                  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mx(p.year).toFixed(1)} ${my(p.score).toFixed(1)}`).join(' ');
                  return (
                    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto' }}>
                      {[20, 50, 85].map((v) => (
                        <g key={v}>
                          <line x1={pL} y1={my(v)} x2={W - pR} y2={my(v)} stroke="var(--border)" strokeDasharray={v === 50 ? '3 3' : undefined} />
                          <text x={pL - 6} y={my(v) + 3} textAnchor="end" fontSize="9.5" fill="var(--ink-muted)" className="mono">{v}</text>
                        </g>
                      ))}
                      {book.lifecycle.brokeYear && (
                        <line
                          x1={mx(book.lifecycle.brokeYear)}
                          y1={pT}
                          x2={mx(book.lifecycle.brokeYear)}
                          y2={H - pB}
                          stroke="var(--challenged)"
                          strokeDasharray="3 2"
                          strokeWidth="1.4"
                        />
                      )}
                      <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" />
                      {pts.map((p, idx) => (
                        <g key={idx}>
                          <circle cx={mx(p.year)} cy={my(p.score)} r="3.6" fill={book.lifecycle.brokeYear && Math.round(p.year) === book.lifecycle.brokeYear ? 'var(--challenged)' : 'var(--accent)'} stroke="var(--bg-surface)" strokeWidth="1.4" />
                          <text x={mx(p.year)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="var(--ink-muted)" className="mono">
                            {Math.floor(p.year)}
                          </text>
                        </g>
                      ))}
                    </svg>
                  );
                })()}

                <div style={{ fontSize: 12.2, color: 'var(--ink-secondary)', marginTop: 6 }}>
                  {book.lifecycle.decayNote}
                </div>
              </div>
            )}

            {/* Calibration vs Resolution Decomposition */}
            <div className="grid-2" style={{ gap: 14, marginBottom: 12 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>Calibration</span>
                  <span className="mono" style={{ fontWeight: 700 }}>{brier.calibrationScore ?? 50}/100</span>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{
                      width: `${brier.calibrationScore ?? 50}%`,
                      background: (brier.calibrationScore ?? 50) >= 70 ? 'var(--valid)' : (brier.calibrationScore ?? 50) >= 45 ? 'var(--mixed)' : 'var(--challenged)',
                    }}
                  />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>Resolution (Anti-50% Hedge)</span>
                  <span className="mono" style={{ fontWeight: 700 }}>{brier.resolutionScore ?? 50}/100</span>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{
                      width: `${brier.resolutionScore ?? 50}%`,
                      background: 'var(--info)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              <strong>Falsifiability Rationale:</strong> {book.falsifiabilityRationale}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 6 }}>
              <strong>Liquidity-Weighted Venue:</strong> {book.liquidityFloor?.primaryVenue} — {book.liquidityFloor?.liquidityNote}
            </div>
          </section>

          {/* Escape-Hatch & Belief-System Defense Audit */}
          <section className="drawer-section">
            <div className="drawer-kicker">Tetlock Escape-Hatch &amp; Updating Audit</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {book.escapeHatches?.length ? (
                book.escapeHatches.map((eh) => (
                  <span key={eh} className="tag tag-challenged">
                    Escape Hatch: {eh}
                  </span>
                ))
              ) : (
                <span className="tag tag-valid">Zero Rubber-Band Escape Hatches Detected</span>
              )}
              {book.updatingCredit?.status === 'HONEST_UPDATER' && (
                <span className="tag tag-valid">Bayesian Updating Credit</span>
              )}
            </div>
            <p style={{ margin: '0 0 6px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              {book.escapeHatchDetail}
            </p>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              <strong>Postmortem Status:</strong> {book.updatingCredit?.note}
            </div>
          </section>

          {/* Locked 1st-Edition Claims Table */}
          <section className="drawer-section">
            <div className="drawer-kicker">Immutable 1st-Edition Claims Snapshot (Anti-Silent-Revision Lock)</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(book.lockedFirstEditionClaims || []).map((c, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 6 }}>
                    <strong style={{ fontSize: 13.5, lineHeight: 1.4 }}>{c.claim}</strong>
                    <span className={`tag mono ${claimStatusTag(c.status)}`} style={{ flexShrink: 0 }}>
                      {c.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 6 }}>
                    {c.liveMarketCheck}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <span>{c.section}</span>
                    <span>Window: {c.deadline}</span>
                    <span>Pub-Day Baseline: {c.pubDayBaselineProb}%</span>
                    <span>Book Implied: {c.bookImpliedProb}%</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 1-Year Intermediate Signposts (CFA Decomposition) */}
          <section className="drawer-section">
            <div className="drawer-kicker">1-Year Observable Signposts (Defeating Horizon Dodging)</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(book.signposts1y || []).map((sp, i) => (
                <li key={i}>{sp}</li>
              ))}
            </ul>
          </section>

          {/* On-Demand 5-Step Adversarial Deep Trial */}
          <section className="drawer-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
              <div className="drawer-kicker" style={{ marginBottom: 0 }}>
                5-Step Adversarial Deep Trial Tribunal
              </div>
              <button
                className="btn"
                style={{ fontSize: 11.5, padding: '4px 10px' }}
                onClick={() => fetchTrial(true)}
                disabled={loading}
              >
                {loading ? 'Adjudicating…' : '↻ Re-run Trial'}
              </button>
            </div>

            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 0' }}>
                <div className="skeleton" style={{ height: 18, width: '65%' }} />
                <div className="skeleton" style={{ height: 64, width: '100%' }} />
                <div className="skeleton" style={{ height: 64, width: '100%' }} />
              </div>
            )}

            {error && (
              <div style={{ color: 'var(--challenged)', fontSize: 13 }}>
                Unable to run Deep Trial: {error}
              </div>
            )}

            {!loading && dossier && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    padding: '12px 14px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: 13.5,
                    lineHeight: 1.55,
                  }}
                >
                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)', marginBottom: 4 }}>
                    RULING · {trial.provider}
                  </div>
                  {dossier.headline_ruling}
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div
                    style={{
                      padding: 14,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--valid)', marginBottom: 6 }}>
                      DEFENSE BRIEF (STEELMAN)
                    </div>
                    <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {dossier.step2_defense_brief.thesis}
                    </p>
                    {dossier.step2_defense_brief.exhibits.map((ex, i) => (
                      <div key={i} style={{ paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong>[{ex.source}] {ex.contract}</strong>
                          <span className="mono delta-up">{ex.metric}</span>
                        </div>
                        <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{ex.argument}</div>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      padding: 14,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--challenged)', marginBottom: 6 }}>
                      PROSECUTION BRIEF (CROSS-EXAMINATION)
                    </div>
                    <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {dossier.step3_prosecution_brief.thesis}
                    </p>
                    {dossier.step3_prosecution_brief.exhibits.map((ex, i) => (
                      <div key={i} style={{ paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong>[{ex.source}] {ex.contract}</strong>
                          <span className="mono delta-down">{ex.metric}</span>
                        </div>
                        <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{ex.argument}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tetlock Crux Contract */}
                <div
                  style={{
                    padding: 14,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>
                    TETLOCK CRUX CONTRACT (SINGLE VERDICT FLIPPER)
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
                    <strong style={{ fontSize: 14 }}>
                      [{dossier.step4_tetlock_crux.source}] {dossier.step4_tetlock_crux.contract_title}
                    </strong>
                    <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                      {dossier.step4_tetlock_crux.current_probability}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 4 }}>
                    <strong>Flip Threshold:</strong> {dossier.step4_tetlock_crux.flip_threshold}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {dossier.step4_tetlock_crux.why_it_is_the_crux}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Free Point-of-Choice Badge Preview */}
          <section className="drawer-section">
            <div className="drawer-kicker">Zero-Friction Point-of-Choice Badge (Amazon / Goodreads / Podcast Companion)</div>
            <div className="poc-badge">
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent)', marginBottom: 3 }}>
                  Meridian Live Book Scoreboard
                </div>
                <div className="display" style={{ fontSize: 16, fontWeight: 600 }}>
                  {book.bookTitle} ({book.year})
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {book.author} · {book.edition}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="score-tile" style={{ minWidth: 62 }}>
                  <div className="score-tile-label">Falsif.</div>
                  <div className={`score-tile-val ${gradeToneClass(book.falsifiabilityGrade)}`}>
                    {book.falsifiabilityGrade}
                  </div>
                </div>
                <div className="score-tile" style={{ minWidth: 68 }}>
                  <div className="score-tile-label">1Y Live</div>
                  <div className="score-tile-val">{book.confidence_score}</div>
                </div>
                <button className="btn btn-primary" onClick={handleCopyBadge}>
                  {copiedBadge ? 'Copied ✓' : 'Copy Badge'}
                </button>
              </div>
            </div>
          </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
