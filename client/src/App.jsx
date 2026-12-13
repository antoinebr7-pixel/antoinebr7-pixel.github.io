import React, { useCallback, useEffect, useRef, useState } from 'react';
import NewsSidebar from './components/NewsSidebar.jsx';
import ThinkerSelectionPane from './components/ThinkerSelectionPane.jsx';
import ThinkerReadingPane from './components/ThinkerReadingPane.jsx';
import ThinkersView from './components/ThinkersView.jsx';

const DEFAULT_CATEGORIES = ['All', 'World', 'Economy', 'Society', 'Tech'];
const IS_STATIC_EDITION = import.meta.env.VITE_STATIC_EDITION === '1';

async function parseJsonResponse(res) {
  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) {
    const snippet = text ? text.trim().slice(0, 180) : '';
    throw new Error(json?.error || snippet || `HTTP ${res.status}`);
  }
  if (!json) {
    throw new Error('Invalid JSON response from server.');
  }
  return json;
}

async function streamAgentReading({ body, signal, onStep }) {
  const res = await fetch('/api/agent/read/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult = null;
  let streamError = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx;
    while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
      const rawBlock = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);

      let eventName = 'message';
      const dataLines = [];
      for (const line of rawBlock.split('\n')) {
        if (!line || line.startsWith(':')) continue;
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;
      let parsed;
      try {
        parsed = JSON.parse(dataLines.join('\n'));
      } catch {
        continue;
      }

      if (eventName === 'step') {
        onStep?.(parsed);
      } else if (eventName === 'done') {
        finalResult = parsed;
      } else if (eventName === 'error') {
        streamError = parsed?.error || 'Stream error';
      }
    }
  }

  if (streamError) throw new Error(streamError);
  if (!finalResult) throw new Error('Reading stream ended unexpectedly.');
  return finalResult;
}

