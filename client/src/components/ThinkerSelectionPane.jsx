import React from 'react';

function formatStoryDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function ThinkerSelectionPane({
  story,
  selection,
  thinkerCount = 34,
  loadingSelection,
  selectionError,
  onSelectThinker,
  onOpenDirectory,
  onRetrySelection,
}) {
  if (!story) {
    return (
      <section className="detail-pane">
        <div className="detail-inner">
          <div className="empty-state">Select a news story on the left or enter any topic to begin.</div>
        </div>
      </section>
    );
  }

  const dateLabel = formatStoryDate(story.publishedAt);

  return (
    <section className="detail-pane" aria-label="Agent Thinker Selection">
      <div className="detail-inner">
        <header>
          <div className="story-meta-line">
            <span className="story-meta-cat">{story.category}</span>
            <span>·</span>
            <span>{story.source}</span>
            {dateLabel && (
              <>
                <span>·</span>
                <span>{dateLabel}</span>
              </>
            )}
            {story.url && (
              <>
                <span>·</span>
                <a
                  href={story.url}
                  target="_blank"
                  rel="noreferrer"
                  className="story-source-link"
                >
                  Source ↗
                </a>
              </>
            )}
          </div>
          <h1 className="story-headline">{story.title}</h1>
          <p className="story-summary">
            {selection?.newsSummary ||
              story.snippet ||
              'The agent is identifying which thinkers from philosophy, political theory, epistemology, and anthropology best illuminate this event.'}
          </p>

          {selection?.articleQuote?.text && !loadingSelection && (
            <blockquote id="article-quote" className="editorial-quote">
              <p className="editorial-quote-text">“{selection.articleQuote.text}”</p>
              <footer className="editorial-quote-source">
                — {selection.articleQuote.thinkerName}, <cite>{selection.articleQuote.source}</cite>
              </footer>
            </blockquote>
          )}
        </header>

        {loadingSelection && (
          <div>
            <div className="agent-status-bar">
              Agent is verifying article facts and selecting the sharpest thinkers…
            </div>
            <div className="thinker-list">
              {[0, 1, 2].map((n) => (
                <div key={n} className="skeleton-card">
                  <div className="skeleton-box" />
                  <div>
                    <div className="skeleton-line" style={{ width: '40%', height: 15 }} />
                    <div className="skeleton-line" style={{ width: '58%' }} />
                    <div className="skeleton-line" style={{ width: '92%' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectionError && !loadingSelection && (
          <div className="blindspot-callout blindsided" style={{ marginBottom: 24 }}>
            <div className="blindspot-heading">Agent Selection Error</div>
            <p className="blindspot-text" style={{ marginBottom: 10 }}>
              {selectionError}
            </p>
            <button type="button" className="text-btn" onClick={onRetrySelection}>
              Retry selection →
            </button>
          </div>
        )}

        {selection && !loadingSelection && (
          <>
            <div className="section-heading-row">
              <h2 className="micro-label">Most Relevant For This Story</h2>
              <span className="thinker-meta">Click any thinker to read</span>
            </div>

            <div className="thinker-list">
              {selection.recommended.map((pick) => (
                <button
                  key={pick.thinkerId}
                  type="button"
                  className="thinker-card"
                  onClick={() =>
                    onSelectThinker({
                      thinkerId: pick.thinkerId,
                      role: 'recommended',
                      selectionReason: pick.whySelected,
                    })
                  }
                >
                  <img
                    src={pick.portrait}
                    alt={pick.name}
                    className="portrait-frame portrait-card"
                  />
                  <div className="thinker-card-body">
                    <div className="thinker-card-header">
                      <div className="thinker-card-title-row">
                        <span className="thinker-name">{pick.name}</span>
                        {pick.isPolymath && <span className="polymath-tag">Polymath</span>}
                      </div>
                      <span className="thinker-meta">
                        {pick.lifespan}
                        {pick.country ? ` · ${pick.country}` : ''} · {pick.discipline}
                      </span>
                    </div>
                    <p className="thinker-concept">{pick.conceptTriggered}</p>
                    <p className="thinker-reason">{pick.whySelected}</p>
                  </div>
                  <span className="card-arrow">Read →</span>
                </button>
              ))}
            </div>

            {selection.blindsided && (
              <div>
                <div className="section-heading-row">
                  <h2 className="micro-label blindsided">Who Would Be Blindsided</h2>
                  <span className="thinker-meta">Challenged by this event</span>
                </div>

                <button
                  type="button"
                  className="thinker-card blindsided"
                  onClick={() =>
                    onSelectThinker({
                      thinkerId: selection.blindsided.thinkerId,
                      role: 'blindsided',
                      selectionReason: selection.blindsided.whyBlindsided,
                    })
                  }
                >
                  <img
                    src={selection.blindsided.portrait}
                    alt={selection.blindsided.name}
                    className="portrait-frame portrait-card"
                  />
                  <div className="thinker-card-body">
                    <div className="thinker-card-header">
                      <div className="thinker-card-title-row">
                        <span className="thinker-name">{selection.blindsided.name}</span>
                        {selection.blindsided.isPolymath && (
                          <span className="polymath-tag">Polymath</span>
                        )}
                      </div>
                      <span className="thinker-meta">
                        {selection.blindsided.lifespan}
                        {selection.blindsided.country ? ` · ${selection.blindsided.country}` : ''} ·{' '}
                        {selection.blindsided.discipline}
                      </span>
                    </div>
                    <p className="thinker-concept">{selection.blindsided.conceptChallenged}</p>
                    <p className="thinker-reason">{selection.blindsided.whyBlindsided}</p>
                  </div>
                  <span className="card-arrow">Read why →</span>
                </button>
              </div>
            )}

            <div className="directory-footer-link">
              <span>Want a different perspective on this headline?</span>
              <button
                id="btn-browse-all-inline"
                type="button"
                className="text-btn"
                onClick={onOpenDirectory}
              >
                Explore all {thinkerCount || 34} thinkers by tradition, country, or Giants →
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
