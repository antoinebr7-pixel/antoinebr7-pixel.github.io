import { concepts } from './Editorial.jsx';
import React, { useMemo, useState } from 'react';

export default function ThinkersView({
  disciplines = [],
  schools = [],
  countries = [],
  thinkers = [],
  onBackToNews,
  onChooseThinker,
  isStaticEdition = false,
  editionReadings = null,
  editionThinkerMap = null,
  initialConcept = '',
}) {
  const [mode, setMode] = useState(initialConcept ? 'concept' : 'all');
  const [concept, setConcept] = useState(initialConcept || concepts[0][0]);
  const [, definition, members] = concepts.find(([name]) => name === concept);
  const [selectedSchool, setSelectedSchool] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [expandedIds, setExpandedIds] = useState({});

  const giants = useMemo(() => thinkers.filter((t) => t.isGiant), [thinkers]);
  const polymaths = useMemo(() => thinkers.filter((t) => t.isPolymath), [thinkers]);
  const thinkerEssayCounts = useMemo(() => {
    const counts = new Map();
    if (editionThinkerMap) {
      for (const [tid, storyIds] of Object.entries(editionThinkerMap)) {
        const count = Array.isArray(storyIds) ? storyIds.length : 0;
        if (tid && count > 0) counts.set(tid, count);
      }
      return counts;
    }
    if (editionReadings) {
      for (const [key, val] of Object.entries(editionReadings)) {
        const tid = val?.thinker?.id || val?.thinkerId || key.slice(key.lastIndexOf(':') + 1);
        if (tid) counts.set(tid, (counts.get(tid) || 0) + 1);
      }
    }
    return counts;
  }, [editionThinkerMap, editionReadings]);

  const modeTabs = [
    { id: 'all', label: `All (${thinkers.length})` },
    { id: 'concept', label: 'By Concept' },
    { id: 'giants', label: `The Giants (${giants.length})` },
    { id: 'tradition', label: 'By Tradition' },
    { id: 'country', label: 'By Country' },
    { id: 'polymaths', label: `Polymaths (${polymaths.length})` },
  ];

  const handleCardClick = (thinkerId, isFeaturedInEdition) => {
    if (isStaticEdition && !isFeaturedInEdition) {
      setExpandedIds((prev) => ({ ...prev, [thinkerId]: !prev[thinkerId] }));
      return;
    }
    onChooseThinker(thinkerId);
  };

  const renderCard = (t, { showGiantNote = false, showPolymathNote = false } = {}) => {
    const essayCount = isStaticEdition ? thinkerEssayCounts.get(t.id) || 0 : 0;
    const isFeaturedInEdition = isStaticEdition && essayCount > 0;
    const isExpanded = isStaticEdition && !isFeaturedInEdition && Boolean(expandedIds[t.id]);

    return (
      <button
        key={t.id}
        type="button"
        className="thinker-explorer-card"
        onClick={() => handleCardClick(t.id, isFeaturedInEdition)}
        aria-expanded={isStaticEdition && !isFeaturedInEdition ? isExpanded : undefined}
      >
        <img
          src={t.portrait}
          alt={t.name}
          width={64}
          height={78}
          loading="lazy"
          decoding="async"
          className="portrait-frame portrait-card"
        />
        <div className="thinker-explorer-body">
          <div className="directory-name-row">
            <span className="directory-name">{t.name}</span>
            {t.isPolymath && <span className="polymath-tag">Polymath</span>}
            {isFeaturedInEdition && (
              <span className="polymath-tag">
                {essayCount > 1 ? `${essayCount} essays` : 'In archive'}
              </span>
            )}
          </div>
          <p className="directory-dates">
            {t.lifespan} ·{' '}
            {t.originDetail && t.originDetail !== t.country
              ? `${t.originDetail} (${t.country})`
              : t.country}{' '}
            · {t.school}
          </p>
          <p className="directory-summary">{t.summary}</p>

          {showGiantNote && t.giantNote && (
            <p className="directory-polymath-note">
              <strong>Why a Giant:</strong> {t.giantNote}
            </p>
          )}

          {showPolymathNote && t.polymathNote && (
            <p className="directory-polymath-note">
              {t.polymathNote.philosophicalEpistemological} {t.polymathNote.politicalAnthropological}
            </p>
          )}

          {isExpanded && (
            <div className="directory-polymath-note">
              {Array.isArray(t.majorWorks) && t.majorWorks.length > 0 && (
                <p style={{ margin: '0 0 6px' }}>
                  <strong>Major Works:</strong> {t.majorWorks.join(' · ')}
                </p>
              )}
              {Array.isArray(t.textualMechanisms) &&
                t.textualMechanisms.slice(0, 2).map((tm, idx) => (
                  <p key={idx} style={{ margin: idx === 0 ? '0 0 4px' : '0' }}>
                    <strong>{tm.text}:</strong> {tm.mechanism}
                  </p>
                ))}
            </div>
          )}

        </div>
      </button>
    );
  };

  return (
    <main className="thinkers-page" aria-label="All Thinkers Explorer">
      <div className="thinkers-inner">
        <div className="thinkers-page-header">
          <div>
            <h1 className="thinkers-page-title">Thinkers</h1>
          </div>
          <button
            id="btn-thinkers-back-news"
            type="button"
            className="text-btn"
            onClick={onBackToNews}
          >
            ← Headlines
          </button>
        </div>

        <div className="thinkers-mode-tabs" role="tablist" aria-label="Explorer view modes">
          {modeTabs.map((tab) => (
            <button
              key={tab.id}
              id={`explorer-mode-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              className={`category-tab ${mode === tab.id ? 'active' : ''}`}
              onClick={() => setMode(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'tradition' && (
          <div className="subfilter-bar" aria-label="Filter by philosophical tradition">
            <button
              id="tradition-filter-all"
              type="button"
              className={`subfilter-btn ${selectedSchool === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedSchool('all')}
            >
              All Traditions ({schools.length})
            </button>
            {schools.map((s) => {
              const count = thinkers.filter((t) => t.schoolId === s.id).length;
              return (
                <button
                  key={s.id}
                  id={`tradition-filter-${s.id}`}
                  type="button"
                  className={`subfilter-btn ${selectedSchool === s.id ? 'active' : ''}`}
                  onClick={() => setSelectedSchool(s.id)}
                >
                  {s.label} ({count})
                </button>
              );
            })}
          </div>
        )}

        {mode === 'country' && (
          <div className="subfilter-bar" aria-label="Filter by country">
            <button
              id="country-filter-all"
              type="button"
              className={`subfilter-btn ${selectedCountry === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCountry('all')}
            >
              All Countries ({countries.length})
            </button>
            {countries.map((c) => (
              <button
                key={c.id}
                id={`country-filter-${c.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                type="button"
                className={`subfilter-btn ${selectedCountry === c.id ? 'active' : ''}`}
                onClick={() => setSelectedCountry(c.id)}
              >
                {c.label} ({c.count})
              </button>
            ))}
          </div>
        )}

        {mode === 'concept' && (
          <section className="discipline-block">
            <div className="subfilter-bar" aria-label="Concepts">
              {concepts.map(([name]) => (
                <button key={name} aria-pressed={concept === name}
                  className={`subfilter-btn ${concept === name ? 'active' : ''}`}
                  onClick={() => setConcept(name)}>{name}</button>
              ))}
            </div>
            <p className="concept-definition">{definition}</p>
            <div className="thinkers-grid">
              {thinkers.filter(t => members.includes(t.id)).map(t => renderCard(t))}
            </div>
          </section>
        )}
        <div className="thinkers-sections">
          {mode === 'all' &&
            disciplines.map((disc) => {
              const members = thinkers.filter((t) => t.disciplineId === disc.id);
              if (members.length === 0) return null;
              return (
                <section key={disc.id} className="discipline-block">
                  <h2 className="discipline-heading">
                    {disc.label} ({members.length})
                    <span className="discipline-sub">— {disc.subtitle}</span>
                  </h2>
                  <div className="thinkers-grid">
                    {members.map((t) => renderCard(t))}
                  </div>
                </section>
              );
            })}

          {mode === 'giants' && (
            <section className="discipline-block">
              <h2 className="discipline-heading">
                The Giants ({giants.length})
                <span className="discipline-sub">
                  — A curated ten-thinker starting canon spanning all four disciplines
                </span>
              </h2>
              <div className="thinkers-grid">
                {giants.map((t) => renderCard(t, { showGiantNote: true }))}
              </div>
            </section>
          )}

          {mode === 'polymaths' && (
            <section className="discipline-block">
              <h2 className="discipline-heading">
                Cross-Disciplinary Polymaths ({polymaths.length})
                <span className="discipline-sub">
                  — Thinkers spanning philosophy, epistemology, politics &amp; anthropology
                </span>
              </h2>
              <div className="thinkers-grid">
                {polymaths.map((t) => renderCard(t, { showPolymathNote: true }))}
              </div>
            </section>
          )}

          {mode === 'tradition' &&
            schools
              .filter((s) => selectedSchool === 'all' || s.id === selectedSchool)
              .map((s) => {
                const members = thinkers.filter((t) => t.schoolId === s.id);
                if (members.length === 0) return null;
                return (
                  <section key={s.id} className="discipline-block">
                    <h2 className="discipline-heading">
                      {s.label} ({members.length})
                      <span className="discipline-sub">— {s.subtitle}</span>
                    </h2>
                    <div className="thinkers-grid">
                      {members.map((t) => renderCard(t))}
                    </div>
                  </section>
                );
              })}

          {mode === 'country' &&
            countries
              .filter((c) => selectedCountry === 'all' || c.id === selectedCountry)
              .map((c) => {
                const members = thinkers.filter((t) => t.country === c.id);
                if (members.length === 0) return null;
                return (
                  <section key={c.id} className="discipline-block">
                    <h2 className="discipline-heading">
                      {c.label} ({members.length})
                    </h2>
                    <div className="thinkers-grid">
                      {members.map((t) => renderCard(t))}
                    </div>
                  </section>
                );
              })}
        </div>
      </div>
    </main>
  );
}