export default function App() {
  const [activeView, setActiveView] = useState('news'); // 'news' | 'thinkers'
  const [disciplines, setDisciplines] = useState([]);
  const [schools, setSchools] = useState([]);
  const [countries, setCountries] = useState([]);
  const [thinkers, setThinkers] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState('All');
  const [stories, setStories] = useState([]);
  const [customStories, setCustomStories] = useState([]);
  const [newsUpdatedAt, setNewsUpdatedAt] = useState('');
  const [refreshIntervalMinutes, setRefreshIntervalMinutes] = useState(15);
  const [loadingNews, setLoadingNews] = useState(true);
  const [refreshingNews, setRefreshingNews] = useState(false);

  const [selectedStory, setSelectedStory] = useState(null);
  const [selection, setSelection] = useState(null);
  const [loadingSelection, setLoadingSelection] = useState(false);
  const [selectionError, setSelectionError] = useState('');

  const [activeThinkerId, setActiveThinkerId] = useState(null);
  const [activeRole, setActiveRole] = useState('recommended');
  const [activeSelectionReason, setActiveSelectionReason] = useState('');
  const [reading, setReading] = useState(null);
  const [loadingReading, setLoadingReading] = useState(false);
  const [readingSteps, setReadingSteps] = useState([]);
  const [readingError, setReadingError] = useState('');

  const [submittingCustom, setSubmittingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
  const [staticEdition, setStaticEdition] = useState(null);

  const staticEditionRef = useRef(null);
  const selectAbortRef = useRef(null);
  const readAbortRef = useRef(null);

  const runSelectionAgent = useCallback(async (story, { forceRefresh = false } = {}) => {
    if (!story) return;

    if (IS_STATIC_EDITION) {
      selectAbortRef.current?.abort();
      setSelectionError('');
      const precomputed = staticEditionRef.current?.selections?.[story.id] || null;
      if (precomputed) {
        setSelection(precomputed);
        if (precomputed.enrichedSnippet) {
          setSelectedStory((prev) =>
            prev &&
            prev.id === story.id &&
            (!prev.snippet || precomputed.enrichedSnippet.length > prev.snippet.length)
              ? { ...prev, snippet: precomputed.enrichedSnippet }
              : prev
          );
        }
      } else {
        setSelection(null);
        setSelectionError('This story does not have a pre-generated council selection yet.');
      }
      setLoadingSelection(false);
      return;
    }

    selectAbortRef.current?.abort();
    const controller = new AbortController();
    selectAbortRef.current = controller;

    setLoadingSelection(true);
    setSelectionError('');
    setSelection(null);

    try {
      const res = await fetch('/api/agent/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ news: story, forceRefresh }),
        signal: controller.signal,
      });
      const json = await parseJsonResponse(res);
      if (controller.signal.aborted) return;
      setSelection(json);
      if (json?.enrichedSnippet) {
        setSelectedStory((prev) =>
          prev && prev.id === story.id && (!prev.snippet || json.enrichedSnippet.length > prev.snippet.length)
            ? { ...prev, snippet: json.enrichedSnippet }
            : prev
        );
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setSelectionError(err.message || 'Could not run thinker selection agent.');
    } finally {
      if (!controller.signal.aborted) {
        setLoadingSelection(false);
      }
    }
  }, []);

  const openStory = useCallback(
    (story) => {
      readAbortRef.current?.abort();
      setActiveView('news');
      setSelectedStory(story);
      setActiveThinkerId(null);
      setReading(null);
      setReadingSteps([]);
      setReadingError('');
      runSelectionAgent(story);
    },
    [runSelectionAgent]
  );

  const loadThinkersAndNews = useCallback(
    async ({ refresh = false, silent = false, autoSelectFirst = false } = {}) => {
      try {
        if (!silent) {
          if (refresh) setRefreshingNews(true);
          else setLoadingNews(true);
        }

        if (IS_STATIC_EDITION) {
          const cacheBust = refresh ? `?t=${Date.now()}` : '';
          const [thinkersRes, editionRes] = await Promise.all([
            thinkers.length > 0 ? Promise.resolve(null) : fetch('./thinkers.json'),
            fetch(`./edition.json${cacheBust}`),
          ]);

          if (thinkersRes && thinkersRes.ok) {
            const tData = await thinkersRes.json();
            setDisciplines(tData.disciplines || []);
            setSchools(tData.schools || []);
            setCountries(tData.countries || []);
            setThinkers(tData.thinkers || []);
          }

          if (editionRes.ok) {
            const eData = await editionRes.json();
            staticEditionRef.current = eData;
            setStaticEdition(eData);
            const fetchedStories = eData.stories || [];
            setCategories(eData.categories || DEFAULT_CATEGORIES);
            setStories(fetchedStories);
            if (eData.generatedAt) setNewsUpdatedAt(eData.generatedAt);

            if (autoSelectFirst && fetchedStories.length > 0) {
              openStory(fetchedStories[0]);
            }
          } else {
            setSelectionError('Could not load static edition data.');
          }
          return;
        }

        const [thinkersRes, newsRes] = await Promise.all([
          thinkers.length > 0 ? Promise.resolve(null) : fetch('/api/thinkers'),
          fetch(`/api/news${refresh ? '?refresh=1' : ''}`),
        ]);

        if (thinkersRes && thinkersRes.ok) {
          const tData = await thinkersRes.json();
          setDisciplines(tData.disciplines || []);
          setSchools(tData.schools || []);
          setCountries(tData.countries || []);
          setThinkers(tData.thinkers || []);
        }

        if (newsRes.ok) {
          const nData = await newsRes.json();
          const fetchedStories = nData.stories || [];
          setCategories(nData.categories || DEFAULT_CATEGORIES);
          setStories(fetchedStories);
          if (nData.updatedAt) setNewsUpdatedAt(nData.updatedAt);
          if (nData.refreshIntervalMinutes) {
            setRefreshIntervalMinutes(nData.refreshIntervalMinutes);
          }

          if (autoSelectFirst && fetchedStories.length > 0) {
            openStory(fetchedStories[0]);
          }
        }
      } finally {
        if (!silent) {
          setLoadingNews(false);
          setRefreshingNews(false);
        }
      }
    },
    [thinkers.length, openStory]
  );

  useEffect(() => {
    loadThinkersAndNews({ autoSelectFirst: true });
    return () => {
      selectAbortRef.current?.abort();
      readAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Silent periodic background news refresh + tab-focus refresh when stale
  useEffect(() => {
    if (IS_STATIC_EDITION) return undefined;
    const intervalMs = Math.max(5, refreshIntervalMinutes) * 60 * 1000;
    const timer = setInterval(() => {
      loadThinkersAndNews({ refresh: true, silent: true });
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !newsUpdatedAt) return;
      const lastMs = Date.parse(newsUpdatedAt);
      if (!Number.isNaN(lastMs) && Date.now() - lastMs >= intervalMs) {
        loadThinkersAndNews({ refresh: true, silent: true });
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshIntervalMinutes, newsUpdatedAt, loadThinkersAndNews]);

  const openThinkerReading = useCallback(
    async ({
      thinkerId,
      role = 'recommended',
      selectionReason = '',
      forceRefresh = false,
      storyOverride = null,
    }) => {
      const targetStory = storyOverride || selectedStory;
      if (!targetStory || !thinkerId) return;

      readAbortRef.current?.abort();
      const controller = new AbortController();
      readAbortRef.current = controller;

      setActiveView('news');
      if (storyOverride && storyOverride.id !== selectedStory?.id) {
        setSelectedStory(storyOverride);
        const preSel = staticEditionRef.current?.selections?.[storyOverride.id];
        if (preSel) {
          setSelection(preSel);
        }
        setActiveCategory((prev) =>
          prev !== 'All' && storyOverride.category !== prev ? 'All' : prev
        );
      }
      setActiveThinkerId(thinkerId);
      setActiveRole(role);
      setActiveSelectionReason(selectionReason);
      setReading(null);
      setReadingSteps([]);
      setReadingError('');
      setLoadingReading(true);

      if (IS_STATIC_EDITION) {
        const edition = staticEditionRef.current;
        const precomputed = edition?.readings?.[`${targetStory.id}:${thinkerId}`] || null;
        if (precomputed) {
          setReading(precomputed);
        } else {
          setReadingError('This thinker reading is not included in the current static edition.');
        }
        setLoadingReading(false);
        return;
      }

      const body = {
        news: targetStory,
        thinkerId,
        role,
        selectionReason,
        forceRefresh,
      };

      try {
        const result = await streamAgentReading({
          body,
          signal: controller.signal,
          onStep: (stepInfo) => {
            if (!controller.signal.aborted) {
              setReadingSteps((prev) => [...prev, stepInfo]);
            }
          },
        });
        if (!controller.signal.aborted) {
          setReading(result);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        try {
          const res = await fetch('/api/agent/read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
          const json = await parseJsonResponse(res);
          if (!controller.signal.aborted) {
            setReading(json);
          }
        } catch (fallbackErr) {
          if (fallbackErr.name === 'AbortError') return;
          setReadingError(fallbackErr.message || 'Could not generate reading.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingReading(false);
        }
      }
    },
    [selectedStory]
  );

  const handleSubmitCustom = async (input) => {
    setSubmittingCustom(true);
    setCustomError('');
    try {
      const res = await fetch('/api/news/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });
      const json = await parseJsonResponse(res);
      const story = json.story;
      setCustomStories((prev) => [story, ...prev.filter((s) => s.id !== story.id)]);
      setActiveCategory('All');
      openStory(story);
      return true;
    } catch (err) {
      setCustomError(err.message || 'Could not process that headline or URL.');
      return false;
    } finally {
      setSubmittingCustom(false);
    }
  };

  const handleAskQuestion = async ({ thinkerId, question, priorReading }) => {
    const res = await fetch('/api/agent/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        news: selectedStory,
        thinkerId,
        question,
        priorReading,
      }),
    });
    const json = await parseJsonResponse(res);
    return json;
  };

  const combinedStories = [
    ...customStories,
    ...stories.filter((s) => !customStories.some((c) => c.id === s.id)),
  ];
  const visibleStories =
    activeCategory === 'All'
      ? combinedStories
      : combinedStories.filter((s) => s.category === activeCategory || s.category === 'Custom');

  const activeThinker = thinkers.find((t) => t.id === activeThinkerId) || reading?.thinker || null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <button
            type="button"
            className="topbar-wordmark"
            onClick={() => {
              setActiveView('news');
              if (activeThinkerId) setActiveThinkerId(null);
            }}
          >
            Atlas
          </button>
          <span className="topbar-subtitle">
            Reading the world through {thinkers.length || 34} philosophers, theorists &amp; anthropologists
          </span>
        </div>

        <nav className="topbar-actions" aria-label="Primary navigation">
          <button
            id="nav-news"
            type="button"
            className={`topbar-nav-btn ${activeView === 'news' ? 'active' : ''}`}
            onClick={() => setActiveView('news')}
          >
            News
          </button>
          <button
            id="nav-thinkers"
            type="button"
            className={`topbar-nav-btn ${activeView === 'thinkers' ? 'active' : ''}`}
            onClick={() => setActiveView('thinkers')}
          >
            Thinkers ({thinkers.length || 34})
          </button>
          <button
            id="btn-refresh-news"
            type="button"
            className="text-btn"
            disabled={refreshingNews || loadingNews}
            onClick={() => loadThinkersAndNews({ refresh: true })}
          >
            {refreshingNews ? 'Refreshing…' : 'Refresh'}
          </button>
        </nav>
      </header>

      {activeView === 'thinkers' ? (
        <ThinkersView
          disciplines={disciplines}
          schools={schools}
          countries={countries}
          thinkers={thinkers}
          selectedStory={selectedStory}
          isStaticEdition={IS_STATIC_EDITION}
          editionReadings={staticEdition?.readings || null}
          onBackToNews={() => setActiveView('news')}
          onChooseThinker={(thinkerId) => {
            if (IS_STATIC_EDITION) {
              const edition = staticEditionRef.current;
              const currentHasReading =
                selectedStory && edition?.readings?.[`${selectedStory.id}:${thinkerId}`];
              const targetStory = currentHasReading
                ? selectedStory
                : (edition?.stories || []).find((s) => edition?.readings?.[`${s.id}:${thinkerId}`]);
              if (targetStory) {
                const targetSel = edition?.selections?.[targetStory.id] || selection;
                const isRec = targetSel?.recommended?.find((r) => r.thinkerId === thinkerId);
                const isBlind =
                  targetSel?.blindsided?.thinkerId === thinkerId ? targetSel.blindsided : null;
                openThinkerReading({
                  thinkerId,
                  role: isBlind ? 'blindsided' : isRec ? 'recommended' : 'directory',
                  selectionReason: isBlind?.whyBlindsided || isRec?.whySelected || '',
                  storyOverride: targetStory,
                });
                return;
              }
            }
            const isRec = selection?.recommended?.find((r) => r.thinkerId === thinkerId);
            const isBlind =
              selection?.blindsided?.thinkerId === thinkerId ? selection.blindsided : null;
            openThinkerReading({
              thinkerId,
              role: isBlind ? 'blindsided' : isRec ? 'recommended' : 'directory',
              selectionReason: isBlind?.whyBlindsided || isRec?.whySelected || '',
            });
          }}
        />
      ) : (
        <main className="workspace">
          <NewsSidebar
            stories={visibleStories}
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            selectedStoryId={selectedStory?.id}
            onSelectStory={openStory}
            onSubmitCustom={handleSubmitCustom}
            loadingNews={loadingNews}
            submittingCustom={submittingCustom}
            customError={customError}
            newsUpdatedAt={newsUpdatedAt}
            refreshIntervalMinutes={refreshIntervalMinutes}
            isStaticEdition={IS_STATIC_EDITION}
          />

          {activeThinkerId ? (
            <ThinkerReadingPane
              story={selectedStory}
              selection={selection}
              activeThinker={activeThinker}
              activeRole={activeRole}
              thinkerCount={thinkers.length}
              reading={reading}
              loadingReading={loadingReading}
              readingSteps={readingSteps}
              readingError={readingError}
              isStaticEdition={IS_STATIC_EDITION}
              onBack={() => {
                readAbortRef.current?.abort();
                setActiveThinkerId(null);
                setReading(null);
              }}
              onSwitchThinker={(opts) => openThinkerReading(opts)}
              onOpenDirectory={() => setActiveView('thinkers')}
              onRetryReading={() =>
                openThinkerReading({
                  thinkerId: activeThinkerId,
                  role: activeRole,
                  selectionReason: activeSelectionReason,
                  forceRefresh: true,
                })
              }
              onAskQuestion={handleAskQuestion}
            />
          ) : (
            <ThinkerSelectionPane
              story={selectedStory}
              selection={selection}
              thinkerCount={thinkers.length}
              loadingSelection={loadingSelection}
              selectionError={selectionError}
              onSelectThinker={(opts) => openThinkerReading(opts)}
              onOpenDirectory={() => setActiveView('thinkers')}
              onRetrySelection={() => runSelectionAgent(selectedStory, { forceRefresh: true })}
            />
          )}
        </main>
      )}
    </div>
  );
}
