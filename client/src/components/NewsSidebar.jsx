import React, { useState } from 'react';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function formatEditionDate(iso) {
  const d = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  return safeDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function NewsSidebar({
  stories,
  categories,
  activeCategory,
  onSelectCategory,
  selectedStoryId,
  onSelectStory,
  onSubmitCustom,
  loadingNews,
  submittingCustom,
  customError,
  newsUpdatedAt,
  refreshIntervalMinutes = 15,
  isStaticEdition = false,
}) {
  const [customInput, setCustomInput] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = customInput.trim();
    if (!val || submittingCustom) return;
    const ok = await onSubmitCustom(val);
    if (ok) {
      setCustomInput('');
    }
  };

  const editionLabel = formatEditionDate(newsUpdatedAt);

  return (
    <aside className="news-pane" aria-label="World News">
      <div className="news-controls">
        {!isStaticEdition && (
          <>
            <form className="custom-news-form" onSubmit={handleSubmit}>
              <input
                id="input-custom-news"
                type="text"
                className="custom-news-input"
                placeholder="Enter any headline, event, or URL..."
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                disabled={submittingCustom}
              />
              <button
                id="btn-submit-custom"
                type="submit"
                className="solid-btn"
                disabled={!customInput.trim() || submittingCustom}
              >
                {submittingCustom ? 'Reading…' : 'Go'}
              </button>
            </form>

            {customError && <p className="custom-error">{customError}</p>}
          </>
        )}

        <div className="category-tabs" role="tablist" aria-label="News categories">
          {categories.map((cat) => (
            <button
              key={cat}
              id={`cat-${cat.toLowerCase()}`}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat}
              className={`category-tab ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => onSelectCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div id="news-edition-bar" className="news-sync-status">
        Edition · {editionLabel}
      </div>

      <div className="news-list">
        {loadingNews && stories.length === 0 ? (
          <div style={{ padding: '20px' }}>
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} style={{ marginBottom: 20 }}>
                <div className="skeleton-line" style={{ width: '42%', height: 10 }} />
                <div className="skeleton-line" style={{ width: '92%' }} />
                <div className="skeleton-line" style={{ width: '74%' }} />
              </div>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="empty-state">No headlines in this category right now.</div>
        ) : (
          stories.map((story) => {
            const isActive = story.id === selectedStoryId;
            const rel = formatRelativeTime(story.publishedAt);
            return (
              <button
                key={story.id}
                type="button"
                className={`news-item ${isActive ? 'active' : ''}`}
                onClick={() => onSelectStory(story)}
              >
                <div className="news-item-meta">
                  <span className="news-item-cat">{story.category}</span>
                  <span>·</span>
                  <span>{story.source}</span>
                  {rel && (
                    <>
                      <span>·</span>
                      <span>{rel}</span>
                    </>
                  )}
                </div>
                <h2 className="news-item-title">{story.title}</h2>
                {story.snippet && <p className="news-item-snippet">{story.snippet}</p>}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
