import React, { useEffect } from 'react';

export default function ThinkerDirectoryModal({
  open,
  disciplines,
  thinkers,
  onClose,
  onChooseThinker,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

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
              Choose any thinker to read the active news story through their framework.
            </p>
          </div>
          <button id="btn-close-directory" type="button" className="text-btn" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-body">
          {disciplines.map((disc) => {
            const members =
              disc.id === 'polymath'
                ? thinkers.filter((t) => t.isPolymath)
                : thinkers.filter((t) => t.disciplineId === disc.id);

            if (members.length === 0) return null;

            return (
              <div key={disc.id} className="discipline-block">
                <h3 className="discipline-heading">
                  {disc.label}
                  <span className="discipline-sub">— {disc.subtitle}</span>
                </h3>

                <div className="directory-grid">
                  {members.map((t) => (
                    <button
                      key={`${disc.id}-${t.id}`}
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
                        <p className="directory-name">
                          {t.name}
                          {t.isPolymath && disc.id !== 'polymath' ? ' · Polymath' : ''}
                        </p>
                        <p className="directory-dates">{t.lifespan}</p>
                        <p className="directory-summary">{t.summary}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
