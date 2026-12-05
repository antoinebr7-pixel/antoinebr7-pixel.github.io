import React, { useEffect, useState } from 'react';

function verdictStyle(verdict) {
  if (verdict === 'VALIDATED') return { bg: 'var(--macro-soft)', color: 'var(--macro)', border: 'var(--macro)' };
  if (verdict === 'CHALLENGED') return { bg: 'var(--geo-soft)', color: 'var(--geo)', border: 'var(--geo)' };
  return { bg: 'var(--amber-soft)', color: 'var(--amber)', border: 'var(--amber)' };
}

function claimBadge(status) {
  if (status === 'CONFIRMED') return { bg: 'var(--macro-soft)', color: 'var(--macro)' };
  if (status === 'REFUTED') return { bg: 'var(--geo-soft)', color: 'var(--geo)' };
  return { bg: 'var(--amber-soft)', color: 'var(--amber)' };
}

export default function DeepTrialDrawer({ framework, apiKeys, onClose }) {
  const [trial, setTrial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);

  async function fetchTrial(forceRefresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/canon/${encodeURIComponent(framework.id)}/deep-trial`, {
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
    if (framework?.id) fetchTrial(false);
  }, [framework?.id]);

  if (!framework) return null;

  const dossier = trial?.dossier;
  const vs = verdictStyle(dossier?.verdict || framework.verdict);

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Deep Trial Dossier">
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Sticky Drawer Header */}
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="tag tag-ai">{framework.pillarLabel}</span>
              <span className="tag tag-neutral">5-Step Deep Trial Dossier</span>
              {trial && (
                <span className={`tag ${trial.cached ? 'tag-macro' : 'tag-neutral'}`}>
                  {trial.cached ? 'SQLite 24h Cached' : 'Freshly Adjudicated'}
                </span>
              )}
            </div>
            <h2 className="serif" style={{ fontSize: 23, fontWeight: 500, margin: 0, lineHeight: 1.2 }}>
              {framework.title}
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 4 }}>
              {framework.author} · <em>{framework.work}</em> ({framework.year})
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <a
              href={framework.sourceBookUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
              style={{ fontSize: 12 }}
            >
              Source Book ↗
            </a>
            <button id="btn-close-drawer" className="btn" onClick={onClose}>
              ✕ Close
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="drawer-body">
          {loading && (
            <div style={{ padding: '48px 16px', textAlign: 'center' }}>
              <div className="serif" style={{ fontSize: 20, marginBottom: 6 }}>
                Convening 5-Step Deep Trial Tribunal…
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                Checking 24h SQLite cache &amp; weighing live Kalshi, Polymarket, Metaculus &amp; 6M macro exhibits.
              </div>
            </div>
          )}

          {error && (
            <div style={{ padding: 16, borderRadius: 8, border: '1px solid var(--down)', color: 'var(--down)' }}>
              Deep Trial failed: {error}
            </div>
          )}

          {!loading && dossier && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Top Verdict Banner */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  padding: 16,
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: `1px solid ${vs.border}`,
                }}
              >
                <div style={{ maxWidth: 540 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: vs.color, marginBottom: 4 }}>
                    Tribunal Ruling · {trial.provider}
                  </div>
                  <div style={{ fontSize: 14, lineHeight: 1.55 }}>{dossier.headline_ruling}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 10.5, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>Confidence</div>
                    <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: vs.color }}>
                      {dossier.confidence_score}/100
                    </div>
                  </div>
                  <span
                    className="mono"
                    style={{
                      padding: '6px 12px',
                      borderRadius: 7,
                      fontWeight: 700,
                      fontSize: 12.5,
                      background: vs.bg,
                      color: vs.color,
                      border: `1px solid ${vs.border}`,
                    }}
                  >
                    {dossier.verdict}
                  </span>
                </div>
              </div>

              {/* STEP 1: Falsifiable Claims */}
              <section className="drawer-section">
                <div className="drawer-step-kicker">Step 01 · Falsifiable Claims Audit</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {dossier.step1_falsifiable_claims.map((c, idx) => {
                    const cb = claimBadge(c.status);
                    return (
                      <div
                        key={idx}
                        style={{
                          padding: '11px 14px',
                          borderRadius: 8,
                          background: 'var(--bg-elevated)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                          <strong style={{ fontSize: 13.2, lineHeight: 1.4 }}>{c.claim}</strong>
                          <span
                            className="mono"
                            style={{
                              padding: '2px 8px',
                              borderRadius: 5,
                              fontSize: 10.5,
                              fontWeight: 700,
                              background: cb.bg,
                              color: cb.color,
                              flexShrink: 0,
                            }}
                          >
                            {c.status}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.2, color: 'var(--ink-secondary)', marginTop: 4 }}>
                          {c.evidence_note}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* STEP 2 & STEP 3: Defense vs. Prosecution Side-by-Side */}
              <section className="grid-2" style={{ gap: 14 }}>
                <div className="drawer-section" style={{ borderColor: 'var(--macro)' }}>
                  <div className="drawer-step-kicker" style={{ color: 'var(--macro)' }}>
                    Step 02 · Defense Brief (Proving Case)
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 12.8, color: 'var(--ink-secondary)' }}>
                    {dossier.step2_defense_brief.thesis}
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {dossier.step2_defense_brief.exhibits.map((ex, i) => (
                      <div key={i} style={{ paddingTop: i > 0 ? 8 : 0, borderTop: i > 0 ? '1px dashed var(--border)' : 'none' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ fontSize: 12.2 }}>
                            <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 4 }}>[{ex.source}]</span>
                            {ex.contract}
                          </strong>
                          <span className="mono delta-up" style={{ fontSize: 11.5, fontWeight: 600, flexShrink: 0 }}>
                            {ex.metric}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.8, color: 'var(--ink-secondary)', marginTop: 2 }}>{ex.argument}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="drawer-section" style={{ borderColor: 'var(--geo)' }}>
                  <div className="drawer-step-kicker" style={{ color: 'var(--geo)' }}>
                    Step 03 · Prosecution Brief (Cross-Examination)
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 12.8, color: 'var(--ink-secondary)' }}>
                    {dossier.step3_prosecution_brief.thesis}
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {dossier.step3_prosecution_brief.exhibits.map((ex, i) => (
                      <div key={i} style={{ paddingTop: i > 0 ? 8 : 0, borderTop: i > 0 ? '1px dashed var(--border)' : 'none' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ fontSize: 12.2 }}>
                            <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 4 }}>[{ex.source}]</span>
                            {ex.contract}
                          </strong>
                          <span className="mono delta-down" style={{ fontSize: 11.5, fontWeight: 600, flexShrink: 0 }}>
                            {ex.metric}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.8, color: 'var(--ink-secondary)', marginTop: 2 }}>{ex.argument}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* STEP 4: Tetlock Crux Contract Callout */}
              <section
                style={{
                  padding: 18,
                  borderRadius: 12,
                  background: 'var(--ai-soft)',
                  border: '1px solid var(--ai)',
                }}
              >
                <div className="drawer-step-kicker" style={{ color: 'var(--ai)' }}>
                  Step 04 · Tetlock Crux Contract (The Single Verdict-Flipping Market)
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                  <strong style={{ fontSize: 15 }}>
                    <span className="mono" style={{ fontSize: 12, marginRight: 6 }}>[{dossier.step4_tetlock_crux.source}]</span>
                    {dossier.step4_tetlock_crux.contract_title}
                  </strong>
                  <span className="mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--ai)' }}>
                    {dossier.step4_tetlock_crux.current_probability}
                  </span>
                </div>
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 7,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    fontSize: 12.8,
                    marginBottom: 8,
                  }}
                >
                  <strong>Verdict-Flip Threshold:</strong> {dossier.step4_tetlock_crux.flip_threshold}
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  {dossier.step4_tetlock_crux.why_it_is_the_crux}
                </p>
              </section>

              {/* STEP 5: 2030 World Projection */}
              <section className="drawer-section">
                <div className="drawer-step-kicker">Step 05 · 2030 World Projection (If {framework.shortName} Dominates)</div>
                <div className="tldr-box" style={{ marginBottom: 14 }}>
                  {dossier.step5_world_2030_projection.if_author_is_right}
                </div>
                <div className="grid-3" style={{ gap: 12, marginBottom: 12 }}>
                  <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--geo)', marginBottom: 4 }}>
                      Geopolitics 2030
                    </div>
                    <div style={{ fontSize: 12.3, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {dossier.step5_world_2030_projection.geopolitics_2030}
                    </div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--macro)', marginBottom: 4 }}>
                      Money &amp; Assets 2030
                    </div>
                    <div style={{ fontSize: 12.3, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {dossier.step5_world_2030_projection.money_and_assets_2030}
                    </div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ai)', marginBottom: 4 }}>
                      AI &amp; Society 2030
                    </div>
                    <div style={{ fontSize: 12.3, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {dossier.step5_world_2030_projection.ai_and_society_2030}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 12.2, color: 'var(--ink-secondary)' }}>
                  <strong>Measurable 2027 Early Signposts:</strong>
                  <ul style={{ margin: '5px 0 0', paddingLeft: 18 }}>
                    {dossier.step5_world_2030_projection.early_signposts_2027.map((sp, i) => (
                      <li key={i}>{sp}</li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Drawer Footer Controls */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border)',
                  fontSize: 11.5,
                  color: 'var(--ink-muted)',
                }}
              >
                <span className="mono">
                  Cached in SQLite until {trial.expiresAt ? new Date(trial.expiresAt).toLocaleString() : '24h'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn" onClick={() => setShowPrompt((v) => !v)}>
                    {showPrompt ? 'Hide Prompt' : 'Inspect deep_trial_referee Prompt'}
                  </button>
                  <button className="btn btn-primary" onClick={() => fetchTrial(true)}>
                    ↻ Re-run Deep Trial (Bypass Cache)
                  </button>
                </div>
              </div>

              {showPrompt && (
                <pre
                  className="mono"
                  style={{
                    margin: 0,
                    padding: 12,
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    fontSize: 11,
                    whiteSpace: 'pre-wrap',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {trial.promptTemplate}
                </pre>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
