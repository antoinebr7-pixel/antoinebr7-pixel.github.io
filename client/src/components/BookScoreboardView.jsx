import React, { useMemo, useState } from 'react';
import AuditCustomBookModal from './AuditCustomBookModal.jsx';

function gradeToneClass(grade = '') {
  if (grade.startsWith('A') || grade === 'B+') return 'grade-high';
  if (grade.startsWith('B') || grade.startsWith('C')) return 'grade-mid';
  return 'grade-low';
}

function verdictTagClass(verdict) {
  if (verdict === 'VALIDATED') return 'tag-valid';
  if (verdict === 'CHALLENGED') return 'tag-challenged';
  return 'tag-mixed';
}

function MiniSparkline({ points = [], verdict }) {
  if (points.length < 2) return null;
  const W = 94;
  const H = 26;
  const pad = 3;
  const stroke =
    verdict === 'VALIDATED'
      ? 'var(--valid)'
      : verdict === 'CHALLENGED'
      ? 'var(--challenged)'
      : 'var(--mixed)';

  const d = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (W - pad * 2);
      const y = H - pad - ((Math.max(12, Math.min(100, p.score)) - 12) / 88) * (H - pad * 2);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const last = points[points.length - 1];
  const lastY = H - pad - ((Math.max(12, Math.min(100, last.score)) - 12) / 88) * (H - pad * 2);

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ display: 'block' }}>
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
      <circle cx={W - pad} cy={lastY} r="2.6" fill={stroke} />
    </svg>
  );
}

