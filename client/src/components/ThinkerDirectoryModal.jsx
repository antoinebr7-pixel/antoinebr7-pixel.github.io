import React, { useEffect, useState } from 'react';

export default function ThinkerDirectoryModal({
  open,
  disciplines,
  thinkers,
  onClose,
  onChooseThinker,
}) {
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => {
    if (!open) return;
    setActiveFilter('all');
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const polymaths = thinkers.filter((t) => t.isPolymath);
  const filterTabs = [
    { id: 'all', label: `All (${thinkers.length})` },
    { id: 'polymath', label: `Polymaths (${polymaths.length})` },
    ...disciplines.map((d) => ({
      id: d.id,
      label: d.label,
    })),
  ];

  const renderCard = (t, showPolymathNote = false) => (
    <button
      key={t.id}
      type="button"
      className="directory-card"
      onClick={() => {
        onChooseThinker(t.id);
        onClose();
      }}
    >
      <img
        src={t.portrait}
        alt={t.name}
        className="portrait-frame portrait-directory"
      />
      <div>
        <div className="directory-name-row">
          <span className="directory-name">{t.name}</span>
          {t.isPolymath && <span className="polymath-tag">Polymath</span>}
        </div>
        <p className="directory-dates">
          {t.lifespan} · {t.discipline}
        </p>
        <p className="directory-summary">{t.summary}</p>
        {showPolymathNote && t.polymathNote && (
          <p className="directory-polymath-note">
            {t.polymathNote.philosophicalEpistemological} {t.polymathNote.politicalAnthropological}
          </p>
        )}
      </div>
    </button>
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="directory-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="directory-modal-title" className="modal-title">
              All {thinkers.length} Thinkers
            </h2>
            <p className="modal-subtitle">
              Choose any thinker to read the active news story through their textual framework.
            </p>
          </div>
          <button id="btn-close-directory" type="button" className="text-btn" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-filter-bar" role="tablist" aria-label="Filter thinkers by discipline">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              id={`dir-filter-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeFilter === tab.id}
              className={`category-tab ${activeFilter === tab.id ? 'active' : ''}`}
              onClick={() => setActiveFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {activeFilter === 'polymath' ? (
            <div className="discipline-block">
              <h3 className="discipline-heading">
                Cross-Disciplinary Polymaths
                <span className="discipline-sub">
                  — Thinkers spanning philosophy, epistemology, politics &amp; anthropology
                </span>
              </h3>
              <div className="directory-grid">
                {polymaths.map((t) => renderCard(t, true))}
              </div>
            </div>
          ) : (
            disciplines
              .filter((disc) => activeFilter === 'all' || disc.id === activeFilter)
              .map((disc) => {
                const members = thinkers.filter((t) => t.disciplineId === disc.id);
                if (members.length === 0) return null;

                return (
                  <div key={disc.id} className="discipline-block">
                    <h3 className="discipline-heading">
                      {disc.label}
                      <span className="discipline-sub">— {disc.subtitle}</span>
                    </h3>
                    <div className="directory-grid">
                      {members.map((t) => renderCard(t, false))}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </div>
    </div>
  );
}
