import React, { useEffect, useMemo, useRef, useState } from 'react';
import AgentTracePanel from './AgentTracePanel.jsx';

const QUICK_TOPICS = [
  "Today's Top News",
  'Middle East & Oil',
  'AI & Semiconductors',
  'Fed, Inflation & Markets',
  'China & Tariffs',
];

function fitBadgeMeta(fit) {
  if (fit === 'EXPLAINS_WELL') return { label: 'Explains Well', cls: 'tag-valid' };
  if (fit === 'CONTRADICTS') return { label: 'Contradicts / Breaks', cls: 'tag-challenged' };
  if (fit === 'BLIND_SPOT') return { label: 'Blind Spot', cls: 'tag-info' };
  return { label: 'Partial Fit', cls: 'tag-mixed' };
}

function overallVerdictMeta(verdict) {
  if (verdict === 'HIGH_EXPLANATORY_POWER') {
    return { label: 'High Explanatory Power Today', cls: 'tag-valid' };
  }
  if (verdict === 'STRAINED_BY_FACTS') {
    return { label: 'Strained by Today’s Facts', cls: 'tag-challenged' };
  }
  if (verdict === 'BLIND_SPOT_EXPOSED') {
    return { label: 'Blind Spots Exposed', cls: 'tag-info' };
  }
  return { label: 'Selective Fit', cls: 'tag-mixed' };
}