export default function BookScoreboardView({ data, apiKeys, onSelectBook }) {
  const [search, setSearch] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all'); // all | high | mid | low
  const [verdictFilter, setVerdictFilter] = useState('all'); // all | VALIDATED | MIXED | CHALLENGED
  const [sortBy, setSortBy] = useState('liveDesc'); // liveDesc | liveAsc | falsDesc | bssDesc | yearDesc
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const pillars = referee?.pillars || [];

  const stats = useMemo(() => {
    const validated = books.filter((b) => b.verdict === 'VALIDATED').length;
    const mixed = books.filter((b) => b.verdict === 'MIXED').length;
    const challenged = books.filter((b) => b.verdict === 'CHALLENGED').length;
    const avgLive = books.length
      ? Math.round(books.reduce((s, b) => s + b.confidence_score, 0) / books.length)
      : 0;
    const avgBss = books.length
      ? (books.reduce((s, b) => s + (b.brierMetrics?.brierSkillScore ?? 0), 0) / books.length).toFixed(2)
      : '0.00';
    const highFals = books.filter((b) => (b.falsifiabilityScore || 0) >= 80).length;
    return { validated, mixed, challenged, avgLive, avgBss, highFals };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (activePillar !== 'all' && b.pillar !== activePillar) return false;
      if (verdictFilter !== 'all' && b.verdict !== verdictFilter) return false;
      if (gradeFilter === 'high' && !(b.falsifiabilityGrade.startsWith('A') || b.falsifiabilityGrade.startsWith('B'))) {
        return false;
      }
      if (gradeFilter === 'mid' && !b.falsifiabilityGrade.startsWith('C')) return false;
      if (gradeFilter === 'low' && !(b.falsifiabilityGrade === 'D' || b.falsifiabilityGrade === 'F')) return false;
      if (q) {
        const hay = `${b.bookTitle} ${b.author} ${b.publisher} ${b.year} ${b.isbn13} ${(b.escapeHatches || []).join(' ')} ${b.tagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'liveDesc') sorted.sort((a, b) => b.confidence_score - a.confidence_score);
    else if (sortBy === 'liveAsc') sorted.sort((a, b) => a.confidence_score - b.confidence_score);
    else if (sortBy === 'falsDesc') sorted.sort((a, b) => (b.falsifiabilityScore || 0) - (a.falsifiabilityScore || 0));
    else if (sortBy === 'bssDesc')
      sorted.sort((a, b) => (b.brierMetrics?.brierSkillScore ?? -9) - (a.brierMetrics?.brierSkillScore ?? -9));
    else if (sortBy === 'yearDesc') sorted.sort((a, b) => Number(b.year) - Number(a.year));
    return sorted;
  }, [books, search, activePillar, gradeFilter, verdictFilter, sortBy]);

  function resetFilters() {
    setSearch('');
    setActivePillar('all');
    setGradeFilter('all');
    setVerdictFilter('all');
  }

  return (
    <div className="stagger-in">
      {/* Editorial Hero */}
      <section className="editorial-hero">
        <div>
          <div className="editorial-kicker">Per-Book Accountability Ledger · Immutable 1st-Edition Snapshots</div>
          <h1 className="editorial-h1">
            Auditing predictive nonfiction by first-edition book—not author myth.
          </h1>
          <p className="editorial-lead">
            Every book is locked to its original first-edition claims and graded on a paired Goodhart-proof
            standard: an upfront <strong>Falsifiability Grade (A–F)</strong> alongside a{' '}
            <strong>1-Year Live Market Score</strong> and <strong>Brier Skill Score (BSS)</strong> powered by
            Kalshi, Polymarket, Metaculus, and global macro feeds.
          </p>
        </div>

        <div className="kpi-rail">
          <div className="kpi-cell">
            <div className="kpi-label">Books Audited</div>
            <div className="kpi-value">{books.length}</div>
            <div className="kpi-sub">
              {stats.validated} Validated · {stats.mixed} Mixed · {stats.challenged} Challenged
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Avg 1Y Live Score</div>
            <div className="kpi-value">{stats.avgLive}/100</div>
            <div className="kpi-sub mono">Mean BSS: {Number(stats.avgBss) >= 0 ? `+${stats.avgBss}` : stats.avgBss}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">High Falsifiability</div>
            <div className="kpi-value">{stats.highFals}/{books.length}</div>
            <div className="kpi-sub">Books scoring ≥80 Popper grade</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Live Market Feeds</div>
            <div className="kpi-value">{data.filterAudit?.includedCount || 0}</div>
            <div className="kpi-sub">Non-sports contracts bound</div>
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="toolbar" aria-label="Book scoreboard filters">
        <div className="toolbar-group">
          <input
            id="book-search-input"
            type="search"
            className="input-field search-input"
            placeholder="Search book title, author, escape hatch…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search books"
          />

          <div className="toolbar-group" role="group" aria-label="Category filter">
            {pillars.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`pill-btn ${activePillar === p.id ? 'active' : ''}`}
                onClick={() => setActivePillar(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-group">
          <select
            id="filter-grade"
            className="select-field"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            aria-label="Filter by falsifiability grade"
          >
            <option value="all">All Grades (A–F)</option>
            <option value="high">Grades A–B (Testable)</option>
            <option value="mid">Grade C (Elastic)</option>
            <option value="low">Grades D–F (Rubber-Band)</option>
          </select>

          <select
            id="filter-verdict"
            className="select-field"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value)}
            aria-label="Filter by verdict"
          >
            <option value="all">All Verdicts</option>
            <option value="VALIDATED">Validated Only ({stats.validated})</option>
            <option value="MIXED">Mixed / Capped ({stats.mixed})</option>
            <option value="CHALLENGED">Challenged ({stats.challenged})</option>
          </select>

          <select
            id="sort-books"
            className="select-field"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort books"
          >
            <option value="liveDesc">Sort: Live Score (High → Low)</option>
            <option value="liveAsc">Sort: Live Score (Low → High)</option>
            <option value="falsDesc">Sort: Falsifiability Grade</option>
            <option value="bssDesc">Sort: Brier Skill Score (BSS)</option>
            <option value="yearDesc">Sort: Publication Year</option>
          </select>

          <button
            id="btn-audit-custom-book"
            type="button"
            className="btn btn-primary"
            onClick={() => setCustomModalOpen(true)}
          >
            + Audit Any Book
          </button>
        </div>
      </section>

      {/* Per-Book Edition Split Callout (Shows why Per-Book matters!) */}
      <div
        style={{
          marginBottom: 18,
          padding: '11px 16px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          fontSize: 12.5,
          color: 'var(--ink-secondary)',
        }}
      >
        <span>
          <strong style={{ color: 'var(--ink-primary)' }}>Why Per-Book, Not Per-Author?</strong>{' '}
          Separating <em>The Fourth Turning</em> (1997 1st Ed. — Grade C · Score 39, missed 2020/2025 deadlines) from{' '}
          <em>The Fourth Turning Is Here</em> (2023 Sequel — Grade D · Score 61, stretched to 2030/2033) exposes silent horizon resets immediately.
        </span>
        <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
          Showing {filteredBooks.length} of {books.length} editions
        </span>
      </div>

      {/* Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '52px 24px' }}>
          <div className="display" style={{ fontSize: 22, marginBottom: 8 }}>
            No books match those filters
          </div>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 18px', fontSize: 13.5 }}>
            Try clearing your search query or switching back to all falsifiability grades and categories.
          </p>
          <button className="btn btn-primary" onClick={resetFilters}>
            Reset All Filters
          </button>
        </div>
      ) : (
        <section className="book-grid" aria-label="Audited books list">
          {filteredBooks.map((book) => {
            const bss = book.brierMetrics?.brierSkillScore ?? 0;
            const d1y = book.historyStats?.delta1yPts ?? 0;
            return (
              <button
                key={book.id}
                id={`book-card-${book.id}`}
                type="button"
                className="book-card"
                onClick={() => onSelectBook(book)}
              >
                <div className="book-card-top">
                  <div style={{ minWidth: 0 }}>
                    <div className="book-meta-row">
                      <span className="tag tag-neutral">{book.pillarLabel}</span>
                      <span className={`tag ${verdictTagClass(book.verdict)}`}>{book.verdict}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {book.edition} · {book.year}
                      </span>
                    </div>
                    <h2 className="book-title">{book.bookTitle || book.title}</h2>
                    <div className="book-byline">
                      {book.author} · {book.publisher}
                    </div>
                  </div>

                  {/* Paired Primary Metric Block */}
                  <div className="paired-scores">
                    <div className="score-tile" title="Upfront Popper Falsifiability Grade (A–F)">
                      <div className="score-tile-label">Falsif.</div>
                      <div className={`score-tile-val ${gradeToneClass(book.falsifiabilityGrade)}`}>
                        {book.falsifiabilityGrade}
                      </div>
                    </div>
                    <div className="score-tile" title="1-Year Live Market Score (0–100)">
                      <div className="score-tile-label">1Y Live</div>
                      <div className="score-tile-val">{book.confidence_score}</div>
                    </div>
                  </div>
                </div>

                <p className="book-thesis">{book.tagline}</p>

                {/* Escape-Hatch / Updating Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {book.escapeHatches?.length ? (
                    book.escapeHatches.slice(0, 2).map((eh) => (
                      <span key={eh} className="tag tag-challenged" style={{ fontSize: 10.5 }}>
                        {eh}
                      </span>
                    ))
                  ) : (
                    <span className="tag tag-valid" style={{ fontSize: 10.5 }}>
                      No Escape Hatches
                    </span>
                  )}
                  {book.updatingCredit?.status === 'HONEST_UPDATER' && (
                    <span className="tag tag-info" style={{ fontSize: 10.5 }}>
                      {book.updatingCredit.label}
                    </span>
                  )}
                </div>

                {/* Bottom Metrics Row */}
                <div className="book-metrics-bar">
                  <div className="book-metrics-left mono">
                    <span>
                      BSS{' '}
                      <strong className={bss >= 0.15 ? 'delta-up' : bss < 0 ? 'delta-down' : ''}>
                        {bss >= 0 ? '+' : ''}
                        {bss.toFixed(2)}
                      </strong>
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>·</span>
                    <span>
                      1Y{' '}
                      <strong className={d1y >= 0 ? 'delta-up' : 'delta-down'}>
                        {d1y >= 0 ? '+' : ''}
                        {d1y}pt
                      </strong>
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <MiniSparkline points={book.history12m} verdict={book.verdict} />
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                      Dossier →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {customModalOpen && (
        <AuditCustomBookModal apiKeys={apiKeys} onClose={() => setCustomModalOpen(false)} />
      )}
    </div>
  );
}
