import { Debate } from './Editorial.jsx';
import React from 'react';

function formatStoryDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export default function ThinkerSelectionPane({
  story,
  selection,
  thinkerCount = 71,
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
    <section className="detail-pane" aria-label="Perspectives">
      <div className="detail-inner">
        <header>
          <div className="story-meta-line">
            <span className="story-meta-cat">{story.category}</span>
            <span>·</span>
            <span>{story.source}</span>
            {dateLabel && (
              <>
                <span>·</span>
                <time dateTime={story.publishedAt} title="Publication date (UTC)">{dateLabel}</time>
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
                  Original article <svg aria-hidden="true" width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M2 10 10 2M3 2h7v7" /></svg>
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
            {selection.editorialVersion === 'v3' && (
              <section className="debate">
                <h2>In dialogue</h2>
                <p>{selection.disagreement}</p>
              </section>
            )}
            <div className="section-heading-row">
              <h2 className="micro-label">Perspectives</h2>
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
                      </div>
                      <span className="thinker-meta">
                        {pick.lifespan}
                        {pick.work || pick.discipline ? ' · ' + (pick.work || pick.discipline) : ''}
                      </span>
                    </div>
                    <p className={pick.hook ? 'thinker-hook' : 'thinker-concept'}>
                      {pick.hook || pick.conceptTriggered}
                    </p>
                    <p className="thinker-reason">{pick.whySelected}</p>
                  </div>
                </button>
              ))}
            </div>


            {selection.blindsided && (
              <div>
                <div className="section-heading-row">
                  <h2 className="micro-label blindsided">{selection.thirdPerspective ? 'A third perspective' : 'A blind spot'}</h2>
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
                      </div>
                      <span className="thinker-meta">
                        {selection.blindsided.lifespan}
                        {selection.blindsided.work || selection.blindsided.discipline ? ' · ' + (selection.blindsided.work || selection.blindsided.discipline) : ''}
                      </span>
                    </div>
                    <p className={selection.blindsided.hook ? 'thinker-hook' : 'thinker-concept'}>
                      {selection.blindsided.hook || selection.blindsided.conceptChallenged}
                    </p>
                    <p className="thinker-reason">{selection.blindsided.whyBlindsided}</p>
                  </div>
                </button>
              </div>
            )}

            <Debate selection={selection} />
            <p className="disclosure">Royalhare uses AI to write these perspectives. They are interpretations of the thinkers’ work.</p>
            <div className="directory-footer-link">

              <button
                id="btn-browse-all-inline"
                type="button"
                className="text-btn"
                onClick={onOpenDirectory}
              >
                Explore all {thinkerCount || 71} thinkers →
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
