import React, { useEffect, useMemo, useRef, useState } from 'react';
import AgentTracePanel from './AgentTracePanel.jsx';
import BookNewsLensPanel from './BookNewsLensPanel.jsx';

const CLASH_PRESETS = [
  {
    id: 'zeihan-dalio',
    label: 'Zeihan vs. Dalio',
    subtitle: 'Deglobalization & Supply Breakup vs. Big Debt & Empire Cycle',
    bookAId: 'book_end_of_world_beginning',
    bookBId: 'book_changing_world_order',
    topic: "Today's Top News",
  },
  {
    id: 'aschenbrenner-miller',
    label: 'Aschenbrenner vs. Miller',
    subtitle: 'Straight-Line AGI Compute Scaling vs. Semiconductor Chokepoints',
    bookAId: 'book_situational_awareness',
    bookBId: 'book_chip_war',
    topic: 'AI & Semiconductors',
  },
  {
    id: 'tetlock-taleb',
    label: 'Tetlock vs. Taleb',
    subtitle: 'Calibrated Superforecasting vs. Fat-Tail Black Swans',
    bookAId: 'book_superforecasting',
    bookBId: 'book_black_swan',
    topic: "Today's Top News",
  },
  {
    id: 'nic-chang',
    label: 'CIA/NIC 2040 vs. Chang',
    subtitle: 'Contested Multi-Polar Adaptation vs. Coming Collapse of China',
    bookAId: 'book_nic_gt2040_2021',
    bookBId: 'book_coming_collapse_china',
    topic: 'China & Tariffs',
  },
  {
    id: 'fukuyama-huntington',
    label: 'Fukuyama vs. Huntington',
    subtitle: 'Liberal Convergence vs. Clash of Civilizations',
    bookAId: 'book_end_of_history',
    bookBId: 'book_clash_of_civilizations',
    topic: 'Middle East & Oil',
  },
];

const COMPARE_TOPICS = [
  "Today's Top News",
  'Middle East & Oil',
  'AI & Semiconductors',
  'Fed, Inflation & Markets',
  'China & Tariffs',
];

function fitBadgeMeta(fit) {
  if (fit === 'EXPLAINS_WELL') return { label: 'Explains Well', cls: 'tag-valid' };
  if (fit === 'CONTRADICTS') return { label: 'Contradicts', cls: 'tag-challenged' };
  if (fit === 'BLIND_SPOT') return { label: 'Blind Spot', cls: 'tag-info' };
  return { label: 'Partial Fit', cls: 'tag-mixed' };
}

