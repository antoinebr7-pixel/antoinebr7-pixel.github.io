import React, { useEffect, useState } from 'react';

const METHOD_LABELS = {
  gemini_google_search: 'Native Google Search',
  openai_web_search: 'OpenAI Web Search',
  anthropic_web_search: 'Claude Web Search',
  llm_over_rss: 'LLM + Live RSS',
  google_news_rss: 'Google News RSS',
  market_wire: 'Meridian Market Wire',
};

export default function AgentTracePanel({
  steps = [],
  running = false,
  provider = '',
  webSearchMethod = '',
  cached = false,
  fromDailyEdition = false,
  intervalHours = 12,
  createdAt = '',
  webQueries = [],
  groundingSources = [],
}) {
  const [expanded, setExpanded] = useState(running);

  useEffect(() => {
    if (running) setExpanded(true);
  }, [running]);

  if (!running && steps.length === 0) return null;

  const totalMs = steps.reduce((sum, s) => sum + (Number(s.durationMs) || 0), 0);
  const methodLabel = METHOD_LABELS[webSearchMethod] || (running ? 'Connecting to Web…' : 'Live Wire');
  const cacheBadgeLabel = fromDailyEdition
    ? 'Twice-Daily Edition'
    : cached
    ? `${intervalHours}h SQLite Cache`
    : 'Fresh Web Run';

  return (
    <div className="agent-trace" aria-live="polite">
      <div className="agent-trace-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className={`trace-dot ${running ? 'running' : 'done'}`} />
          <strong style={{ fontSize: 12.5 }}>
            {running ? 'Loading Edition Filter…' : 'Edition Agent Trace'}
          </strong>
          <span className="tag tag-info">{methodLabel}</span>
          {provider && !running && (
            <span className="tag tag-neutral">{provider}</span>
          )}
          {!running && (
            <span className={`tag ${fromDailyEdition || cached ? 'tag-neutral' : 'tag-valid'}`}>
              {cacheBadgeLabel}
            </span>
          )}
          {totalMs > 0 && !running && (
            <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              {totalMs < 1000 ? `${totalMs}ms` : `${(totalMs / 1000).toFixed(1)}s`}
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ fontSize: 11.5, padding: '3px 8px' }}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? 'Hide trace ▴' : `Show trace (${steps.length}) ▾`}
        </button>
      </div>

      {expanded && (
        <div className="agent-trace-body">
          <div className="trace-steps">
            {steps.map((step) => (
              <div key={step.id} className="trace-step">
                <span className={`trace-dot ${step.status || 'done'}`} style={{ marginTop: 5 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {step.label}
                    </span>
                    {typeof step.durationMs === 'number' && step.status !== 'running' && (
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {step.durationMs}ms
                      </span>
                    )}
                  </div>
                  {step.detail && (
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 1 }}>
                      {step.detail}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {webQueries.length > 0 && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div className="mono" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                Web Queries Executed
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {webQueries.map((q, i) => (
                  <span key={i} className="tag tag-neutral mono" style={{ fontSize: 10.5 }}>
                    {q}
                  </span>
                ))}
              </div>
            </div>
          )}

          {groundingSources.length > 0 && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div className="mono" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                Cited Web Sources ({groundingSources.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {groundingSources.slice(0, 8).map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="trace-source-link"
                    title={src.title}
                  >
                    {src.title.length > 52 ? `${src.title.slice(0, 49)}…` : src.title} ↗
                  </a>
                ))}
              </div>
            </div>
          )}

          {createdAt && !running && (
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)', marginTop: 8 }}>
              Captured {new Date(createdAt).toLocaleString()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
