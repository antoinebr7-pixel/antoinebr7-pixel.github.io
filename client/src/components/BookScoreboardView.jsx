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
  const W = 82;
  const H = 22;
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
      <circle cx={W - pad} cy={lastY} r="2.4" fill={stroke} />
    </svg>
  );
}

export default function BookScoreboardView({ data, apiKeys, onSelectBook, onNavigate }) {
  const [search, setSearch] = useState('');
  const [activePillar, setActivePillar] = useState('all');
  const [yearFilter, setYearFilter] = useState('all'); // 'all' or specific publication year
  const [eraFilter, setEraFilter] = useState('all'); // all | 2024-2026 | pre-2024
  const [gradeFilter, setGradeFilter] = useState('all');
  const [verdictFilter, setVerdictFilter] = useState('all');
  const [sortBy, setSortBy] = useState('horizonDesc'); // horizonDesc default (accounts for age!)
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const pillars = referee?.pillars || [];
  const fa = referee?.falsifiabilityAnalysis;
  const yearTable = referee?.yearSummaryTable || [];
  const cia = referee?.ciaNicReview;

  const stats = useMemo(() => {
    const validated = books.filter((b) => b.verdict === 'VALIDATED').length;
    const mixed = books.filter((b) => b.verdict === 'MIXED').length;
    const challenged = books.filter((b) => b.verdict === 'CHALLENGED').length;
    const recentCount = books.filter((b) => b.era === '2024-2026').length;
    const avgHorizon = books.length
      ? Math.round(books.reduce((s, b) => s + (b.horizonAdjustedScore ?? b.confidence_score), 0) / books.length)
      : 0;
    return { validated, mixed, challenged, recentCount, avgHorizon };
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (activePillar !== 'all' && b.pillar !== activePillar) return false;
      if (yearFilter !== 'all' && String(b.year) !== String(yearFilter)) return false;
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
    if (sortBy === 'horizonDesc') sorted.sort((a, b) => (b.horizonAdjustedScore ?? 0) - (a.horizonAdjustedScore ?? 0) || b.bookAgeYears - a.bookAgeYears);
    else if (sortBy === 'liveDesc') sorted.sort((a, b) => b.confidence_score - a.confidence_score);
    else if (sortBy === 'initialDesc') sorted.sort((a, b) => (b.lifecycle?.initialScore ?? 0) - (a.lifecycle?.initialScore ?? 0));
    else if (sortBy === 'shelfLifeDesc') sorted.sort((a, b) => (b.lifecycle?.validDurationYears ?? 0) - (a.lifecycle?.validDurationYears ?? 0));
    else if (sortBy === 'liveAsc') sorted.sort((a, b) => a.confidence_score - b.confidence_score);
    else if (sortBy === 'falsDesc') sorted.sort((a, b) => (b.falsifiabilityScore || 0) - (a.falsifiabilityScore || 0));
    else if (sortBy === 'bssDesc')
      sorted.sort((a, b) => (b.brierMetrics?.brierSkillScore ?? -9) - (a.brierMetrics?.brierSkillScore ?? -9));
    else if (sortBy === 'yearDesc') sorted.sort((a, b) => Number(b.year) - Number(a.year));
    else if (sortBy === 'titleAsc') sorted.sort((a, b) => (a.bookTitle || '').localeCompare(b.bookTitle || ''));
    return sorted;
  }, [books, search, activePillar, yearFilter, eraFilter, gradeFilter, verdictFilter, sortBy]);

  function resetFilters() {
    setSearch('');
    setActivePillar('all');
    setYearFilter('all');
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
            Per-Book &amp; CIA/NIC Accountability Ledger · {books.length} Audited Works (1949–2026)
          </div>
          <h1 className="editorial-h1">
            Auditing predictive nonfiction &amp; intelligence reports by edition—adjusted for time horizon.
          </h1>
          <p className="editorial-lead">
            Every work—99 first-edition books plus 6 official CIA / NIC <em>Global Trends</em> reports—is ranked by{' '}
            <strong>Horizon-Adjusted Foresight</strong> (discounting provisional 2025–2026 releases while rewarding
            multi-decade durability), paired with <strong>Falsifiability (A–F)</strong>,{' '}
            <strong>Initial vs. Current Decay</strong>, and <strong>Per-Year Cohort Ranks</strong>.
          </p>
        </div>

        <div className="kpi-rail">
          <div className="kpi-cell">
            <div className="kpi-label">Audited Works</div>
            <div className="kpi-value">{books.length}</div>
            <div className="kpi-sub">
              {stats.validated} Valid · {stats.mixed} Mixed · {stats.challenged} Chal.
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">CIA / NIC 20-Yr Edge</div>
            <div className="kpi-value delta-up">
              +{cia?.vsCommercialSameEra?.edgePts ?? 18.8}pt
            </div>
            <div className="kpi-sub mono">
              NIC {cia?.avgHorizonScore} vs. Books {cia?.vsCommercialSameEra?.commercialAvgHorizon} (≤2021)
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Falsif. ↔ Accuracy</div>
            <div className="kpi-value delta-up">
              r = +{fa?.all?.pearsonR?.toFixed(2) ?? '0.60'}
            </div>
            <div className="kpi-sub mono">Spearman ρ = +{fa?.all?.spearmanRho?.toFixed(2) ?? '0.74'}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Publication Cohorts</div>
            <div className="kpi-value">{yearTable.length} yrs</div>
            <div className="kpi-sub">Avg Horizon Score: {stats.avgHorizon}/100</div>
          </div>
        </div>
      </section>

      {/* Quick Action Banner linking to Year Rankings & Correlation Lab */}
      <div
        style={{
          marginBottom: 18,
          padding: '12px 16px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          fontSize: 13,
        }}
      >
        <div style={{ flex: '1 1 480px', color: 'var(--ink-secondary)' }}>
          <strong style={{ color: 'var(--ink-primary)' }}>Age-Adjusted Ranking Active:</strong> Brand-new 2025–2026
          releases carry a provisional recency discount (<span className="mono">0.82x–0.86x</span>), elevating proven
          10–40 yr winners (<em>Superforecasting</em> 98, <em>Amusing Ourselves to Death</em> 97, <em>The Black Swan</em> 94,{' '}
          <em>CIA/NIC Paradox of Progress</em> 92).
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => onNavigate && onNavigate('newslens')}>
            Read News Through a Book →
          </button>
          <button type="button" className="btn" onClick={() => onNavigate && onNavigate('timeline')}>
            Years, Decay &amp; CIA Audit →
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate && onNavigate('accountability')}>
            Falsifiability vs. Accuracy →
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <section className="toolbar" aria-label="Book scoreboard filters">
        <div className="toolbar-group" style={{ width: '100%', justifyContent: 'space-between' }}>
          <div className="toolbar-group">
            <input
              id="book-search-input"
              type="search"
              className="input-field search-input"
              placeholder="Search 105 books & CIA/NIC reports…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search books and reports"
            />

            <select
              id="filter-pub-year"
              className="select-field"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                if (e.target.value !== 'all') setEraFilter('all');
              }}
              aria-label="Rank by specific publication year"
            >
              <option value="all">Rank All Years ({yearTable.length})</option>
              {yearTable.map((y) => (
                <option key={y.year} value={y.year}>
                  Year {y.year} ({y.count} {y.count === 1 ? 'work' : 'works'}{y.hasCiaReport ? ' · CIA/NIC' : ''})
                </option>
              ))}
            </select>

            <div className="toolbar-group" role="group" aria-label="Era filter">
              {[
                { id: 'all', label: 'All Eras' },
                { id: '2024-2026', label: `2024–2026 (${stats.recentCount})` },
                { id: 'pre-2024', label: `Pre-2024 (${books.length - stats.recentCount})` },
              ].map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`pill-btn ${eraFilter === e.id && yearFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setYearFilter('all');
                    setEraFilter(e.id);
                  }}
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
              aria-label="Sort works"
            >
              <option value="horizonDesc">Sort: Horizon-Adjusted (Age-Weighted)</option>
              <option value="liveDesc">Sort: Raw Live Score (High → Low)</option>
              <option value="initialDesc">Sort: Initial Score (Yrs 1–3)</option>
              <option value="shelfLifeDesc">Sort: Longest Valid Shelf-Life (Yrs)</option>
              <option value="falsDesc">Sort: Falsifiability Grade</option>
              <option value="bssDesc">Sort: Brier Skill Score (BSS)</option>
              <option value="yearDesc">Sort: Newest First (2026 → 1949)</option>
              <option value="liveAsc">Sort: Raw Live Score (Low → High)</option>
              <option value="titleAsc">Sort: Title (A → Z)</option>
            </select>
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, fontSize: 12.5, color: 'var(--ink-muted)', flexWrap: 'wrap', gap: 8 }}>
        <span>
          {yearFilter !== 'all'
            ? `Ranked leaderboard for Publication Year ${yearFilter} (ordered by Horizon-Adjusted Score).`
            : 'Showing per-book & CIA/NIC report rankings with Initial vs. Current Decay and Age-Adjusted Horizon Scores.'}
        </span>
        <span className="mono" style={{ fontWeight: 600 }}>
          Showing {filteredBooks.length} of {books.length} works
        </span>
      </div>

      {/* Empty State */}
      {filteredBooks.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '52px 24px' }}>
          <div className="display" style={{ fontSize: 22, marginBottom: 8 }}>
            No books or reports match those filters
          </div>
          <p style={{ color: 'var(--ink-muted)', margin: '0 0 18px', fontSize: 13.5 }}>
            Try resetting your publication year, search query, or grade filter.
          </p>
          <button className="btn btn-primary" onClick={resetFilters}>
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* Swiss Tabular Ledger View */
        <section className="panel" style={{ padding: '12px 16px' }}>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Title &amp; Author</th>
                  <th>Year (Rank)</th>
                  <th style={{ textAlign: 'center' }}>Falsif.</th>
                  <th style={{ textAlign: 'right' }}>Initial</th>
                  <th style={{ textAlign: 'right' }}>Raw</th>
                  <th style={{ textAlign: 'right' }}>Horizon</th>
                  <th>Shelf-Life / Break</th>
                  <th>Verdict</th>
                </tr>
              </thead>
              <tbody>
                {filteredBooks.map((book, idx) => {
                  const lc = book.lifecycle || {};
                  return (
                    <tr key={book.id} style={{ cursor: 'pointer' }} onClick={() => onSelectBook(book)}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--ink-muted)' }}>#{idx + 1}</td>
                      <td>
                        <div className="display" style={{ fontSize: 15, fontWeight: 600 }}>
                          {book.bookTitle || book.title}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {book.author} · <span className="tag tag-neutral" style={{ fontSize: 10, padding: '1px 5px' }}>{book.pillarLabel}</span>
                        </div>
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        <strong>{book.year}</strong>{' '}
                        <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          (#{book.rankings?.yearRank}/{book.rankings?.yearCohortSize})
                        </span>
                      </td>
                      <td className={`mono ${gradeToneClass(book.falsifiabilityGrade)}`} style={{ textAlign: 'center', fontWeight: 700 }}>
                        {book.falsifiabilityGrade}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', color: 'var(--ink-secondary)' }}>{lc.initialScore}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{book.confidence_score}</td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent)', fontSize: 14 }}>
                        {book.horizonAdjustedScore}
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>
                        {lc.brokeYear ? (
                          <span className="delta-down">Broke {lc.brokeYear} (held {lc.validDurationYears}y)</span>
                        ) : (
                          <span className="delta-up">Held {lc.validDurationYears}y</span>
                        )}
                      </td>
                      <td>
                        <span className={`tag ${verdictTagClass(book.verdict)}`}>{book.verdict}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Editorial Cards Grid */
        <section className="book-grid" aria-label="Audited works list">
          {filteredBooks.map((book, idx) => {
            const bss = book.brierMetrics?.brierSkillScore ?? 0;
            const lc = book.lifecycle || {};
            const agePts = book.horizonMetrics?.ageAdjustmentPts ?? 0;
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
                      <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)' }}>
                        #{idx + 1}
                      </span>
                      <span className={`tag ${book.pillar === 'intelligence' ? 'tag-info' : 'tag-neutral'}`}>
                        {book.pillarLabel}
                      </span>
                      <span className={`tag ${verdictTagClass(book.verdict)}`}>{book.verdict}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {book.year} · #{book.rankings?.yearRank}/{book.rankings?.yearCohortSize} in &apos;{String(book.year).slice(2)}
                      </span>
                    </div>
                    <h2 className="book-title">{book.bookTitle || book.title}</h2>
                    <div className="book-byline">
                      {book.author} · {book.publisher}
                    </div>
                  </div>

                  {/* Paired Score Tiles: Falsifiability + Horizon-Adj + Raw */}
                  <div className="paired-scores">
                    <div className="score-tile" style={{ minWidth: 56 }} title={`Popper Falsifiability: ${book.falsifiabilityScore}/100`}>
                      <div className="score-tile-label">Falsif.</div>
                      <div className={`score-tile-val ${gradeToneClass(book.falsifiabilityGrade)}`} style={{ fontSize: 18 }}>
                        {book.falsifiabilityGrade}
                      </div>
                    </div>
                    <div className="score-tile" style={{ minWidth: 64 }} title={`Age-Adjusted Horizon Score (${book.horizonMetrics?.horizonTier}: ${agePts >= 0 ? '+' : ''}${agePts}pt)`}>
                      <div className="score-tile-label">Horizon</div>
                      <div className="score-tile-val" style={{ fontSize: 18, color: 'var(--accent)' }}>
                        {book.horizonAdjustedScore}
                      </div>
                    </div>
                    <div className="score-tile" style={{ minWidth: 56 }} title="Unadjusted Current 1-Year Live Score">
                      <div className="score-tile-label">Raw</div>
                      <div className="score-tile-val" style={{ fontSize: 18 }}>
                        {book.confidence_score}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="book-thesis">{book.tagline}</p>

                {/* Lifecycle + Escape Hatch Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`tag mono ${lc.brokeYear ? 'tag-challenged' : book.horizonMetrics?.isProvisional ? 'tag-info' : 'tag-valid'}`} style={{ fontSize: 10.5 }}>
                    {lc.brokeYear
                      ? `Init ${lc.initialScore} → Broke ${lc.brokeYear} (Held ${lc.validDurationYears}y)`
                      : book.horizonMetrics?.isProvisional
                      ? `Provisional (${agePts}pt age disc.)`
                      : `Init ${lc.initialScore} · Holding ${lc.validDurationYears}y`}
                  </span>
                  {book.escapeHatches?.length ? (
                    <span className="tag tag-neutral" style={{ fontSize: 10.5 }}>
                      {book.escapeHatches[0]}
                    </span>
                  ) : null}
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
                    <span style={{ color: 'var(--ink-muted)' }}>
                      Age {book.bookAgeYears < 1 ? '<1y' : `${book.bookAgeYears}y`} ({agePts >= 0 ? '+' : ''}{agePts}pt)
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
