import BehindThinker from "./BehindThinker.jsx";
import { paragraphs, readingMinutes } from '../essayText.js';
import { SourcePassage } from './Editorial.jsx';
import React, { useState, useEffect } from 'react';

function renderInlineItalics(text) {
  if (typeof text !== 'string' || !text.includes('*')) return text;
  const cleaned = text.replace(/\*\*([^*]+)\*\*/g, '*$1*');
  const parts = cleaned.split(/\*([^*\n]+)\*/g);
  return parts.map((part, i) => (i % 2 === 1 ? <em key={i}>{part}</em> : part));
}

export default function ThinkerReadingPane({
  story,
  selection,
  activeThinker,
  stories,
  activeRole,
  thinkerCount = 71,
  reading,
  loadingReading,
  readingSteps,
  readingError,
  school,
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

  const isBlindsided = activeRole === 'blindsided' && !selection?.thirdPerspective;
  const isHighRetention = Boolean(reading?.stickyNote);
  const v2 = ['v2','v3'].includes(reading?.editorialVersion);
  const hasModernTwist = Boolean(reading?.modernTwist?.text);
  const latestStep = readingSteps[readingSteps.length - 1];

  return (
    <section className="detail-pane" aria-label="Philosophical Reading">
      <div className="detail-inner">
        <div className="reading-switcher">
          <button id="btn-back-selection" type="button" className="text-btn" onClick={onBack}>
            ← {school || 'Perspectives'}
          </button>

          {quickThinkers.length > 0 && (
            <div className="mini-switcher-strip" aria-label="Switch thinker for this story">
              {quickThinkers.map((qt) => {
                const active = qt.id === activeThinker?.id;
                return (
                  <button
                    key={qt.id}
                    type="button"
                    className={`mini-thinker-btn ${qt.role === 'blindsided' && !selection?.thirdPerspective ? 'blindsided' : ''} ${
                      active ? 'active' : ''
                    }`}
                    title={qt.role === 'blindsided' && !selection?.thirdPerspective ? `${qt.name} (Blindsided)` : qt.name}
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
                All {thinkerCount || 71} →
              </button>
            </div>
          )}
        </div>

        <div className="reading-news-header">
          <div className="story-meta-line">
            <span className="story-meta-cat">{story.category}</span>
            <span>·</span>
            <span>{story.source}</span>
            {story.url && (
              <>
                <span>·</span>
                <a
                  href={story.url}
                  target="_blank"
                  rel="noreferrer"
                  className="story-source-link"
                >
                  Source
                </a>
              </>
            )}
          </div>
          <h2 className="reading-news-title">{story.title}</h2>
          {(selection?.newsSummary || story.snippet) && (
            <p className="reading-news-summary">{selection?.newsSummary || story.snippet}</p>
          )}
        </div>

        {activeThinker && (
          <header className="thinker-hero">
            <img
              src={activeThinker.portrait}
              alt={activeThinker.name}
              className="portrait-frame portrait-hero"
            />
            <div>
              <p className={`thinker-hero-role ${isBlindsided ? 'blindsided' : ''}`}>
                {isHighRetention
                  ? isBlindsided
                    ? 'Active lens · Blindsided by this event'
                    : activeRole === 'directory'
                      ? 'Active lens · Selected from explorer'
                      : 'Active lens'
                  : isBlindsided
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
                {activeThinker.country ? ` · ${activeThinker.country}` : ''}
                {isHighRetention && reading?.textsReferenced?.length ? (
                  <>
                    {' · '}
                    <em>{reading.textsReferenced.join(', ')}</em>
                  </>
                ) : (
                  <>
                    {' · '}
                    {activeThinker.discipline}
                    {activeThinker.school ? ` · ${activeThinker.school}` : ''}
                    {activeThinker.majorWorks?.length
                      ? ` · ${activeThinker.majorWorks.slice(0, 2).join(', ')}`
                      : ''}
                  </>
                )}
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

              {!isHighRetention && activeThinker.polymathNote && (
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

        {reading?.reviewUnavailable && !loadingReading && (
          <div className="agent-status-bar">
            No reviewed essay is available for this story yet.{' '}
            <button className="text-btn" onClick={onRetryReading}>Try again</button>
          </div>
        )}

        {reading && !reading.reviewUnavailable && !loadingReading && (
          <article className="perspective-essay">
            <span className="reading-time">{readingMinutes(reading)} min read</span>
            {!v2 && !hasModernTwist && (
              <span className="micro-label">
                {isHighRetention && reading.textsReferenced?.length
                  ? `Deep dive · ${reading.textsReferenced.join(' · ')}`
                  : 'Perspective'}
              </span>
            )}
            <h2 className="essay-headline">{renderInlineItalics(reading.headline)}</h2>
            {!isHighRetention && reading.textsReferenced?.length > 0 && (
              <p className="texts-referenced-line">
                Works discussed · {reading.textsReferenced.join(' · ')}
              </p>
            )}

            <SourcePassage thinker={activeThinker} reading={reading} />

            {v2 || hasModernTwist && (reading.reading || []).length >= 3 ? (
              <>
                <h3 className="reading-section-label">The idea</h3>
                <div className="essay-body">
                  {reading.reading.slice(0, v2 ? 1 : 2).flatMap(paragraphs).map((para, idx) => (
                    <p key={idx}>{renderInlineItalics(para)}</p>
                  ))}
                </div>
                <h3 className="reading-section-label">Through their eyes</h3>
                <div className="essay-body">
                  {reading.reading.slice(v2 ? 1 : 2).flatMap(paragraphs).map((para, idx) => (
                    <p key={idx + 2}>{renderInlineItalics(para)}</p>
                  ))}
                </div>
              </>
            ) : (
              <div className="essay-body">
                {(reading.reading || []).flatMap(paragraphs).map((para, idx) => (
                  <p key={idx}>{renderInlineItalics(para)}</p>
                ))}
              </div>
            )}

            {reading.blindsidedNote?.text && (
              <div className={`blindspot-callout ${isBlindsided ? 'blindsided' : ''}`}>
                <h3 className="blindspot-heading">{reading.blindsidedNote.heading}</h3>
                {paragraphs(reading.blindsidedNote.text).map((para, idx) => <p className="blindspot-text" key={idx}>{renderInlineItalics(para)}</p>)}
              </div>
            )}

            {hasModernTwist && (
              <section className="modern-twist">
                <h3 className="modern-twist-heading">
                  {v2 ? 'A modern parallel' : 'Modern twist'}
                  {reading.modernTwist.title && (
                    <>
                      {' · '}
                      <em>{reading.modernTwist.title.replace(/^\*+|\*+$/g, '')}</em>
                    </>
                  )}
                </h3>
                <p className="modern-twist-text">{renderInlineItalics(reading.modernTwist.text)}
                  {v2 && reading.modernTwist.url?.startsWith('https://') && <> <a href={reading.modernTwist.url} target="_blank" rel="noreferrer">Source</a></>}</p>
              </section>
            )}

            {reading.stickyNote ? (
              <p className="sticky-note">
                {renderInlineItalics(
                  reading.stickyNote.replace(/^\*?\s*sticky\s*note\s*:?\s*\*?\s*:?\s*/i, '')
                )}
              </p>
            ) : (
              reading.closingQuestion && (
                <p className="closing-question">{reading.closingQuestion}</p>
              )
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
            <BehindThinker key={story?.id} thinker={activeThinker} story={story} stories={stories} />
          </article>
        )}
      </div>
    </section>
  );
}