function formatDate(val) {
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

export default function NewsLensView({ data, apiKeys = {}, seed, onSelectBook }) {
  const books = data?.pipeline?.theoryReferee?.frameworks || [];
  const pillars = data?.pipeline?.theoryReferee?.pillars || [];

  const [mode, setMode] = useState(seed?.mode || 'compare'); // compare | single
  const [singleBookId, setSingleBookId] = useState(seed?.bookAId || 'book_end_of_world_beginning');
  const [bookAId, setBookAId] = useState(seed?.bookAId || 'book_end_of_world_beginning');
  const [bookBId, setBookBId] = useState(seed?.bookBId || 'book_changing_world_order');
  const [topic, setTopic] = useState(seed?.topic || "Today's Top News");
  const [articleUrl, setArticleUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [storyFilter, setStoryFilter] = useState('ALL'); // ALL | CLASHES | BOTH_STRUGGLING

  const [steps, setSteps] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [comparison, setComparison] = useState(null);
  const abortRef = useRef(null);

  const editionMeta = comparison?.edition || data?.newsLensEdition || {};
  const isReadOnly = editionMeta.publicReadOnly !== false;
  const intervalHours = editionMeta.intervalHours || 12;

  const groupedBooks = useMemo(() => {
    const groups = new Map();
    for (const p of pillars) {
      if (p.id !== 'all') groups.set(p.id, { label: p.label, items: [] });
    }
    for (const b of books) {
      const grp = groups.get(b.pillar) || { label: b.pillarLabel || 'Other', items: [] };
      grp.items.push(b);
      groups.set(b.pillar, grp);
    }
    return [...groups.values()].filter((g) => g.items.length > 0);
  }, [books, pillars]);

  const bookA = useMemo(() => books.find((b) => b.id === bookAId) || books[0], [books, bookAId]);
  const bookB = useMemo(() => books.find((b) => b.id === bookBId) || books[1] || books[0], [books, bookBId]);
  const singleBook = useMemo(() => books.find((b) => b.id === singleBookId) || books[0], [books, singleBookId]);

  async function runComparison({
    idA = bookAId,
    idB = bookBId,
    targetTopic = topic,
    targetUrl = articleUrl,
    forceRefresh = false,
  } = {}) {
    if (!idA || !idB || idA === idB) {
      setError('Select two distinct books to compare side-by-side.');
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setError(null);
    setSteps([]);
    setStoryFilter('ALL');

    try {
      let res;
      if (!isReadOnly && (forceRefresh || targetUrl.trim() || apiKeys?.geminiApiKey || apiKeys?.openaiApiKey || apiKeys?.anthropicApiKey)) {
        res = await fetch('/api/news-lens/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookAId: idA,
            bookBId: idB,
            topic: targetTopic,
            articleUrl: targetUrl.trim(),
            forceRefresh,
            apiKeys,
          }),
          signal: controller.signal,
        });
      } else {
        const qs = new URLSearchParams();
        qs.set('bookAId', idA);
        qs.set('bookBId', idB);
        if (targetTopic) qs.set('topic', targetTopic);
        res = await fetch(`/api/news-lens/compare?${qs.toString()}`, {
          signal: controller.signal,
        });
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
      setComparison(payload);
      setSteps(payload.agentTrace || []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Side-by-side comparison failed');
    } finally {
      if (abortRef.current === controller) {
        setRunning(false);
      }
    }
  }

  useEffect(() => {
    if (seed?.key) {
      const nextMode = seed.mode || 'compare';
      const nextA = seed.bookAId || 'book_end_of_world_beginning';
      const nextB = seed.bookBId || 'book_changing_world_order';
      const nextTopic = seed.topic || "Today's Top News";
      setMode(nextMode);
      setBookAId(nextA);
      setBookBId(nextB);
      setSingleBookId(nextA);
      setTopic(nextTopic);
      if (nextMode === 'compare') {
        runComparison({ idA: nextA, idB: nextB, targetTopic: nextTopic, targetUrl: '', forceRefresh: false });
      }
    } else if (mode === 'compare' && !comparison && books.length >= 2) {
      runComparison({ idA: bookAId, idB: bookBId, targetTopic: topic, targetUrl: '', forceRefresh: false });
    }

    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [seed?.key]);

  const filteredStories = useMemo(() => {
    const list = comparison?.storyComparisons || [];
    if (storyFilter === 'CLASHES') {
      return list.filter(
        (s) => s.bookA.fit !== s.bookB.fit || Math.abs((s.bookA.fitScore || 0) - (s.bookB.fitScore || 0)) >= 14
      );
    }
    if (storyFilter === 'BOTH_STRUGGLING') {
      return list.filter(
        (s) =>
          (s.bookA.fit === 'CONTRADICTS' || s.bookA.fit === 'BLIND_SPOT') &&
          (s.bookB.fit === 'CONTRADICTS' || s.bookB.fit === 'BLIND_SPOT')
      );
    }
    return list;
  }, [comparison, storyFilter]);

  function renderBookOptions() {
    return groupedBooks.map((grp) => (
      <optgroup key={grp.label} label={grp.label}>
        {grp.items.map((b) => (
          <option key={b.id} value={b.id}>
            {b.bookTitle || b.title} — {b.author} ({b.year})
          </option>
        ))}
      </optgroup>
    ));
  }

  return (
    <div className="stagger-in">
      {/* Editorial Hero */}
      <section className="editorial-hero">
        <div>
          <div className="editorial-kicker">
            Scheduled Twice-Daily News Filter · Read-Only Snapshot Edition
          </div>
          <h1 className="editorial-h1">
            Read today&apos;s news through any book—or clash two books on the same headlines.
          </h1>
          <p className="editorial-lead">
            Every edition captures the day&apos;s top non-sports headlines on a scheduled {intervalHours}-hour cadence,
            testing confirming and disconfirming evidence to separate{' '}
            <strong>what each book explains cleanly</strong> from <strong>what breaks its model</strong> and{' '}
            <strong>shared blind spots</strong>.
          </p>
        </div>

        <div className="kpi-rail">
          <div className="kpi-cell">
            <div className="kpi-label">Available Lenses</div>
            <div className="kpi-value">{books.length}</div>
            <div className="kpi-sub">99 First-Edition Books + 6 CIA/NIC</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Edition Schedule</div>
            <div className="kpi-value" style={{ fontSize: 16 }}>
              Every {intervalHours}h
            </div>
            <div className="kpi-sub">
              Next refresh {formatTimeRemaining(editionMeta.nextRefreshAt)} ·{' '}
              {isReadOnly ? 'Read-Only Snapshot' : 'Live Enabled'}
            </div>
          </div>
        </div>
      </section>

      {/* Mode Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div className="segmented-tabs" role="tablist" aria-label="News Lens mode">
          <button
            id="mode-compare-books"
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            className={`segmented-tab ${mode === 'compare' ? 'active' : ''}`}
            onClick={() => {
              setMode('compare');
              if (!comparison) {
                runComparison({ idA: bookAId, idB: bookBId, targetTopic: topic, targetUrl: articleUrl });
              }
            }}
          >
            Compare 2 Books Side-by-Side
          </button>
          <button
            id="mode-single-book"
            type="button"
            role="tab"
            aria-selected={mode === 'single'}
            className={`segmented-tab ${mode === 'single' ? 'active' : ''}`}
            onClick={() => setMode('single')}
          >
            Single Book Filter
          </button>
        </div>

        <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
          {mode === 'compare'
            ? 'Tests two competing frameworks on identical live stories'
            : 'Deep epistemic filter through one chosen book'}
        </span>
      </div>

      {mode === 'single' ? (
        /* Single Book Mode */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="panel" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 380px' }}>
                <label htmlFor="single-book-select" className="mono" style={{ display: 'block', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Select Any Book or CIA/NIC Report ({books.length})
                </label>
                <select
                  id="single-book-select"
                  className="select-field"
                  style={{ width: '100%' }}
                  value={singleBookId}
                  onChange={(e) => setSingleBookId(e.target.value)}
                >
                  {renderBookOptions()}
                </select>
              </div>
              {singleBook && onSelectBook && (
                <button type="button" className="btn" onClick={() => onSelectBook(singleBook)}>
                  Open Full Book Audit Dossier →
                </button>
              )}
            </div>
          </section>

          {singleBook && (
            <BookNewsLensPanel
              book={singleBook}
              apiKeys={apiKeys}
              onCompareBook={(b) => {
                const alt = books.find((x) => x.id !== b.id && x.pillar === b.pillar) || books.find((x) => x.id !== b.id);
                setBookAId(b.id);
                if (alt) setBookBId(alt.id);
                setMode('compare');
                runComparison({ idA: b.id, idB: alt?.id || bookBId, targetTopic: topic, targetUrl: '' });
              }}
            />
          )}
        </div>
      ) : (
        /* Side-by-Side 2-Book Comparison Mode */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Clash Presets */}
          <section className="panel" style={{ padding: '18px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              <div className="drawer-kicker" style={{ marginBottom: 0 }}>
                Iconic Worldview Clashes (1-Click Presets)
              </div>
              <span className="tag tag-neutral mono" style={{ fontSize: 10.5 }}>
                Refreshes every {intervalHours}h · Next {formatTimeRemaining(editionMeta.nextRefreshAt)} ·{' '}
                {isReadOnly ? 'Read-Only Snapshot' : 'Live'}
              </span>
            </div>
            <div className="preset-strip">
              {CLASH_PRESETS.map((p) => {
                const active = bookAId === p.bookAId && bookBId === p.bookBId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-chip ${active ? 'active' : ''}`}
                    disabled={running}
                    onClick={() => {
                      setBookAId(p.bookAId);
                      setBookBId(p.bookBId);
                      setTopic(p.topic);
                      runComparison({
                        idA: p.bookAId,
                        idB: p.bookBId,
                        targetTopic: p.topic,
                        targetUrl: articleUrl,
                      });
                    }}
                  >
                    <strong>{p.label}</strong>
                    <span>{p.subtitle}</span>
                  </button>
                );
              })}
            </div>

            {/* Book A vs Book B Pickers */}
            <div className="compare-picker-grid" style={{ marginTop: 16 }}>
              <div className="compare-book-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="tag tag-info">LENS A</span>
                  {bookA && onSelectBook && (
                    <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => onSelectBook(bookA)}>
                      Audit Dossier →
                    </button>
                  )}
                </div>
                <select
                  id="compare-select-book-a"
                  className="select-field"
                  style={{ width: '100%' }}
                  value={bookAId}
                  onChange={(e) => setBookAId(e.target.value)}
                >
                  {renderBookOptions()}
                </select>
                {bookA && (
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                    <strong>Thesis:</strong> {bookA.tagline}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  title="Swap Book A and Book B"
                  disabled={running}
                  onClick={() => {
                    const prevA = bookAId;
                    const prevB = bookBId;
                    setBookAId(prevB);
                    setBookBId(prevA);
                  }}
                >
                  ⇄
                </button>
              </div>

              <div className="compare-book-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="tag tag-mixed">LENS B</span>
                  {bookB && onSelectBook && (
                    <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => onSelectBook(bookB)}>
                      Audit Dossier →
                    </button>
                  )}
                </div>
                <select
                  id="compare-select-book-b"
                  className="select-field"
                  style={{ width: '100%' }}
                  value={bookBId}
                  onChange={(e) => setBookBId(e.target.value)}
                >
                  {renderBookOptions()}
                </select>
                {bookB && (
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                    <strong>Thesis:</strong> {bookB.tagline}
                  </p>
                )}
              </div>
            </div>

            {/* Topic & Edition Runner */}
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {COMPARE_TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`pill-btn ${topic === t ? 'active' : ''}`}
                    disabled={running}
                    onClick={() => {
                      setTopic(t);
                      runComparison({ idA: bookAId, idB: bookBId, targetTopic: t, targetUrl: articleUrl });
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runComparison({ idA: bookAId, idB: bookBId, targetTopic: topic, targetUrl: articleUrl });
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    id="compare-topic-input"
                    type="text"
                    className="input-field"
                    style={{ flex: '1 1 260px' }}
                    placeholder="Filter shared snapshot by topic, keyword, or event…"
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
                    id="btn-run-compare"
                    type="submit"
                    className="btn btn-primary"
                    disabled={running}
                  >
                    {running ? 'Comparing Edition…' : 'Compare Edition'}
                  </button>
                  {!isReadOnly && (
                    <button
                      type="button"
                      className="btn"
                      disabled={running}
                      onClick={() =>
                        runComparison({
                          idA: bookAId,
                          idB: bookBId,
                          targetTopic: topic,
                          targetUrl: articleUrl,
                          forceRefresh: true,
                        })
                      }
                    >
                      ↻ Refresh
                    </button>
                  )}
                </div>

                {!isReadOnly && showUrlInput && (
                  <input
                    type="url"
                    className="input-field"
                    placeholder="Optional: paste any public article URL (https://…) to evaluate through both books"
                    value={articleUrl}
                    onChange={(e) => setArticleUrl(e.target.value)}
                  />
                )}
              </form>
            </div>
          </section>

          {/* Edition Trace */}
          <AgentTracePanel
            steps={steps}
            running={running}
            provider={comparison?.provider}
            webSearchMethod={comparison?.webSearchMethod}
            cached={comparison?.cached}
            fromDailyEdition={comparison?.fromDailyEdition}
            intervalHours={comparison?.edition?.intervalHours}
            createdAt={comparison?.createdAt}
            webQueries={comparison?.webQueries || []}
            groundingSources={comparison?.groundingSources || []}
          />

          {comparison && !running && (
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
              {comparison.edition?.updatedAt
                ? `Updated ${new Date(comparison.edition.updatedAt).toLocaleString()} · `
                : ''}
              Next scheduled refresh {formatTimeRemaining(comparison.edition?.nextRefreshAt)} ·{' '}
              {comparison.edition?.publicReadOnly !== false
                ? 'Public Read-Only (zero per-visitor live fetches).'
                : 'Live agent enabled.'}
              {comparison.mode === 'deterministic' && (
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border)', color: 'var(--ink-muted)' }}>
                  <strong>Deterministic Rubric Preview:</strong> Headlines and market odds are live from the twice-daily edition; deep headline-specific reasoning activates automatically once <code className="mono">GEMINI_API_KEY</code> is configured on the server.
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="panel" style={{ borderColor: 'var(--challenged)' }}>
              <strong style={{ color: 'var(--challenged)' }}>Comparison Error:</strong> {error}
            </div>
          )}

          {running && !comparison && (
            <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="skeleton" style={{ height: 26, width: '52%' }} />
              <div className="skeleton" style={{ height: 74, width: '100%' }} />
              <div className="skeleton" style={{ height: 120, width: '100%' }} />
            </div>
          )}

          {comparison && (
            <>
              {/* Head-to-Head Verdict Banner */}
              <section className="panel clash-banner">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div style={{ flex: '1 1 420px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                      <span
                        className={`tag ${
                          comparison.headToHead.winner === 'split'
                            ? 'tag-mixed'
                            : comparison.headToHead.winner === 'bookA'
                            ? 'tag-info'
                            : 'tag-valid'
                        }`}
                      >
                        {comparison.headToHead.winnerLabel}
                      </span>
                      <span className="tag tag-neutral mono">
                        Shared Tape: {comparison.sharedTopic}
                      </span>
                    </div>
                    <h2 className="panel-title" style={{ marginBottom: 6 }}>
                      {comparison.bookA.bookTitle} vs. {comparison.bookB.bookTitle}
                    </h2>
                    <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                      {comparison.headToHead.summary}
                    </p>
                  </div>

                  {/* Dual Fit Score Tiles */}
                  <div className="paired-scores">
                    <div className="score-tile" style={{ minWidth: 88 }}>
                      <div className="score-tile-label">Lens A Fit</div>
                      <div className="score-tile-val" style={{ color: 'var(--info)' }}>
                        {comparison.headToHead.fitScoreA}
                      </div>
                      <div className="kpi-sub" style={{ fontSize: 10.5 }}>{comparison.bookA.author.split(' ').slice(-1)[0]}</div>
                    </div>
                    <div className="score-tile" style={{ minWidth: 88 }}>
                      <div className="score-tile-label">Lens B Fit</div>
                      <div className="score-tile-val" style={{ color: 'var(--mixed)' }}>
                        {comparison.headToHead.fitScoreB}
                      </div>
                      <div className="kpi-sub" style={{ fontSize: 10.5 }}>{comparison.bookB.author.split(' ').slice(-1)[0]}</div>
                    </div>
                  </div>
                </div>

                {comparison.headToHead?.uniqueLensInsight && (
                  <div
                    style={{
                      marginBottom: 14,
                      padding: '10px 14px',
                      background: 'var(--info-soft)',
                      border: '1px solid var(--border)',
                      borderLeft: '3px solid var(--accent)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 12.8,
                      color: 'var(--ink-primary)',
                      lineHeight: 1.5,
                    }}
                  >
                    <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', marginBottom: 3 }}>
                      UNIQUE LENS TAKEAWAY
                    </div>
                    <div>{comparison.headToHead.uniqueLensInsight}</div>
                  </div>
                )}

                {/* Agreement / Core Clash / Shared Blind Spot */}
                <div className="grid-3" style={{ gap: 14 }}>
                  <div className="drawer-section" style={{ background: 'var(--bg-surface)' }}>
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--valid)', marginBottom: 6 }}>
                      WHERE BOTH AGREE
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {(comparison.headToHead.whereBothAgree || []).map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="drawer-section" style={{ background: 'var(--bg-surface)' }}>
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>
                      CORE CAUSAL CLASH
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {comparison.headToHead.coreClash}
                    </p>
                  </div>

                  <div className="drawer-section" style={{ background: 'var(--bg-surface)' }}>
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--challenged)', marginBottom: 6 }}>
                      SHARED BLIND SPOT (NEITHER EXPLAINS)
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                      {comparison.headToHead.sharedBlindSpot}
                    </p>
                  </div>
                </div>
              </section>

              {/* Side-by-Side Book Executive Cards */}
              <div className="grid-2" style={{ gap: 16 }}>
                {[
                  { side: comparison.bookA, tag: 'LENS A', tagCls: 'tag-info' },
                  { side: comparison.bookB, tag: 'LENS B', tagCls: 'tag-mixed' },
                ].map(({ side, tag, tagCls }) => (
                  <section key={side.id} className="panel" style={{ padding: '18px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span className={`tag ${tagCls}`}>{tag} · {side.overallFitScore}/100</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{side.year}</span>
                    </div>
                    <h3 className="display" style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 500 }}>
                      {side.bookTitle}
                    </h3>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 10 }}>{side.author}</div>
                    <p style={{ margin: '0 0 10px', fontSize: 12.8, color: 'var(--ink-secondary)' }}>
                      {side.executiveSummary}
                    </p>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 6 }}>
                      <strong style={{ color: 'var(--mixed)' }}>Escape-Hatch Watch:</strong> {side.escapeHatchAlert}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      <strong style={{ color: 'var(--accent)' }}>Next Prediction:</strong> {side.whatBookPredictsNext}
                    </div>
                  </section>
                ))}
              </div>

              {/* Same-News Story-by-Story Split Cards */}
              <section className="panel" style={{ padding: '20px 22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                  <div>
                    <h3 className="panel-title" style={{ fontSize: 20 }}>
                      Same News, Two Lenses ({comparison.storyComparisons.length} Shared Headlines)
                    </h3>
                    <p className="panel-sub">
                      How each book interprets, succeeds on, and breaks against the exact same live story.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {[
                      { id: 'ALL', label: `All (${comparison.storyComparisons.length})` },
                      { id: 'CLASHES', label: 'Sharpest Clashes' },
                      { id: 'BOTH_STRUGGLING', label: 'Both Struggling' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`pill-btn ${storyFilter === f.id ? 'active' : ''}`}
                        onClick={() => setStoryFilter(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {filteredStories.map((story, idx) => {
                    const badgeA = fitBadgeMeta(story.bookA.fit);
                    const badgeB = fitBadgeMeta(story.bookB.fit);
                    return (
                      <article key={idx} className="story-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginBottom: 4 }}>
                              STORY #{idx + 1} · {story.source} {story.publishedAt ? `· ${formatDate(story.publishedAt)}` : ''}
                            </div>
                            <a
                              href={story.url}
                              target="_blank"
                              rel="noreferrer"
                              className="story-headline-link"
                              style={{ fontSize: 17 }}
                            >
                              {story.headline} ↗
                            </a>
                          </div>
                        </div>

                        <div className="story-split-grid">
                          {/* Book A Reading */}
                          <div className="story-split-col">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                              <strong style={{ fontSize: 12.5, color: 'var(--info)' }}>
                                {comparison.bookA.bookTitle}
                              </strong>
                              <span className={`tag ${badgeA.cls}`}>
                                {badgeA.label} · {story.bookA.fitScore}
                              </span>
                            </div>
                            <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--ink-primary)' }}>
                              {story.bookA.bookExplanation}
                            </p>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 5 }}>
                              <strong style={{ color: 'var(--valid)' }}>Works:</strong> {story.bookA.whatWorks}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                              <strong style={{ color: 'var(--challenged)' }}>Doesn&apos;t Work:</strong> {story.bookA.whatDoesNotWork}
                            </div>
                          </div>

                          {/* Book B Reading */}
                          <div className="story-split-col">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                              <strong style={{ fontSize: 12.5, color: 'var(--mixed)' }}>
                                {comparison.bookB.bookTitle}
                              </strong>
                              <span className={`tag ${badgeB.cls}`}>
                                {badgeB.label} · {story.bookB.fitScore}
                              </span>
                            </div>
                            <p style={{ margin: '0 0 8px', fontSize: 12.5, color: 'var(--ink-primary)' }}>
                              {story.bookB.bookExplanation}
                            </p>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 5 }}>
                              <strong style={{ color: 'var(--valid)' }}>Works:</strong> {story.bookB.whatWorks}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                              <strong style={{ color: 'var(--challenged)' }}>Doesn&apos;t Work:</strong> {story.bookB.whatDoesNotWork}
                            </div>
                          </div>
                        </div>

                        <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                          <div style={{ color: 'var(--ink-secondary)' }}>
                            <strong style={{ color: 'var(--accent)' }}>Why They Diverge:</strong> {story.clashNote}
                          </div>
                          {story.marketCrossCheck && (
                            <div className="mono" style={{ fontSize: 11.2, color: 'var(--ink-muted)' }}>
                              <strong>Market Cross-Check:</strong> {story.marketCrossCheck}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}

                  {filteredStories.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '18px 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                      No stories matched that comparison filter.
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
