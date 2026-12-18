import SchoolsView from './components/SchoolsView.jsx';
import { Methodology } from './components/Editorial.jsx';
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

function publicationTime(story) {
  const published = Date.parse(story.publishedAt);
  return Number.isFinite(published) ? published : Date.parse(story.addedAt);
}

function addedTime(story) {
  const added = Date.parse(story.addedAt);
  return Number.isFinite(added) ? added : Date.parse(story.publishedAt);
}

function sortStories(stories, mode = 'added') {
  return [...stories].sort((a, b) => {
    const primaryA = mode === 'published' ? publicationTime(a) : addedTime(a);
    const primaryB = mode === 'published' ? publicationTime(b) : addedTime(b);
    if (Number.isNaN(primaryA)) return Number.isNaN(primaryB) ? 0 : 1;
    if (Number.isNaN(primaryB)) return -1;
    if (primaryB !== primaryA) return primaryB - primaryA;
    const tieA = mode === 'published' ? addedTime(a) : publicationTime(a);
    const tieB = mode === 'published' ? addedTime(b) : publicationTime(b);
    if (Number.isFinite(tieA) && Number.isFinite(tieB) && tieB !== tieA) {
      return tieB - tieA;
    }
    return 0;
  });
}

export default function App() {
  const [activeView, setActiveView] = useState('news');
  const [readingStory, setReadingStory] = useState(false);
  const [initialConcept, setInitialConcept] = useState('');
  const [school, setSchool] = useState('');
  const showHeadlines = () => {
    setSchool('');
    setActiveView('news');
    setReadingStory(false);
    setActiveThinkerId(null);
  };
  const openDirectory = (concept = '') => {
    setSchool('');
    setInitialConcept(concept);
    setActiveView('thinkers');
  };
  const [disciplines, setDisciplines] = useState([]);
  const [schools, setSchools] = useState([]);
  const [countries, setCountries] = useState([]);
  const [thinkers, setThinkers] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortOrder, setSortOrder] = useState('added');
  const [stories, setStories] = useState([]);
  const [customStories, setCustomStories] = useState([]);
  const [newsUpdatedAt, setNewsUpdatedAt] = useState('');
  const [refreshIntervalMinutes, setRefreshIntervalMinutes] = useState(15);
  const [loadingNews, setLoadingNews] = useState(true);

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

  useEffect(() => {
    if (window.matchMedia('(max-width: 860px)').matches) window.scrollTo(0, 0);
  }, [activeView, readingStory, activeThinkerId, selectedStory?.id]);

  const staticEditionRef = useRef(null);
  const storyBundleCacheRef = useRef(new Map());
  const selectAbortRef = useRef(null);
  const readAbortRef = useRef(null);

  const loadStaticStoryBundle = useCallback(async (storyId, { signal, cacheBust = false } = {}) => {
    if (!storyId) return null;

    if (!cacheBust && storyBundleCacheRef.current.has(storyId)) {
      return storyBundleCacheRef.current.get(storyId);
    }

    const legacyEdition = staticEditionRef.current;
    if (legacyEdition?.selections?.[storyId]) {
      const legacyPrefix = `${storyId}:`;
      const legacyReadings = {};
      for (const [k, v] of Object.entries(legacyEdition.readings || {})) {
        if (k.startsWith(legacyPrefix)) {
          legacyReadings[k] = v;
        }
      }
      const bundle = {
        story: (legacyEdition.stories || []).find((s) => s.id === storyId) || null,
        selection: legacyEdition.selections[storyId],
        readings: legacyReadings,
      };
      storyBundleCacheRef.current.set(storyId, bundle);
      return bundle;
    }

    const safeFileId = String(storyId).replace(/[^a-zA-Z0-9_-]/g, '_');
    const url = `./data/stories/${encodeURIComponent(safeFileId)}.json${cacheBust ? `?t=${Date.now()}` : ''}`;
    const res = await fetch(url, { signal });
    const bundle = await parseJsonResponse(res);
    for (const pick of [...(bundle.selection?.recommended ?? []), bundle.selection?.blindsided]) {
      if (!pick) continue;
      const works = bundle.readings?.[`${storyId}:${pick.thinkerId}`]?.textsReferenced;
      if (Array.isArray(works) && typeof works[0] === 'string') pick.work = works[0];
    }

    storyBundleCacheRef.current.set(storyId, bundle);
    return bundle;
  }, []);

  const runSelectionAgent = useCallback(
    async (story, { forceRefresh = false } = {}) => {
      if (!story) return;

      if (IS_STATIC_EDITION) {
        selectAbortRef.current?.abort();
        const controller = new AbortController();
        selectAbortRef.current = controller;

        setSelectionError('');
        const hasCachedSync =
          !forceRefresh &&
          (storyBundleCacheRef.current.has(story.id) ||
            Boolean(staticEditionRef.current?.selections?.[story.id]));

        if (!hasCachedSync) {
          setLoadingSelection(true);
          setSelection(null);
        }

        try {
          const bundle = await loadStaticStoryBundle(story.id, {
            signal: controller.signal,
            cacheBust: forceRefresh,
          });
          if (controller.signal.aborted) return;

          const precomputed = bundle?.selection || null;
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
        } catch (err) {
          if (err.name === 'AbortError') return;
          setSelection(null);
          setSelectionError(err.message || 'Could not load pre-generated council selection.');
        } finally {
          if (!controller.signal.aborted) {
            setLoadingSelection(false);
          }
        }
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
    },
    [loadStaticStoryBundle]
  );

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
        if (!silent && !refresh) setLoadingNews(true);

        if (IS_STATIC_EDITION) {
          if (refresh) {
            storyBundleCacheRef.current.clear();
          }
          const cacheBust = refresh ? `?t=${Date.now()}` : '';
          const [thinkersRes, editionRes] = await Promise.all([
            thinkers.length > 0 ? Promise.resolve(null) : fetch('./thinkers.json?v=71'),
            fetch(`./edition.json${cacheBust}`, { cache: 'no-cache' }),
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
            const fetchedStories = sortStories(eData.stories || [], 'added');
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
        if (!silent) setLoadingNews(false);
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
    // Pages revalidates only the public index. Never replace an open reading.
    if (IS_STATIC_EDITION) {
      let last = Date.now();
      const check = () => {
        if (document.hidden || Date.now() - last < 60000) return;
        last = Date.now();
        loadThinkersAndNews({ silent: true });
      };
      const timer = setInterval(check, 15 * 60000);
      document.addEventListener('visibilitychange', check);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', check);
      };
    }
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
      setReadingStory(true);
      if (storyOverride && storyOverride.id !== selectedStory?.id) {
        setSelectedStory(storyOverride);
        const cachedSel =
          storyBundleCacheRef.current.get(storyOverride.id)?.selection ||
          staticEditionRef.current?.selections?.[storyOverride.id];
        if (cachedSel) {
          setSelection(cachedSel);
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
        try {
          const bundle = await loadStaticStoryBundle(targetStory.id, {
            signal: controller.signal,
            cacheBust: forceRefresh,
          });
          if (controller.signal.aborted) return;

          if (bundle?.selection) {
            if (storyOverride || !selection) {
              setSelection(bundle.selection);
            }
            const isBlind =
              bundle.selection?.blindsided?.thinkerId === thinkerId
                ? bundle.selection.blindsided
                : null;
            const isRec = (bundle.selection?.recommended || []).find(
              (r) => r.thinkerId === thinkerId
            );
            const resolvedRole = isBlind ? 'blindsided' : isRec ? 'recommended' : role;
            const resolvedReason =
              selectionReason || isBlind?.whyBlindsided || isRec?.whySelected || '';
            setActiveRole(resolvedRole);
            setActiveSelectionReason(resolvedReason);
          }

          const precomputed = bundle?.readings?.[`${targetStory.id}:${thinkerId}`] || null;
          if (precomputed) {
            setReading(precomputed);
          } else {
            setReadingError('This thinker reading is not included in the current static edition.');
          }
        } catch (err) {
          if (err.name === 'AbortError') return;
          setReadingError(err.message || 'Could not load pre-generated reading.');
        } finally {
          if (!controller.signal.aborted) {
            setLoadingReading(false);
          }
        }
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
    [selectedStory, selection, loadStaticStoryBundle]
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
      setReadingStory(true);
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
  const [curriculum, setCurriculum] = useState('');
  const members = thinkers.filter(t => !curriculum || t.curricula?.includes(curriculum));
  const memberIds = new Set(members.map(t => t.id));
  const study = IS_STATIC_EDITION && {
    value: curriculum,
    curricula: [...new Set(thinkers.flatMap(t => t.curricula || []))].sort(),
    onChange: value => {
      setCurriculum(value);
      setActiveCategory('All');
      setInitialConcept('');
      const ids = new Set(thinkers.filter(t => t.curricula?.includes(value)).map(t => t.id));
      if (value && !selectedStory?.thinkerIds?.some(id => ids.has(id))) {
        const first = sortStories(stories, sortOrder).find(s => s.thinkerIds?.some(id => ids.has(id)));
        if (first) {
          openStory(first);
          if (activeView === 'thinkers') setActiveView('thinkers');
        }
        else { setSelectedStory(null); setSelection(null); }
      }
    }
  };
  const filtered = combinedStories.filter(s => !curriculum || s.thinkerIds?.some(id => memberIds.has(id)));
  const visibleStories =
    activeCategory === 'All'
      ? filtered
      : filtered.filter((s) => s.category === activeCategory || s.category === 'Custom');

  const activeThinker = thinkers.find((t) => t.id === activeThinkerId) || reading?.thinker || null;

  return (
    <div className="app-shell" onErrorCapture={event => {
      const image = event.target;
      if (image.tagName !== 'IMG' || !image.src.includes('/portraits/')) return;
      const initials = (image.alt || '').split(/\s+/).map(word => word[0]).join('').slice(0, 2)
        .replace(/[^\p{L}]/gu, '');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 78"><rect width="64" height="78" fill="#eee"/><text x="32" y="46" text-anchor="middle" font-size="20" fill="#555">${initials}</text></svg>`;
      image.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    }}>
      <header className="topbar">
        <div className="topbar-brand">
          <button
            type="button"
            className="topbar-wordmark"
            aria-label="Royalhare — Headlines"
            onClick={showHeadlines}
          >
            <img className="topbar-wordmark-image" src="./royalhare-wordmark.webp?v=3" alt="Royalhare" width="560" height="141" />
          </button>
          <span className="topbar-subtitle">
            Today’s news, read by history’s sharpest minds.
          </span>
        </div>

        <nav className="topbar-actions" aria-label="Primary navigation">
          <button
            id="nav-news"
            type="button"
            className={`topbar-nav-btn ${activeView === 'news' ? 'active' : ''}`}
            onClick={showHeadlines}
          >
            Headlines
          </button>
          <button
            id="nav-thinkers"
            type="button"
            className={`topbar-nav-btn ${activeView === 'thinkers' ? 'active' : ''}`}
            onClick={() => openDirectory()}
          >
            Thinkers
          </button>
          {IS_STATIC_EDITION && <button type="button" id="nav-schools"
            className={`topbar-nav-btn ${activeView === 'schools' ? 'active' : ''}`}
            onClick={() => { setSchool(''); setActiveView('schools'); }}>Traditions</button>}
          <button type="button" className={`topbar-nav-btn ${activeView === 'method' ? 'active' : ''}`}
            onClick={() => setActiveView('method')}>About</button>
        </nav>
      </header>

      {activeView === 'schools' ? (
        <SchoolsView stories={stories} thinkers={thinkers} loading={loadingNews}
          school={school} onChange={setSchool}
          onRead={(story, thinkerId) => openThinkerReading({ storyOverride: story, thinkerId })} />
      ) : activeView === 'method' ? <Methodology onBack={showHeadlines} /> : activeView === 'thinkers' ? (
        <ThinkersView
          stories={sortStories(stories, 'published')}
          onRead={(story, thinkerId) => openThinkerReading({ storyOverride: story, thinkerId })}
          initialConcept={initialConcept}
          disciplines={disciplines}
          schools={schools}
          countries={curriculum ? countries.map(c => ({
            ...c, count: members.filter(t => t.country === c.id).length
          })).filter(c => c.count) : countries}
          thinkers={members}
          study={study}
          isStaticEdition={IS_STATIC_EDITION}
          editionReadings={staticEdition?.readings || null}
          editionThinkerMap={staticEdition?.thinkerStoryMap || null}
          onBackToNews={showHeadlines}
          onChooseThinker={(thinkerId) => {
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
        <main className={`workspace ${readingStory ? 'show-story' : 'show-headlines'}`}>
          <button className="mobile-back text-btn" onClick={showHeadlines}>← Headlines</button>
          <NewsSidebar study={study}
            stories={sortStories(visibleStories, sortOrder)}
            sortOrder={sortOrder}
            onSortChange={setSortOrder}
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            selectedStoryId={selectedStory?.id}
            onSelectStory={(story) => { setSchool(''); setReadingStory(true); openStory(story); }}
            onSubmitCustom={handleSubmitCustom}
            loadingNews={loadingNews}
            submittingCustom={submittingCustom}
            customError={customError}
            newsUpdatedAt={newsUpdatedAt}
            refreshIntervalMinutes={refreshIntervalMinutes}
            isStaticEdition={IS_STATIC_EDITION}
            totalArchiveCount={curriculum ? filtered.length : staticEdition?.totalStories || staticEdition?.stories?.length || stories.length}
          />

          {activeThinkerId ? (
            <ThinkerReadingPane
              key={activeThinkerId}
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
              school={school}
              onBack={() => {
                if (school) setActiveView('schools');
                readAbortRef.current?.abort();
                setActiveThinkerId(null);
                setReading(null);
              }}
              onSwitchThinker={(opts) => openThinkerReading(opts)}
              onOpenDirectory={() => openDirectory()}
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
              key={selectedStory?.id}
              onExplore={openDirectory}
              story={selectedStory}
              selection={selection}
              thinkerCount={thinkers.length}
              loadingSelection={loadingSelection}
              selectionError={selectionError}
              onSelectThinker={(opts) => openThinkerReading(opts)}
              onOpenDirectory={() => openDirectory()}
              onRetrySelection={() => runSelectionAgent(selectedStory, { forceRefresh: true })}
            />
          )}
        </main>
      )}
    </div>
  );
}
