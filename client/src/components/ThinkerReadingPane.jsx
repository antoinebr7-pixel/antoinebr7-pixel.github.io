import React, { useState, useEffect } from 'react';

export default function ThinkerReadingPane({
  story,
  selection,
  activeThinker,
  activeRole,
  thinkerCount = 34,
  reading,
  loadingReading,
  readingSteps,
  readingError,
  onBack,
  onSwitchThinker,
  onOpenDirectory,
  onRetryReading,
  onAskQuestion,
  isStaticEdition = false,
}) {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');
  const [qaThread, setQaThread] = useState([]);

  useEffect(() => {
    setQaThread([]);
    setQuestion('');
    setAskError('');
  }, [story?.id, activeThinker?.id]);

  const handleAsk = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || asking || !activeThinker) return;
    setAsking(true);
    setAskError('');
    try {
      const res = await onAskQuestion({
        thinkerId: activeThinker.id,
        question: q,
        priorReading: reading,
      });
      setQaThread((prev) => [...prev, { question: q, answer: res.answer }]);
      setQuestion('');
    } catch (err) {
      setAskError(err.message || 'Could not answer right now.');
    } finally {
      setAsking(false);
    }
  };

  const quickThinkers = [];
  if (selection?.recommended) {
    for (const p of selection.recommended) {
      quickThinkers.push({
        id: p.thinkerId,
        name: p.name,
        portrait: p.portrait,
        role: 'recommended',
        reason: p.whySelected,
      });
    }
  }
  if (selection?.blindsided) {
    quickThinkers.push({
      id: selection.blindsided.thinkerId,
      name: selection.blindsided.name,
      portrait: selection.blindsided.portrait,
      role: 'blindsided',
      reason: selection.blindsided.whyBlindsided,
    });
  }

  const isBlindsided = activeRole === 'blindsided';
  const latestStep = readingSteps[readingSteps.length - 1];
  const displayQuote = reading?.quote || activeThinker?.quote || null;

  return (
    <section className="detail-pane" aria-label="Philosophical Reading">
      <div className="detail-inner">
        <div className="reading-switcher">
          <button id="btn-back-selection" type="button" className="text-btn" onClick={onBack}>
            ← Back to selection
          </button>

          {quickThinkers.length > 0 && (
            <div className="mini-switcher-strip" aria-label="Switch thinker for this story">
              {quickThinkers.map((qt) => {
                const active = qt.id === activeThinker?.id;
                return (
                  <button
                    key={qt.id}
                    type="button"
                    className={`mini-thinker-btn ${qt.role === 'blindsided' ? 'blindsided' : ''} ${
                      active ? 'active' : ''
                    }`}
                    title={qt.role === 'blindsided' ? `${qt.name} (Blindsided)` : qt.name}
                    onClick={() =>
                      onSwitchThinker({
                        thinkerId: qt.id,
                        role: qt.role,
                        selectionReason: qt.reason,
                      })
                    }
                  >
                    <img
                      src={qt.portrait}
                      alt={qt.name}
                      className="portrait-frame portrait-mini"
                    />
                    <span>{qt.name.split(' ').slice(-1)[0]}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="text-btn"
                style={{ fontSize: 12, marginLeft: 4 }}
                onClick={onOpenDirectory}
              >
                All {thinkerCount || 34} →
              </button>
            </div>
          )}
        </div>

        <p className="reading-story-context">
          Reading story: <strong>{story.title}</strong> ({story.source})
        </p>

        {activeThinker && (
          <header className="thinker-hero">
            <img
              src={activeThinker.portrait}
              alt={activeThinker.name}
              className="portrait-frame portrait-hero"
            />
            <div>
              <p className={`thinker-hero-role ${isBlindsided ? 'blindsided' : ''}`}>
                {isBlindsided
                  ? 'Blindsided by this event'
                  : activeRole === 'directory'
                  ? 'Selected from explorer'
                  : 'Selected by agent'}
              </p>
              <div className="directory-name-row" style={{ marginBottom: 4 }}>
                <h1 className="thinker-hero-name" style={{ margin: 0 }}>{activeThinker.name}</h1>
                {activeThinker.isPolymath && <span className="polymath-tag">Polymath</span>}
              </div>
              <p className="thinker-hero-meta">
                {activeThinker.lifespan}
                {activeThinker.country ? ` · ${activeThinker.country}` : ''} ·{' '}
                {activeThinker.discipline}
                {activeThinker.school ? ` · ${activeThinker.school}` : ''}
                {activeThinker.majorWorks?.length
                  ? ` · ${activeThinker.majorWorks.slice(0, 2).join(', ')}`
                  : ''}
              </p>

              {(reading?.keyConcepts || activeThinker.keyConcepts) && (
                <div className="concept-line">
                  {(reading?.keyConcepts || activeThinker.keyConcepts.slice(0, 3)).map((c) => (
                    <span key={c} className="concept-item">
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {activeThinker.polymathNote && (
                <div className="polymath-box">
                  <strong>Polymath reach:</strong> {activeThinker.polymathNote.philosophicalEpistemological}{' '}
                  {activeThinker.polymathNote.politicalAnthropological}
                </div>
              )}
            </div>
          </header>
        )}

        {loadingReading && (
          <div>
            <div className="agent-status-bar">
              {latestStep
                ? `${latestStep.step}${latestStep.detail ? ` — ${latestStep.detail}` : ''}…`
                : `Agent is writing ${activeThinker?.name || 'thinker'}’s reading…`}
            </div>
            <div style={{ marginTop: 14 }}>
              <div className="skeleton-line" style={{ width: '78%', height: 20, marginBottom: 18 }} />
              <div className="skeleton-line" style={{ width: '100%' }} />
              <div className="skeleton-line" style={{ width: '96%' }} />
              <div className="skeleton-line" style={{ width: '88%', marginBottom: 18 }} />
              <div className="skeleton-line" style={{ width: '100%' }} />
              <div className="skeleton-line" style={{ width: '94%' }} />
              <div className="skeleton-line" style={{ width: '72%' }} />
            </div>
          </div>
        )}

        {readingError && !loadingReading && (
          <div className="blindspot-callout blindsided">
            <div className="blindspot-heading">Unable to generate reading</div>
            <p className="blindspot-text" style={{ marginBottom: 10 }}>
              {readingError}
            </p>
            <button type="button" className="text-btn" onClick={onRetryReading}>
              Retry →
            </button>
          </div>
        )}

        {reading && !loadingReading && (
          <article>
            <h2 className="essay-headline">{reading.headline}</h2>
            {reading.textsReferenced?.length > 0 && (
              <p className="texts-referenced-line">
                Texts invoked: {reading.textsReferenced.join(' · ')}
              </p>
            )}

            {displayQuote?.text && (
              <blockquote id="essay-quote" className="editorial-quote">
                <p className="editorial-quote-text">“{displayQuote.text}”</p>
                <footer className="editorial-quote-source">
                  — {activeThinker?.name}, <cite>{displayQuote.source}</cite>
                </footer>
              </blockquote>
            )}

            <div className="essay-body">
              {(reading.reading || []).map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {reading.blindsidedNote?.text && (
              <div className={`blindspot-callout ${isBlindsided ? 'blindsided' : ''}`}>
                <h3 className="blindspot-heading">{reading.blindsidedNote.heading}</h3>
                <p className="blindspot-text">{reading.blindsidedNote.text}</p>
              </div>
            )}

            {reading.advice?.isProbant && reading.advice.points?.length > 0 && (
              <div className="advice-box">
                <p className="micro-label">Probant Advice</p>
                <h3 className="advice-title">{reading.advice.title}</h3>
                <ul className="advice-list">
                  {reading.advice.points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}

            {!isStaticEdition && (
              <div className="ask-section">
                <p className="micro-label">Ask {activeThinker?.name} About This Story</p>
                <form className="ask-form" onSubmit={handleAsk}>
                  <input
                    id="input-ask-thinker"
                    type="text"
                    className="custom-news-input"
                    placeholder={`Ask ${activeThinker?.name} a follow-up question...`}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    disabled={asking}
                  />
                  <button
                    id="btn-ask-thinker"
                    type="submit"
                    className="solid-btn"
                    disabled={!question.trim() || asking}
                  >
                    {asking ? 'Thinking…' : 'Ask'}
                  </button>
                </form>
                {askError && <p className="custom-error" style={{ marginTop: 8 }}>{askError}</p>}

                {qaThread.length > 0 && (
                  <div className="ask-thread">
                    {qaThread.map((item, idx) => (
                      <div key={idx} className="ask-entry">
                        <p className="ask-q">{item.question}</p>
                        <p className="ask-a">{item.answer}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
