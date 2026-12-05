import React, { useState } from 'react';

export default function AuditCustomBookModal({ apiKeys, onClose }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [thesis, setThesis] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !thesis.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/referee/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, author, year, thesis, apiKeys }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setResult(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Audit Any Predictive Book">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div>
            <div className="editorial-kicker" style={{ marginBottom: 4 }}>On-Demand First-Edition Audit</div>
            <h2 className="display" style={{ fontSize: 24, margin: 0 }}>
              Audit Any Predictive Nonfiction Book
            </h2>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--ink-secondary)' }}>
          Enter a specific book title, edition year, and its core predictive claim. Meridian scans for rubber-band escape hatches, assigns an upfront Falsifiability Grade (A–F), and checks it against live Dec 2026 markets.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Book Title *
            </label>
            <input
              id="custom-book-title"
              className="input-field"
              style={{ width: '100%' }}
              placeholder="e.g., The Next 100 Years / The Big Print / Superintelligence"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                Author
              </label>
              <input
                id="custom-book-author"
                className="input-field"
                style={{ width: '100%' }}
                placeholder="e.g., George Friedman"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                1st Edition Year
              </label>
              <input
                id="custom-book-year"
                className="input-field"
                style={{ width: '100%' }}
                placeholder="e.g., 2009"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Core 1st-Edition Predictive Claim(s) *
            </label>
            <textarea
              id="custom-book-thesis"
              className="input-field"
              style={{ width: '100%', minHeight: 92, resize: 'vertical' }}
              placeholder="Include specific dates, price/probability targets, or causal mechanisms (or paste the jacket blurb to test its falsifiability)..."
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button id="btn-submit-book-audit" type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Auditing…' : 'Run Falsifiability & Market Audit'}
            </button>
          </div>
        </form>

        {error && (
          <div style={{ marginTop: 14, color: 'var(--challenged)', fontSize: 13 }}>
            Audit failed: {error}
          </div>
        )}

        {result && (
          <div
            style={{
              marginTop: 18,
              padding: 16,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <div className="display" style={{ fontSize: 18, fontWeight: 600 }}>
                  {result.bookTitle} ({result.year})
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{result.author}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="score-tile" style={{ minWidth: 64 }}>
                  <div className="score-tile-label">Falsif.</div>
                  <div className="score-tile-val">{result.falsifiabilityGrade}</div>
                </div>
                <div className="score-tile" style={{ minWidth: 68 }}>
                  <div className="score-tile-label">Live</div>
                  <div className="score-tile-val">{result.liveMarketScore}</div>
                </div>
              </div>
            </div>

            {result.detectedEscapeHatches?.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {result.detectedEscapeHatches.map((eh) => (
                  <span key={eh} className="tag tag-challenged">{eh}</span>
                ))}
              </div>
            )}

            <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              {result.ruling_summary}
            </p>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              <div><strong className="delta-up">Strengths:</strong> {result.what_it_got_right?.join(' ')}</div>
              <div style={{ marginTop: 4 }}><strong className="delta-down">Audit Flags:</strong> {result.what_it_got_wrong?.join(' ')}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
