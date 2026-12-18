import StudyMode from './StudyMode.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';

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

function formatEditionDateTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  return safeDate.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NewsSidebar({
  study,
  stories,
  sortOrder,
  onSortChange,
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
  totalArchiveCount = null,
}) {
  const [customInput, setCustomInput] = useState('');
  const [archiveQuery, setArchiveQuery] = useState('');
  const listRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(30);

  useEffect(() => {
    setVisibleCount(30);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [activeCategory, archiveQuery, sortOrder, study?.value]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = customInput.trim();
    if (!val || submittingCustom) return;
    const ok = await onSubmitCustom(val);
    if (ok) {
      setCustomInput('');
    }
  };

  const filteredStories = useMemo(() => {
    if (!isStaticEdition) return stories;
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter((s) => {
      const hay = `${s.title || ''} ${s.source || ''} ${s.snippet || ''} ${s.category || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [isStaticEdition, stories, archiveQuery]);

  const displayedStories = isStaticEdition ? filteredStories.slice(0, visibleCount) : filteredStories;
  const remainingCount = isStaticEdition ? Math.max(0, filteredStories.length - displayedStories.length) : 0;

  const editionLabel = isStaticEdition
    ? formatEditionDateTime(newsUpdatedAt)
    : formatEditionDate(newsUpdatedAt);

  const sortMenu = (
    <div id="news-edition-bar" className="news-sync-status">
        <select
          id="select-story-sort"
          aria-label="Rank headlines by"
          value={sortOrder}
          onChange={(event) => onSortChange(event.target.value)}
        >
          <option value="added">Latest</option>
          <option value="published">Published date</option>
        </select>
      </div>
  );

  return (
    <aside className="news-pane" aria-label="World News">
      <div className="news-controls">
        {isStaticEdition ? (
          <div className="custom-news-form">
            <input
              id="input-archive-search"
              type="search"
              className="custom-news-input"
              aria-label="Search by headline, outlet or topic" placeholder="Search the archive…"
              value={archiveQuery}
              onChange={(e) => setArchiveQuery(e.target.value)}
            />
            {archiveQuery && (
              <button
                id="btn-clear-archive-search"
                type="button"
                className="solid-btn"
                onClick={() => setArchiveQuery('')}
              >
                Clear
              </button>
            )}
            {sortMenu}
          </div>
        ) : (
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

        {study && <StudyMode {...study} />}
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

      {!isStaticEdition && sortMenu}
      <div className="news-list" ref={listRef}>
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
        ) : displayedStories.length === 0 ? (
          <div className="empty-state">
            {isStaticEdition && archiveQuery.trim()
              ? 'No archived stories match your search.'
              : 'No headlines in this category right now.'}
          </div>
        ) : (
          <>
            {displayedStories.map((story) => {
              const isActive = story.id === selectedStoryId;
              const rel =
                sortOrder === 'added'
                  ? formatRelativeTime(story.addedAt || story.publishedAt)
                  : formatRelativeTime(story.publishedAt || story.addedAt);
              return (
                <button
                  key={story.id}
                  type="button"
                  className={`news-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectStory(story)}
                >
                  <div className="news-item-meta">
                    <span>{story.source}</span>
                    {rel && (
                      <>
                        <span>·</span>
                        <span>{rel}</span>
                      </>
                    )}
                  </div>
                  <h2 className="news-item-title">{story.title}</h2>

                </button>
              );
            })}

            {remainingCount > 0 && (
              <div
                style={{
                  padding: '16px 20px',
                  textAlign: 'center',
                  borderTop: '1px solid var(--border-light)',
                }}
              >
                <button
                  id="btn-load-more-stories"
                  type="button"
                  className="text-btn"
                  onClick={() => setVisibleCount((prev) => prev + 30)}
                >
                  Show more stories ({remainingCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
      <footer className="archive-count">
        {isStaticEdition
          ? `${totalArchiveCount ?? stories.length} stories · Updated ${editionLabel}`
          : `Edition · ${editionLabel}`}
      </footer>
    </aside>
  );
}
