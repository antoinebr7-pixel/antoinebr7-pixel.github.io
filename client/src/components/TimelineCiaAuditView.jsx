import React, { useMemo, useState } from 'react';

function verdictTagClass(verdict) {
  if (verdict === 'VALIDATED') return 'tag-valid';
  if (verdict === 'CHALLENGED') return 'tag-challenged';
  return 'tag-mixed';
}

function decayTag(status) {
  if (status === 'STILL_HOLDING') return { cls: 'tag-valid', label: 'Still Holding' };
  if (status === 'PROVISIONAL_NEW') return { cls: 'tag-info', label: 'Provisional (New)' };
  if (status === 'DEGRADED_LATE') return { cls: 'tag-mixed', label: 'Degraded Late' };
  if (status === 'BROKE_EARLY') return { cls: 'tag-challenged', label: 'Broke Early' };
  return { cls: 'tag-challenged', label: 'Never Validated' };
}

export default function TimelineCiaAuditView({ data, onSelectBook }) {
  const referee = data.pipeline?.theoryReferee;
  const books = referee?.frameworks || [];
  const yearTable = referee?.yearSummaryTable || [];
  const cia = referee?.ciaNicReview;

  const [selectedYear, setSelectedYear] = useState('all'); // 'all' or specific year string
  const [decayFilter, setDecayFilter] = useState('notable'); // notable | BROKE_EARLY | DEGRADED_LATE | STILL_HOLDING | PROVISIONAL_NEW | all

  const bookMap = useMemo(() => Object.fromEntries(books.map((b) => [b.id, b])), [books]);

  const yearCohortBooks = useMemo(() => {
    if (selectedYear === 'all') return [];
    return books
      .filter((b) => String(b.year) === String(selectedYear))
      .sort((a, b) => (a.rankings?.yearRank ?? 99) - (b.rankings?.yearRank ?? 99));
  }, [books, selectedYear]);

  const decayBooks = useMemo(() => {
    if (decayFilter === 'notable') {
      const iconicIds = [
        'book_crash_proof',
        'book_end_of_history',
        'book_fourth_turning_1997',
        'book_homo_deus',
        'book_bitcoin_standard',
        'book_coming_collapse_china',
        'book_great_crash_ahead',
        'book_next_100_years',
        'book_changing_world_order',
        'book_situational_awareness',
        'book_nic_gt2020_2004',
        'book_nic_gt2025_2008',
        'book_nic_gt2035_2017',
        'book_superforecasting',
        'book_black_swan',
        'book_amusing_ourselves',
      ];
      return iconicIds.map((id) => bookMap[id]).filter(Boolean);
    }
    if (decayFilter === 'all') {
      return [...books].sort((a, b) => b.bookAgeYears - a.bookAgeYears);
    }
    return books
      .filter((b) => {
        if (decayFilter === 'BROKE') {
          return b.lifecycle?.decayStatus === 'BROKE_EARLY' || b.lifecycle?.decayStatus === 'NEVER_VALIDATED';
        }
        return b.lifecycle?.decayStatus === decayFilter;
      })
      .sort((a, b) => (b.lifecycle?.validDurationYears ?? 0) - (a.lifecycle?.validDurationYears ?? 0));
  }, [books, bookMap, decayFilter]);

  return (
    <div className="stagger-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header & Horizon Formula Explainer */}
      <section className="panel">
        <div className="editorial-kicker">
          Age-Adjusted Foresight · Per-Year Rankings · 20-Year CIA / NIC Intelligence Audit
        </div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 500, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Time-Horizon Difficulty, Prediction Shelf-Life &amp; CIA Global Trends
        </h1>
        <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)', maxWidth: 840, fontSize: 14.5 }}>
          Being right in 2026 about a book published in 2025 is vastly easier than staying right 10–40 years after
          publication. Meridian separates <strong>Initial Score (Yrs 1–3)</strong>, <strong>When a Book Broke</strong>,{' '}
          <strong>How Long It Held</strong>, and a <strong>Horizon-Adjusted Foresight Score</strong> that discounts
          provisional 2025–2026 titles (<span className="mono">0.82x–0.86x</span>) while compounding multi-decade hits
          (up to <span className="mono">1.17x</span>) and compounding multi-decade misses downward.
        </p>

        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            fontSize: 12.5,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span className="mono">
            <strong>Horizon Formula:</strong> Score = clamp(0..100, 50 + (Raw − 50) × AgeFactor)
          </span>
          <span style={{ color: 'var(--ink-muted)' }}>
            2025–26: Provisional (0.82x–0.86x) · 2022–24: Short (0.92x–0.97x) · 2016–21: Med (1.03x–1.07x) · ≤2015: Long (1.11x–1.17x)
          </span>
        </div>
      </section>

      {/* SECTION 1: RANK PER PUBLICATION YEAR */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Rank Per Publication Year ({yearTable.length} Cohorts · 1949–2026)</h2>
            <p className="panel-sub">
              Pick any publication year to inspect its full ranked leaderboard—or compare every cohort&apos;s #1 winner vs. worst miss.
            </p>
          </div>

          <div className="toolbar-group">
            <select
              id="year-cohort-select"
              className="select-field"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Select publication year cohort"
            >
              <option value="all">All Years Summary Table ({yearTable.length} years)</option>
              {yearTable.map((y) => (
                <option key={y.year} value={y.year}>
                  {y.year} Cohort ({y.count} {y.count === 1 ? 'work' : 'works'}{y.hasCiaReport ? ' · incl. CIA/NIC' : ''})
                </option>
              ))}
            </select>
            {selectedYear !== 'all' && (
              <button type="button" className="btn" onClick={() => setSelectedYear('all')}>
                ← All Years
              </button>
            )}
          </div>
        </div>

        {/* Quick Year Jump Chips (Years with >= 3 works or CIA/NIC reports) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
          <button
            type="button"
            className={`pill-btn ${selectedYear === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedYear('all')}
          >
            All Years
          </button>
          {yearTable
            .filter((y) => y.count >= 3 || y.hasCiaReport)
            .map((y) => (
              <button
                key={y.year}
                type="button"
                className={`pill-btn ${selectedYear === y.year ? 'active' : ''}`}
                onClick={() => setSelectedYear(y.year)}
              >
                {y.year} ({y.count}){y.hasCiaReport ? ' ★' : ''}
              </button>
            ))}
        </div>

        {selectedYear !== 'all' ? (
          /* Single-Year Ranked Leaderboard */
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rank in {selectedYear}</th>
                  <th>Book / Report &amp; Author</th>
                  <th style={{ textAlign: 'center' }}>Falsif.</th>
                  <th style={{ textAlign: 'right' }}>Initial (Y1–3)</th>
                  <th style={{ textAlign: 'right' }}>Current Raw</th>
                  <th style={{ textAlign: 'right' }}>Horizon-Adj</th>
                  <th>Broke In / Shelf-Life</th>
                  <th>Verdict</th>
                </tr>
              </thead>
              <tbody>
                {yearCohortBooks.map((b) => {
                  const lc = b.lifecycle || {};
                  const dt = decayTag(lc.decayStatus);
                  return (
                    <tr key={b.id} style={{ cursor: 'pointer' }} onClick={() => onSelectBook(b)}>
                      <td className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
                        #{b.rankings?.yearRank} <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>/ {b.rankings?.yearCohortSize}</span>
                      </td>
                      <td>
                        <div className="display" style={{ fontSize: 15, fontWeight: 600 }}>
                          {b.bookTitle || b.title}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {b.author} · <span className="tag tag-neutral" style={{ padding: '1px 6px', fontSize: 10 }}>{b.pillarLabel}</span>
                        </div>
                      </td>
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>{b.falsifiabilityGrade}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{lc.initialScore}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{b.confidence_score}</td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, fontSize: 14.5, color: 'var(--accent)' }}>
                        {b.horizonAdjustedScore}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <span className={`tag ${dt.cls}`} style={{ marginRight: 6 }}>{dt.label}</span>
                        <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
                          {lc.brokeYear ? `Broke ${lc.brokeYear} (held ${lc.validDurationYears}y)` : `Held ${lc.validDurationYears}y`}
                        </span>
                      </td>
                      <td><span className={`tag ${verdictTagClass(b.verdict)}`}>{b.verdict}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* All-Years Cohort Comparison Table */
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Year (Age)</th>
                  <th style={{ textAlign: 'right' }}>Works</th>
                  <th>#1 Winner of Cohort</th>
                  <th>Lowest Ranked in Cohort</th>
                  <th style={{ textAlign: 'right' }}>Avg Initial → Current</th>
                  <th style={{ textAlign: 'right' }}>Avg Horizon</th>
                  <th style={{ textAlign: 'right' }}>Avg Shelf-Life</th>
                </tr>
              </thead>
              <tbody>
                {yearTable.map((row) => (
                  <tr key={row.year} style={{ cursor: 'pointer' }} onClick={() => setSelectedYear(row.year)}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {row.year}{' '}
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>
                        ({row.ageYears === 0 ? '<1y' : `${row.ageYears}y`})
                      </span>
                      {row.hasCiaReport && (
                        <span className="tag tag-info" style={{ marginLeft: 6, fontSize: 9.5, padding: '1px 5px' }}>
                          CIA/NIC
                        </span>
                      )}
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: 0, border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: 13 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (bookMap[row.topBookId]) onSelectBook(bookMap[row.topBookId]);
                        }}
                      >
                        <strong style={{ color: 'var(--valid)' }}>{row.topBookTitle}</strong>{' '}
                        <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          ({row.topBookHorizon} H / {row.topBookRaw} R)
                        </span>
                      </button>
                    </td>
                    <td>
                      {row.count > 1 ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: 0, border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: 12.5, color: 'var(--ink-secondary)' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (bookMap[row.worstBookId]) onSelectBook(bookMap[row.worstBookId]);
                          }}
                        >
                          {row.worstBookTitle}{' '}
                          <span className="mono" style={{ fontSize: 11, color: 'var(--challenged)' }}>
                            ({row.worstBookRaw})
                          </span>
                        </button>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 12 }}>
                      {row.avgInitialScore} → <strong>{row.avgRawScore}</strong>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{row.avgHorizonScore}</td>
                    <td className="mono" style={{ textAlign: 'right', color: 'var(--ink-secondary)' }}>
                      {row.avgShelfLifeYrs}y
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 2: PREDICTION SHELF-LIFE & DECAY EXPLORER */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Prediction Shelf-Life: Initial Score vs. When It Broke</h2>
            <p className="panel-sub">
              Separating flash-in-the-pan hits (like <em>Crash Proof</em>: 92 in 2008 → broke in 2010 after 3 yrs) from multi-decade winners (<em>Amusing Ourselves to Death</em>: held 41 yrs).
            </p>
          </div>
          <div className="toolbar-group">
            {[
              { id: 'notable', label: 'Iconic Cases (16)' },
              { id: 'BROKE', label: 'Broke Early / Never Valid' },
              { id: 'DEGRADED_LATE', label: 'Degraded Late' },
              { id: 'STILL_HOLDING', label: 'Still Holding' },
              { id: 'PROVISIONAL_NEW', label: 'Provisional (25–26)' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`pill-btn ${decayFilter === f.id ? 'active' : ''}`}
                onClick={() => setDecayFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 220 }}>Book / Report (Year · Age)</th>
                <th style={{ textAlign: 'right' }}>Initial → Current</th>
                <th style={{ textAlign: 'right' }}>Horizon</th>
                <th>When It Broke</th>
                <th style={{ minWidth: 150 }}>Valid Shelf-Life</th>
                <th style={{ minWidth: 250 }}>Lifecycle Summary</th>
              </tr>
            </thead>
            <tbody>
              {decayBooks.map((b) => {
                const lc = b.lifecycle || {};
                const delta = b.confidence_score - (lc.initialScore ?? b.confidence_score);
                const dt = decayTag(lc.decayStatus);
                return (
                  <tr key={b.id} style={{ cursor: 'pointer' }} onClick={() => onSelectBook(b)}>
                    <td>
                      <div className="display" style={{ fontSize: 14.5, fontWeight: 600 }}>
                        {b.bookTitle || b.title}
                      </div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {b.year} · Age {b.bookAgeYears < 1 ? '<1y' : `${b.bookAgeYears}y`} · {b.author}
                      </div>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {lc.initialScore} → <strong>{b.confidence_score}</strong>
                      <div style={{ fontSize: 11 }} className={delta >= 0 ? 'delta-up' : 'delta-down'}>
                        {delta >= 0 ? '+' : ''}{delta}pt
                      </div>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700, fontSize: 14 }}>
                      {b.horizonAdjustedScore}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className={`tag ${dt.cls}`} style={{ marginBottom: 4 }}>{dt.label}</span>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        {lc.brokeYear ? `Broke ${lc.brokeYear} (+${lc.yearsUntilBreak}y)` : 'No break yet'}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }} className="mono">
                        <strong>{lc.validDurationYears} yrs</strong>
                        <span style={{ color: 'var(--ink-muted)' }}>{lc.shelfLifePct}% of life</span>
                      </div>
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{
                            width: `${lc.shelfLifePct}%`,
                            background: lc.shelfLifePct >= 80 ? 'var(--valid)' : lc.shelfLifePct >= 40 ? 'var(--mixed)' : 'var(--challenged)',
                          }}
                        />
                      </div>
                    </td>
                    <td style={{ fontSize: 12.2, color: 'var(--ink-secondary)' }}>{lc.decayNote}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: 20-YEAR CIA / NIC GLOBAL TRENDS INTELLIGENCE REVIEW */}
      {cia && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="editorial-kicker" style={{ marginBottom: 4 }}>20+ Year Intelligence Community Retrospective</div>
              <h2 className="panel-title">CIA / ODNI National Intelligence Council — Global Trends Audit (2000–2025)</h2>
              <p className="panel-sub">{cia.span}</p>
            </div>
            <span className="tag tag-valid mono">
              +{cia.vsCommercialSameEra.edgePts}pt Edge vs. Same-Era Bestsellers
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
              gap: 10,
              marginBottom: 18,
            }}
          >
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">CIA / NIC Horizon Avg</div>
              <div className="kpi-value delta-up">{cia.avgHorizonScore}/100</div>
              <div className="kpi-sub mono">Raw Avg: {cia.avgRawScore} (n = {cia.reportCount})</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Same-Era Commercial Books</div>
              <div className="kpi-value">{cia.vsCommercialSameEra.commercialAvgHorizon}/100</div>
              <div className="kpi-sub mono">n = {cia.vsCommercialSameEra.commercialCount} books (≤2021)</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">Avg NIC Shelf-Life</div>
              <div className="kpi-value">{cia.avgShelfLifeYrs} yrs</div>
              <div className="kpi-sub">vs. {cia.vsCommercialSameEra.commercialAvgShelfLifeYrs}y commercial avg</div>
            </div>
            <div className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div className="kpi-label">NIC Avg Falsifiability</div>
              <div className="kpi-value">{cia.avgFalsifiability}/100</div>
              <div className="kpi-sub">Damped by 3–5 scenario hedging</div>
            </div>
          </div>

          {/* All 6 Quadrennial NIC Reports Table */}
          <div className="data-table-wrap" style={{ marginBottom: 18 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Year → Target</th>
                  <th>Official CIA / NIC Edition</th>
                  <th style={{ textAlign: 'center' }}>Falsif.</th>
                  <th style={{ textAlign: 'right' }}>Initial</th>
                  <th style={{ textAlign: 'right' }}>Raw</th>
                  <th style={{ textAlign: 'right' }}>Horizon</th>
                  <th>Blind Spot / Shelf-Life</th>
                  <th>Verdict</th>
                </tr>
              </thead>
              <tbody>
                {cia.reports.map((r) => (
                  <tr
                    key={r.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => bookMap[r.id] && onSelectBook(bookMap[r.id])}
                  >
                    <td className="mono" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {r.year} → {r.targetHorizon}
                    </td>
                    <td>
                      <div className="display" style={{ fontSize: 15, fontWeight: 600 }}>{r.bookTitle}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{r.dominantPole}</div>
                    </td>
                    <td className="mono" style={{ textAlign: 'center', fontWeight: 700 }}>{r.falsifiabilityGrade}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{r.initialScore}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{r.rawScore}</td>
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent)' }}>
                      {r.horizonAdjustedScore}
                    </td>
                    <td className="mono" style={{ fontSize: 11.5 }}>
                      {r.brokeYear ? `Miss in ${r.brokeYear} · Held ${r.validDurationYears}y` : `Still Holding (${r.validDurationYears}y)`}
                    </td>
                    <td><span className={`tag ${verdictTagClass(r.verdict)}`}>{r.verdict}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Recurring Strengths vs Blind Spots */}
          <div className="grid-2" style={{ gap: 14 }}>
            <div className="drawer-section">
              <div className="drawer-kicker" style={{ color: 'var(--valid)' }}>
                Where CIA / NIC Consistently Beat Commercial Bestsellers
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {cia.recurringStrengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="drawer-section">
              <div className="drawer-kicker" style={{ color: 'var(--challenged)' }}>
                Recurring Intelligence Community Blind Spots (2000–2025)
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {cia.recurringBlindSpots.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
