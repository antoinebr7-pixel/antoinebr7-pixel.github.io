import React, { useState } from 'react';

const SUGGESTED_PROMPTS = [
  'If Strait of Hormuz reopens before Q2 2027, how do Oil, BTC, and Gold reprice?',
  'Why is Gold holding up better than Bitcoin over the last 6 months?',
  'Connect Middle East energy stress & Taiwan risk to AI hyperscaler capex',
  'What is the biggest divergence between Metaculus AI timelines and markets?',
];

function renderToneColor(tone) {
  if (tone === 'amber') return 'var(--amber)';
  if (tone === 'terracotta') return 'var(--geo)';
  if (tone === 'cobalt') return 'var(--ai)';
  return 'var(--macro)';
}

export default function BigPictureView({ data, apiKeys, onNavigate }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);

  const { synthesis } = data.bigPicture;

  async function askSignalDesk(customQuestion) {
    const q = (customQuestion ?? question).trim();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, focus: 'all', apiKeys }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setResponse(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Editorial Hero */}
      <section className="editorial-hero">
        <div className="kicker">Executive Cross-Market Synthesis · {synthesis.regimeTag}</div>
        <h1 className="hero-headline">{synthesis.headline}</h1>
        <div className="hero-meta">
          <span>
            Synthesized from{' '}
            <strong className="mono">{data.filterAudit.includedCount}</strong> strategic markets
            across Kalshi, Polymarket &amp; Metaculus
          </span>
          <span>·</span>
          <span>
            <strong className="mono">
              {data.filterAudit.excludedCount.toLocaleString()}
            </strong>{' '}
            sports &amp; entertainment markets stripped
          </span>
          <span>·</span>
          <button
            id="btn-jump-causal"
            className="btn"
            style={{ padding: '4px 10px', fontSize: '12px' }}
            onClick={() => onNavigate('causal')}
          >
            Open Interactive Causal Map →
          </button>
        </div>
      </section>

      {/* Three Regime Gauges */}
      <section className="grid-3" style={{ marginBottom: 24 }}>
        {synthesis.regimes.map((r) => (
          <div key={r.id} className="regime-card">
            <div className="regime-top">
              <span className="regime-name">{r.label}</span>
              <span className="regime-score" style={{ color: renderToneColor(r.tone) }}>
                {r.score}
                <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 400 }}>/100</span>
              </span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{ width: `${r.score}%`, background: renderToneColor(r.tone) }}
              />
            </div>
            <div className="regime-caption">{r.caption}</div>
          </div>
        ))}
      </section>

      {/* Two Main Big Picture Pillars: Geopolitics/Macro AND AI */}
      <section className="grid-2" style={{ marginBottom: 24 }}>
        {/* Pillar 1: Geopolitics & Macro */}
        <article className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">{synthesis.macroGeopolitics.title}</h2>
              <div className="panel-sub">Hormuz · Oil · Fed &amp; USD · BTC &amp; Gold 6M Trajectory</div>
            </div>
            <span className="tag tag-geopolitics">Geopolitics × Macro</span>
          </div>

          <div className="tldr-box geo-accent">{synthesis.macroGeopolitics.tldr}</div>

          <div className="dot-list">
            {synthesis.macroGeopolitics.dots.map((d) => (
              <div key={d.step} className="dot-step">
                <div className="dot-step-head">
                  <span className="dot-step-label">{d.step}</span>
                  <span className="dot-step-signal">{d.signal}</span>
                </div>
                <p className="dot-step-meaning">{d.meaning}</p>
              </div>
            ))}
          </div>
        </article>

        {/* Pillar 2: AI & Compute */}
        <article className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">{synthesis.aiBigPicture.title}</h2>
              <div className="panel-sub">AGI Timelines · Superhuman Coding · Taiwan Chips · Weight Security</div>
            </div>
            <span className="tag tag-ai">AI × Compute</span>
          </div>

          <div className="tldr-box ai-accent">{synthesis.aiBigPicture.tldr}</div>

          <div className="dot-list">
            {synthesis.aiBigPicture.dots.map((d) => (
              <div key={d.step} className="dot-step">
                <div className="dot-step-head">
                  <span className="dot-step-label">{d.step}</span>
                  <span className="dot-step-signal">{d.signal}</span>
                </div>
                <p className="dot-step-meaning">{d.meaning}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Cross-Market Divergences */}
      <section className="panel" style={{ marginBottom: 24 }}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Where Markets &amp; Forecasters Disagree</h2>
            <div className="panel-sub">
              Highest-signal structural tensions across prediction markets, spot prices, and Metaculus timelines
            </div>
          </div>
          <span className="tag tag-neutral">Alpha Signals</span>
        </div>

        <div className="divergence-grid">
          {synthesis.divergences.map((div) => (
            <div key={div.title} className="divergence-item">
              <strong style={{ fontSize: 14.5, lineHeight: 1.3 }}>{div.title}</strong>
              <div className="divergence-pair">
                <span>{div.left}</span>
                <span className="vs-divider">vs.</span>
                <span>{div.right}</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {div.insight}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Ask the Signal Desk */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Ask the Signal Desk</h2>
            <div className="panel-sub">
              Query the live odds + 6-month macro dataset. Uses your Gemini/OpenAI/Anthropic key if set,
              or Meridian&apos;s built-in synthesis engine automatically.
            </div>
          </div>
          <span className="tag tag-macro">
            {apiKeys?.geminiApiKey || apiKeys?.openaiApiKey || apiKeys?.anthropicApiKey || data.llmConfigured
              ? 'LLM Enabled'
              : 'Built-in Engine'}
          </span>
        </div>

        <form
          className="ask-bar"
          onSubmit={(e) => {
            e.preventDefault();
            askSignalDesk();
          }}
        >
          <input
            id="ask-signal-input"
            className="ask-input"
            type="text"
            placeholder="e.g., What does low Hormuz reopening odds + weak BTC mean for Q1 2027?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button id="ask-signal-submit" type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Synthesizing…' : 'Synthesize'}
          </button>
        </form>

        <div className="prompt-chips">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              className="prompt-chip"
              onClick={() => {
                setQuestion(p);
                askSignalDesk(p);
              }}
            >
              {p}
            </button>
          ))}
        </div>

        {error && (
          <div style={{ marginTop: 12, color: 'var(--down)', fontSize: 13 }}>
            Synthesis error: {error}
          </div>
        )}

        {response && (
          <div className="briefing-output">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 10,
                fontSize: 11.5,
                color: 'var(--ink-muted)',
                borderBottom: '1px solid var(--border)',
                paddingBottom: 6,
              }}
            >
              <span>Engine: {response.provider}</span>
              <span>Mode: {response.mode === 'llm' ? 'Live LLM Memo' : 'Deterministic Cross-Market'}</span>
            </div>
            {response.answer}
          </div>
        )}
      </section>
    </div>
  );
}
