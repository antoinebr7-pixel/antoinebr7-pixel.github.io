import React, { useMemo, useState } from 'react';

export default function ThinkersView({
  disciplines = [],
  schools = [],
  countries = [],
  thinkers = [],
  selectedStory = null,
  onBackToNews,
  onChooseThinker,
}) {
  const [mode, setMode] = useState('all'); // 'all' | 'giants' | 'tradition' | 'country' | 'polymaths'
  const [selectedSchool, setSelectedSchool] = useState('all');
  const [selectedCountry, setSelectedCountry] = useState('all');

  const giants = useMemo(() => thinkers.filter((t) => t.isGiant), [thinkers]);
  const polymaths = useMemo(() => thinkers.filter((t) => t.isPolymath), [thinkers]);

  const modeTabs = [
    { id: 'all', label: `All (${thinkers.length})` },
    { id: 'giants', label: `The Giants (${giants.length})` },
    { id: 'tradition', label: 'By Tradition' },
    { id: 'country', label: 'By Country' },
    { id: 'polymaths', label: `Polymaths (${polymaths.length})` },
  ];

  const renderCard = (t, { showGiantNote = false, showPolymathNote = false } = {}) => (
    <button
      key={t.id}
      type="button"
      className="thinker-explorer-card"
      onClick={() => onChooseThinker(t.id)}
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

        {t.quote?.text && (
          <blockquote className="card-quote">
            “{t.quote.text}”
            <cite> — {t.quote.source}</cite>
          </blockquote>
        )}
      </div>
    </button>
  );

  return (
    <main className="thinkers-page" aria-label="All Thinkers Explorer">
      <div className="thinkers-inner">
        <div className="thinkers-page-header">
          <div>
            <h1 className="thinkers-page-title">
              {thinkers.length} Thinkers Across Philosophy, Epistemology, Politics &amp; Anthropology
            </h1>
            <p className="thinkers-page-subtitle">
              Browse the full council by primary discipline, the Top {giants.length} Giants,
              philosophical tradition, country of origin, or cross-disciplinary polymaths.
            </p>
          </div>
          <button
            id="btn-thinkers-back-news"
            type="button"
            className="text-btn"
            onClick={onBackToNews}
          >
            ← Back to News
          </button>
        </div>

        {selectedStory && (
          <div className="thinkers-context-bar">
            <span>
              Active story: <strong>{selectedStory.title}</strong> — click any thinker to read
              their analysis.
            </span>
          </div>
        )}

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
