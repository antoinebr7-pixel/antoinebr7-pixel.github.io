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
  const W = 88;
  const H = 24;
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
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={W - pad} cy={lastY} r="2.5" fill={stroke} />
    </svg>
  );
}

export default function BookScoreboardView({ data, apiKeys, onSelectBook, onNavigate }) {
  const [search, setSearch] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [eraFilter, setEraFilter] = useState('all'); // all | 2024-2026 | pre-2024
  const [gradeFilter, setGradeFilter] = useState('all'); // all | A | B | C | DF
  const [verdictFilter, setVerdictFilter] = useState('all');
  const [sortBy, setSortBy] = useState('liveDesc');
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const pillars = referee?.pillars || [];
  const fa = referee?.falsifiabilityAnalysis;

  const stats = useMemo(() => {
    const validated = books.filter((b) => b.verdict === 'VALIDATED').length;
    const mixed = books.filter((b) => b.verdict === 'MIXED').length;
    const challenged = books.filter((b) => b.verdict === 'CHALLENGED').length;
    const recentCount = books.filter((b) => b.era === '2024-2026').length;
    const avgLive = books.length
      ? Math.round(books.reduce((s, b) => s + b.confidence_score, 0) / books.length)
      : 0;
    return { validated, mixed, challenged, recentCount, avgLive };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (activePillar !== 'all' && b.pillar !== activePillar) return false;
      if (eraFilter !== 'all' && b.era !== eraFilter) return false;
      if (verdictFilter !== 'all' && b.verdict !== verdictFilter) return false;
      if (gradeFilter === 'A' && !(b.falsifiabilityGrade === 'A' || b.falsifiabilityGrade === 'A-')) return false;
      if (gradeFilter === 'B' && !b.falsifiabilityGrade.startsWith('B')) return false;
      if (gradeFilter === 'C' && !b.falsifiabilityGrade.startsWith('C')) return false;
      if (gradeFilter === 'DF' && !(b.falsifiabilityGrade === 'D' || b.falsifiabilityGrade === 'F')) return false;
      if (q) {
        const hay = `${b.bookTitle} ${b.author} ${b.publisher} ${b.year} ${b.pillarLabel} ${(b.escapeHatches || []).join(' ')} ${b.tagline}`.toLowerCase();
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
    else if (sortBy === 'titleAsc') sorted.sort((a, b) => (a.bookTitle || '').localeCompare(b.bookTitle || ''));
    return sorted;
  }, [books, search, activePillar, eraFilter, gradeFilter, verdictFilter, sortBy]);

  function resetFilters() {
    setSearch('');
    setActivePillar('all');
    setEraFilter('all');
    setGradeFilter('all');
    setVerdictFilter('all');
  }

  return (
    <div className="stagger-in">
      {/* Editorial Hero */}
      <section className="editorial-hero">
        <div>
          <div className="editorial-kicker">
            Per-Book Accountability Ledger · {books.length} Immutable First Editions
          </div>
          <h1 className="editorial-h1">
            Auditing predictive nonfiction by first-edition book—not author myth.
          </h1>
          <p className="editorial-lead">
            Every book—from 2024–2026 releases to foundational classics—is locked to its first-edition claims and
            graded on a paired Goodhart-proof standard: <strong>Falsifiability Grade (A–F)</strong>,{' '}
            <strong>1-Year Live Market Score</strong>, and <strong>Brier Skill Score (BSS)</strong>.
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
            <div className="kpi-label">Falsif. ↔ Accuracy</div>
            <div className="kpi-value delta-up">
              r = +{fa?.all?.pearsonR?.toFixed(2) ?? '0.60'}
            </div>
            <div className="kpi-sub mono">
              Spearman ρ = +{fa?.all?.spearmanRho?.toFixed(2) ?? '0.74'} · R² {((fa?.all?.rSquared ?? 0.36) * 100).toFixed(0)}%
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">2024–2026 Releases</div>
            <div className="kpi-value">{stats.recentCount}</div>
            <div className="kpi-sub">+{books.length - stats.recentCount} Pre-2024 Canon</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Avg 1Y Live Score</div>
            <div className="kpi-value">{stats.avgLive}/100</div>
            <div className="kpi-sub">{data.filterAudit?.includedCount || 0} non-sports markets bound</div>
          </div>
        </div>
      </section>

      {/* Live Statistical Finding Banner linking directly to Correlation Lab */}
      {fa?.all && (
        <div
          style={{
            marginBottom: 18,
            padding: '13px 16px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            fontSize: 13,
          }}
        >
          <div style={{ flex: '1 1 520px', color: 'var(--ink-secondary)' }}>
            <strong style={{ color: 'var(--ink-primary)' }}>
              Empirical Finding (n = {fa.all.n} books):
            </strong>{' '}
            Grade A/A- books average <strong className="mono">{fa.all.gradeBands[0].meanAccuracy}/100</strong> ({fa.all.gradeBands[0].validationRatePct}% validated), while Grade D/F rubber-band books average just{' '}
            <strong className="mono">{fa.all.gradeBands[3].meanAccuracy}/100</strong> ({fa.all.gradeBands[3].validationRatePct}% validated, mean BSS{' '}
            <strong className="mono delta-down">{fa.all.gradeBands[3].meanBss}</strong>). High falsifiability is necessary—not sufficient—for accuracy.
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate && onNavigate('accountability')}
          >
            Open Falsifiability vs. Accuracy Lab →
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <section className="toolbar" aria-label="Book scoreboard filters">
        <div className="toolbar-group" style={{ width: '100%', justifyContent: 'space-between' }}>
          <div className="toolbar-group">
            <input
              id="book-search-input"
              type="search"
              className="input-field search-input"
              placeholder="Search 99 books by title, author, topic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search books"
            />

            <div className="toolbar-group" role="group" aria-label="Era filter">
              {[
                { id: 'all', label: `All Eras (${books.length})` },
                { id: '2024-2026', label: `2024–2026 (${stats.recentCount})` },
                { id: 'pre-2024', label: `Pre-2024 (${books.length - stats.recentCount})` },
              ].map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`pill-btn ${eraFilter === e.id ? 'active' : ''}`}
                  onClick={() => setEraFilter(e.id)}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>

          <div className="toolbar-group">
            <button
              type="button"
              className={`pill-btn ${viewMode === 'cards' ? 'active' : ''}`}
              onClick={() => setViewMode('cards')}
            >
              Cards
            </button>
            <button
              type="button"
              className={`pill-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
            <button
              id="btn-audit-custom-book"
              type="button"
              className="btn btn-primary"
              onClick={() => setCustomModalOpen(true)}
            >
              + Audit Any Book
            </button>
          </div>
        </div>

        <div className="toolbar-group" style={{ width: '100%', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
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

          <div className="toolbar-group">
            <select
              id="filter-grade"
              className="select-field"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              aria-label="Filter by falsifiability grade"
            >
              <option value="all">All Grades (A–F)</option>
              <option value="A">Grades A / A-</option>
              <option value="B">Grades B+ / B / B-</option>
              <option value="C">Grades C+ / C / C-</option>
              <option value="DF">Grades D / F</option>
            </select>

            <select
              id="filter-verdict"
              className="select-field"
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
              aria-label="Filter by verdict"
            >
              <option value="all">All Verdicts</option>
              <option value="VALIDATED">Validated ({stats.validated})</option>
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
              <option value="yearDesc">Sort: Newest First (2026 → 1949)</option>
              <option value="titleAsc">Sort: Book Title (A → Z)</option>
            </select>
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, fontSize: 12.5, color: 'var(--ink-muted)' }}>
        <span>
          Multi-book authors (Smil ×3, Dalio ×2, Howe ×2, Taleb ×2, Harari ×2, Pinker ×2, Diamond ×3, Doctorow ×2) are graded strictly per individual book &amp; edition.
        </span>
        <span className="mono" style={{ fontWeight: 600 }}>
          Showing {filteredBooks.length} of {books.length} books
        </span>
      </div>

      {/* Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '52px 24px' }}>
          <div className="display" style={{ fontSize: 22, marginBottom: 8 }}>
            No books match those filters
          </div>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 18px', fontSize: 13.5 }}>
            Try clearing your search query or switching back to all eras, grades, and categories.
          </p>
          <button className="btn btn-primary" onClick={resetFilters}>
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* Swiss Tabular Ledger View (great for scanning all 99 books!) */
        <section className="panel" style={{ padding: '12px 16px' }}>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book Title &amp; Author</th>
                  <th>Year</th>
                  <th>Theme</th>
                  <th style={{ textAlign: 'center' }}>Falsif.</th>
                  <th style={{ textAlign: 'right' }}>1Y Live</th>
                  <th style={{ textAlign: 'right' }}>BSS</th>
                  <th>Verdict</th>
                  <th>Escape Hatch / Credit</th>
                </tr>
              </thead>
              <tbody>
                {filteredBooks.map((book) => {
                  const bss = book.brierMetrics?.brierSkillScore ?? 0;
                  return (
                    <tr
                      key={book.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectBook(book)}
                    >
                      <td>
                        <div className="display" style={{ fontSize: 15, fontWeight: 600 }}>
                          {book.bookTitle || book.title}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{book.author}</div>
                      </td>
                      <td className="mono">{book.year}</td>
                      <td><span className="tag tag-neutral">{book.pillarLabel}</span></td>
                      <td className={`mono ${gradeToneClass(book.falsifiabilityGrade)}`} style={{ textAlign: 'center', fontWeight: 700, fontSize: 14 }}>
                        {book.falsifiabilityGrade}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, fontSize: 14 }}>
                        {book.confidence_score}
                      </td>
                      <td className={`mono ${bss >= 0.15 ? 'delta-up' : bss < 0 ? 'delta-down' : ''}`} style={{ textAlign: 'right', fontWeight: 600 }}>
                        {bss >= 0 ? '+' : ''}{bss.toFixed(2)}
                      </td>
                      <td>
                        <span className={`tag ${verdictTagClass(book.verdict)}`}>{book.verdict}</span>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {book.escapeHatches?.length ? (
                          <span className="tag tag-challenged">{book.escapeHatches[0]}</span>
                        ) : book.updatingCredit?.status === 'HONEST_UPDATER' ? (
                          <span className="tag tag-info">{book.updatingCredit.label}</span>
                        ) : (
                          <span style={{ color: 'var(--ink-muted)' }}>Clean</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Editorial Book Cards Grid */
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
                        {book.year}
                      </span>
                    </div>
                    <h2 className="book-title">{book.bookTitle || book.title}</h2>
                    <div className="book-byline">
                      {book.author} · {book.publisher}
                    </div>
                  </div>

                  <div className="paired-scores">
                    <div className="score-tile" title={`Popper Falsifiability: ${book.falsifiabilityScore}/100`}>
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