function formatStoryDate(val) {
  if (!val) return '';
  const ms = Date.parse(val);
  if (Number.isNaN(ms)) return val;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTimeRemaining(iso) {
  if (!iso) return 'scheduled';
  const ms = Date.parse(iso) - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return 'soon';
  const hrs = Math.max(1, Math.round(ms / (60 * 60 * 1000)));
  return `in ~${hrs}h`;
}

export default function BookNewsLensPanel({ book, apiKeys = {}, onCompareBook }) {
  const [topic, setTopic] = useState("Today's Top News");
  const [articleUrl, setArticleUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [fitFilter, setFitFilter] = useState('ALL');
  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);

  const isReadOnly = result?.edition?.publicReadOnly !== false;

  async function runLens({ targetTopic = topic, targetUrl = articleUrl, forceRefresh = false } = {}) {
    if (!book?.id) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setError(null);
    setSteps([]);
    setFitFilter('ALL');

    try {
      let res;
      if (!isReadOnly && (forceRefresh || targetUrl.trim() || apiKeys?.geminiApiKey || apiKeys?.openaiApiKey || apiKeys?.anthropicApiKey)) {
        res = await fetch(`/api/books/${encodeURIComponent(book.id)}/news-lens`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: targetTopic,
            articleUrl: targetUrl.trim(),
            forceRefresh,
            apiKeys,
          }),
          signal: controller.signal,
        });
      } else {
        const qs = new URLSearchParams();
        if (targetTopic) qs.set('topic', targetTopic);
        res = await fetch(
          `/api/books/${encodeURIComponent(book.id)}/news-lens?${qs.toString()}`,
          { signal: controller.signal }
        );
      }

      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error) msg = errJson.error;
        } catch {
          // keep HTTP status
        }
        throw new Error(msg);
      }

      const payload = await res.json();
      setResult(payload);
      setSteps(payload.agentTrace || []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Failed to load News Lens edition');
    } finally {
      if (abortRef.current === controller) {
        setRunning(false);
      }
    }
  }

  useEffect(() => {
    setResult(null);
    setSteps([]);
    setError(null);
    setTopic("Today's Top News");
    setArticleUrl('');
    setShowUrlInput(false);
    runLens({ targetTopic: "Today's Top News", targetUrl: '', forceRefresh: false });

    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [book?.id]);

  const stories = result?.stories || [];
  const filteredStories = useMemo(() => {
    if (fitFilter === 'ALL') return stories;
    return stories.filter((s) => s.fit === fitFilter);
  }, [stories, fitFilter]);

  const fitCounts = useMemo(() => {
    return {
      ALL: stories.length,
      EXPLAINS_WELL: stories.filter((s) => s.fit === 'EXPLAINS_WELL').length,
      PARTIAL_FIT: stories.filter((s) => s.fit === 'PARTIAL_FIT').length,
      CONTRADICTS: stories.filter((s) => s.fit === 'CONTRADICTS').length,
      BLIND_SPOT: stories.filter((s) => s.fit === 'BLIND_SPOT').length,
    };
  }, [stories]);

  const verdictInfo = overallVerdictMeta(result?.overallVerdict);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Controls & Topic Filter Card */}
      <section className="drawer-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <div className="drawer-kicker" style={{ marginBottom: 0 }}>
            Twice-Daily Edition Filter · Reading Through &ldquo;{book.shortName || book.bookTitle}&rdquo;
          </div>
          {onCompareBook && (
            <button
              type="button"
              className="btn"
              style={{ fontSize: 11.5, padding: '4px 10px' }}
              onClick={() => onCompareBook(book)}
            >
              Compare With Another Book →
            </button>
          )}
        </div>

        {/* Quick Topic Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {QUICK_TOPICS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`pill-btn ${topic === preset ? 'active' : ''}`}
              disabled={running}
              onClick={() => {
                setTopic(preset);
                runLens({ targetTopic: preset, targetUrl: articleUrl, forceRefresh: false });
              }}
            >
              {preset}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runLens({ targetTopic: topic, targetUrl: articleUrl, forceRefresh: false });
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              id="news-lens-topic-input"
              type="text"
              className="input-field"
              style={{ flex: '1 1 240px' }}
              placeholder="Filter today's snapshot by topic, keyword, or event…"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            {!isReadOnly && (
              <button
                type="button"
                className="btn"
                onClick={() => setShowUrlInput((prev) => !prev)}
              >
                {showUrlInput ? 'Hide URL' : '+ Article URL'}
              </button>
            )}
            <button
              id="btn-run-news-lens"
              type="submit"
              className="btn btn-primary"
              disabled={running}
            >
              {running ? 'Filtering Edition…' : 'Filter Edition'}
            </button>
            {!isReadOnly && (
              <button
                type="button"
                className="btn"
                disabled={running}
                onClick={() => runLens({ targetTopic: topic, targetUrl: articleUrl, forceRefresh: true })}
                title="Refresh edition"
              >
                ↻ Refresh
              </button>
            )}
          </div>

          {!isReadOnly && showUrlInput && (
            <input
              id="news-lens-article-url"
              type="url"
              className="input-field"
              placeholder="Optional: paste any public news article URL (https://…) to test against this book"
              value={articleUrl}
              onChange={(e) => setArticleUrl(e.target.value)}
            />
          )}
        </form>
      </section>

      {/* Scheduled Twice-Daily Edition Banner */}
      {result && !running && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--info-soft)',
            border: '1px solid var(--border)',
            fontSize: 12.2,
            color: 'var(--ink-secondary)',
          }}
        >
          <strong>Twice-Daily Edition:</strong>{' '}
          {result.edition?.updatedAt
            ? `Updated ${new Date(result.edition.updatedAt).toLocaleString()} · `
            : ''}
          Next scheduled refresh {formatTimeRemaining(result.edition?.nextRefreshAt)} ·{' '}
          {result.edition?.publicReadOnly !== false
            ? 'Public Read-Only (zero per-visitor live fetches).'
            : 'Live agent enabled.'}
          {result.mode === 'deterministic' && (
            <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border)', color: 'var(--ink-muted)' }}>
              <strong>Deterministic Rubric Preview:</strong> Headlines and market odds are live from the twice-daily edition; deep headline-specific reasoning activates automatically once <code className="mono">GEMINI_API_KEY</code> is configured on the server.
            </div>
          )}
        </div>
      )}

      {/* Agent Trace */}
      <AgentTracePanel
        steps={steps}
        running={running}
        provider={result?.provider}
        webSearchMethod={result?.webSearchMethod}
        cached={result?.cached}
        fromDailyEdition={result?.fromDailyEdition}
        intervalHours={result?.edition?.intervalHours}
        createdAt={result?.createdAt}
        webQueries={result?.webQueries || []}
        groundingSources={result?.groundingSources || []}
      />

      {error && (
        <div className="drawer-section" style={{ borderColor: 'var(--challenged)' }}>
          <strong style={{ color: 'var(--challenged)' }}>News Lens Agent Error:</strong> {error}
        </div>
      )}

      {running && !result && (
        <div className="drawer-section" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="skeleton" style={{ height: 22, width: '58%' }} />
          <div className="skeleton" style={{ height: 68, width: '100%' }} />
          <div className="skeleton" style={{ height: 96, width: '100%' }} />
        </div>
      )}

      {result && (
        <>
          {/* Executive Filter Verdict Panel */}
          <section className="drawer-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap', marginBottom: 12 }}>
              <div style={{ flex: '1 1 340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className={`tag ${verdictInfo.cls}`}>{verdictInfo.label}</span>
                  <span className="tag tag-neutral mono">Topic: {result.topic}</span>
                </div>
                <h3 className="display" style={{ margin: '0 0 6px', fontSize: 19, fontWeight: 500, lineHeight: 1.3 }}>
                  {result.headlineVerdict}
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  {result.executiveSummary}
                </p>
              </div>

              <div className="score-tile" style={{ minWidth: 96 }}>
                <div className="score-tile-label">News Fit</div>
                <div
                  className="score-tile-val"
                  style={{
                    fontSize: 26,
                    color:
                      result.overallFitScore >= 70
                        ? 'var(--valid)'
                        : result.overallFitScore >= 50
                        ? 'var(--mixed)'
                        : 'var(--challenged)',
                  }}
                >
                  {result.overallFitScore}
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>/100</span>
                </div>
              </div>
            </div>

            {result.uniqueLensInsight && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 13px',
                  background: 'var(--info-soft)',
                  border: '1px solid var(--border)',
                  borderLeft: '3px solid var(--accent)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: 12.6,
                  color: 'var(--ink-primary)',
                  lineHeight: 1.5,
                }}
              >
                <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 3 }}>
                  UNIQUE LENS TAKEAWAY
                </div>
                <div>{result.uniqueLensInsight}</div>
              </div>
            )}

            {/* What Works vs What Doesn't Work Summary */}
            <div className="lens-summary-grid">
              <div className="lens-works-box">
                <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--valid)', marginBottom: 6 }}>
                  WHAT WORKS IN TODAY&apos;S NEWS
                </div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {(result.whatWorksSummary || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="lens-breaks-box">
                <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--challenged)', marginBottom: 6 }}>
                  WHAT DOESN&apos;T WORK / BLIND SPOTS
                </div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {(result.whatDoesNotWorkSummary || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Escape Hatch Alert & Next Prediction */}
            <div className="grid-2" style={{ gap: 12, marginTop: 12 }}>
              <div style={{ padding: '10px 12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: 12.3 }}>
                <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--mixed)', marginBottom: 4 }}>
                  ESCAPE-HATCH WATCH
                </div>
                <div style={{ color: 'var(--ink-secondary)' }}>{result.escapeHatchAlert}</div>
              </div>
              <div style={{ padding: '10px 12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: 12.3 }}>
                <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
                  WHAT THIS BOOK PREDICTS NEXT
                </div>
                <div style={{ color: 'var(--ink-secondary)' }}>{result.whatBookPredictsNext}</div>
              </div>
            </div>
          </section>

          {/* Filtered Live Stories */}
          <section className="drawer-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <div className="drawer-kicker" style={{ marginBottom: 0 }}>
                Story-by-Story Worldview Filter ({stories.length} Live Headlines)
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: `All (${fitCounts.ALL})` },
                  { id: 'EXPLAINS_WELL', label: `Explains Well (${fitCounts.EXPLAINS_WELL})` },
                  { id: 'PARTIAL_FIT', label: `Partial (${fitCounts.PARTIAL_FIT})` },
                  { id: 'CONTRADICTS', label: `Contradicts (${fitCounts.CONTRADICTS})` },
                  { id: 'BLIND_SPOT', label: `Blind Spot (${fitCounts.BLIND_SPOT})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`pill-btn ${fitFilter === f.id ? 'active' : ''}`}
                    onClick={() => setFitFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filteredStories.map((story, idx) => {
                const badge = fitBadgeMeta(story.fit);
                return (
                  <article key={idx} className="story-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 320px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 5 }}>
                          <span className={`tag ${badge.cls}`}>{badge.label}</span>
                          <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            {story.source} {story.publishedAt ? `· ${formatStoryDate(story.publishedAt)}` : ''}
                          </span>
                        </div>
                        <a
                          href={story.url}
                          target="_blank"
                          rel="noreferrer"
                          className="story-headline-link"
                        >
                          {story.headline} ↗
                        </a>
                      </div>

                      <div className="score-tile" style={{ minWidth: 64, padding: '6px 8px' }}>
                        <div className="score-tile-label">Fit</div>
                        <div className="score-tile-val" style={{ fontSize: 16 }}>{story.fitScore}</div>
                      </div>
                    </div>

                    <div style={{ fontSize: 12.8, color: 'var(--ink-primary)', lineHeight: 1.5 }}>
                      <strong style={{ color: 'var(--ink-secondary)' }}>How {book.shortName || book.bookTitle} explains this: </strong>
                      {story.bookExplanation}
                    </div>

                    <div className="lens-summary-grid">
                      <div className="lens-works-box" style={{ padding: '9px 11px' }}>
                        <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--valid)', marginBottom: 3 }}>
                          WHAT WORKS
                        </div>
                        <div style={{ fontSize: 12.2, color: 'var(--ink-secondary)' }}>{story.whatWorks}</div>
                      </div>

                      <div className="lens-breaks-box" style={{ padding: '9px 11px' }}>
                        <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--challenged)', marginBottom: 3 }}>
                          WHAT DOESN&apos;T WORK
                        </div>
                        <div style={{ fontSize: 12.2, color: 'var(--ink-secondary)' }}>{story.whatDoesNotWork}</div>
                      </div>
                    </div>

                    {(story.escapeHatchRisk || story.marketCrossCheck) && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border)', fontSize: 11.5 }}>
                        {story.marketCrossCheck && (
                          <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                            <strong>Market Check:</strong> {story.marketCrossCheck}
                          </span>
                        )}
                        {story.escapeHatchRisk && (
                          <span className="tag tag-mixed" style={{ fontSize: 10.5 }}>
                            {story.escapeHatchRisk}
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {filteredStories.length === 0 && (
                <div style={{ textAlign: 'center', padding: '18px 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                  No stories in this fit bucket for the current filter.
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
