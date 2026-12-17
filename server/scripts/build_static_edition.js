import { createBudget } from '../services/editorial_budget.js';
import { version, generateStory } from '../services/editorial_pipeline_v2.js';
/**
 * Builds and updates a persistent split-file archive for GitHub Pages:
 *   - client/public/thinkers.json
 *   - client/public/edition.json            (lightweight archive index, Schema v2)
 *   - client/public/data/stories/<id>.json  (per-story selection & 3 essays)
 *
 * Each refresh preserves every previously archived story/essay and appends at most
 * MAX_NEW_STORIES (default: 5) new deduplicated stories.
 *
 * Usage:
 *   node server/scripts/build_static_edition.js [--if-configured] [--max-age-hours 5]
 */

import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DISCIPLINES,
  SCHOOLS,
  getCountryList,
  getPublicThinkerRoster,
} from '../config/thinkers.js';
import { canonicalizeNewsUrl, getLiveNews, NEWS_CATEGORIES } from '../services/news_service.js';
import { hasLlmConfigured } from '../services/llm_client.js';
import { selectThinkersForNews, generateThinkerReading } from '../services/agent_service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'client', 'public');
const THINKERS_OUT = path.join(PUBLIC_DIR, 'thinkers.json');
const EDITION_OUT = path.join(PUBLIC_DIR, 'edition.json');
const STORIES_DIR = path.join(PUBLIC_DIR, 'data', 'stories');

const args = process.argv.slice(2);
const SKIP_REFRESH = args.includes('--skip-refresh');
const IF_CONFIGURED = args.includes('--if-configured');
const maxAgeIdx = args.indexOf('--max-age-hours');
const MAX_AGE_HOURS =
  maxAgeIdx !== -1 && args[maxAgeIdx + 1] ? Number(args[maxAgeIdx + 1]) : null;
const MAX_NEW_STORIES = Math.min(5, Math.max(
  1,
  Number(process.env.EDITION_MAX_NEW || process.env.EDITION_STORY_LIMIT || 5) || 5
));
const REFRESH_INTERVAL_HOURS = 12;

const DEDUPE_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from',
  'as', 'is', 'are', 'was', 'were', 'be', 'will', 'has', 'have', 'that', 'this', 'its', 'it',
  'over', 'after', 'into', 'amid', 'new', 'says', 'say', 'how', 'why', 'what', 'could', 'would',
]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function safeStoryFilename(id) {
  return `${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
}

function storyBundlePath(id) {
  return path.join(STORIES_DIR, safeStoryFilename(id));
}

function normalizeUrlForDedupe(rawUrl = '') {
  const cleaned = canonicalizeNewsUrl(rawUrl);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${host}${pathname}${parsed.search}`.toLowerCase();
  } catch {
    return cleaned.toLowerCase();
  }
}

function normalizeTitleKey(title = '') {
  return String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function titleTokensForDedupe(title = '') {
  return new Set(
    String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !DEDUPE_STOP_WORDS.has(t))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

function isAlreadyArchived(candidate, archivedStories, skippedSet = new Set()) {
  if (!candidate || !candidate.title) return true;
  if (candidate.id && skippedSet.has(candidate.id)) return true;
  const candUrlNorm = normalizeUrlForDedupe(candidate.url || '');
  if (candUrlNorm && skippedSet.has(candUrlNorm)) return true;
  const candTitleNorm = normalizeTitleKey(candidate.title);
  if (candTitleNorm && skippedSet.has(`title:${candTitleNorm}`)) return true;
  const candTokens = titleTokensForDedupe(candidate.title);

  for (const existing of archivedStories) {
    if (!existing) continue;
    if (candidate.id && existing.id === candidate.id) return true;
    const exUrlNorm = normalizeUrlForDedupe(existing.url || '');
    if (candUrlNorm && exUrlNorm && candUrlNorm === exUrlNorm) return true;
    const exTitleNorm = normalizeTitleKey(existing.title || '');
    if (candTitleNorm && exTitleNorm && candTitleNorm === exTitleNorm) return true;
    if (candTokens.size > 0 && jaccardSimilarity(candTokens, titleTokensForDedupe(existing.title)) >= 0.62) {
      return true;
    }
  }
  return false;
}

function extractThinkerIds(selection, readings = {}) {
  const ids = [];
  const seen = new Set();
  const push = (id) => {
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };
  for (const rec of selection?.recommended || []) {
    push(rec?.thinkerId);
  }
  if (selection?.blindsided?.thinkerId) {
    push(selection.blindsided.thinkerId);
  }
  for (const [key, val] of Object.entries(readings || {})) {
    push(val?.thinker?.id || val?.thinkerId || key.slice(key.lastIndexOf(':') + 1));
  }
  return ids;
}

function sanitizeStoryForEdition(story, selection, { addedAt, thinkerIds } = {}) {
  const snippet =
    selection?.enrichedSnippet &&
    selection.enrichedSnippet.length > String(story.snippet || '').length
      ? selection.enrichedSnippet
      : story.snippet || '';

  return {
    id: story.id,
    title: story.title,
    source: story.source,
    url: canonicalizeNewsUrl(story.url || '') || '',
    publishedAt: story.publishedAt || '',
    addedAt: addedAt || story.addedAt || new Date().toISOString(),
    snippet,
    category: story.category,
    thinkerIds: Array.isArray(thinkerIds) ? thinkerIds : story.thinkerIds || [],
  };
}

function buildArchiveIndexPayload(
  stories,
  { generatedAt, lastRefreshAdded = 0, skippedStoryIds = [] }
) {
  const thinkerStoryMap = {};
  for (const story of stories) {
    for (const tid of story.thinkerIds || []) {
      if (!thinkerStoryMap[tid]) thinkerStoryMap[tid] = [];
      if (!thinkerStoryMap[tid].includes(story.id)) {
        thinkerStoryMap[tid].push(story.id);
      }
    }
  }

  return {
    schemaVersion: 2,
    generatedAt,
    refreshIntervalHours: REFRESH_INTERVAL_HOURS,
    maxNewPerRefresh: MAX_NEW_STORIES,
    lastRefreshAdded,
    totalStories: stories.length,
    categories: NEWS_CATEGORIES,
    featuredThinkerIds: Object.keys(thinkerStoryMap),
    thinkerStoryMap,
    stories,
    ...(skippedStoryIds.length > 0 ? { skippedStoryIds } : {}),
  };
}

async function readJsonSafe(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function loadAndMigrateArchive() {
  await fs.mkdir(STORIES_DIR, { recursive: true });
  const existing = await readJsonSafe(EDITION_OUT);
  const archivedStories = [];
  const seenIds = new Set();
  const skippedStoryIds = Array.isArray(existing?.skippedStoryIds)
    ? existing.skippedStoryIds.filter((x) => typeof x === 'string' && x)
    : [];
  let migrated = false;

  if (existing && Array.isArray(existing.stories)) {
    const hasInlineLegacy =
      existing.schemaVersion !== 2 &&
      (Boolean(existing.selections) || Boolean(existing.readings));

    if (hasInlineLegacy) {
      migrated = true;
      for (const s of existing.stories) {
        if (!s?.id || seenIds.has(s.id)) continue;
        const selection = existing.selections?.[s.id] || null;
        const storyReadings = {};
        const prefix = `${s.id}:`;
        for (const [k, v] of Object.entries(existing.readings || {})) {
          if (k.startsWith(prefix)) {
            storyReadings[k] = v;
          }
        }
        if (!selection || Object.keys(storyReadings).length === 0) continue;

        const thinkerIds = extractThinkerIds(selection, storyReadings);
        const cleanStory = sanitizeStoryForEdition(s, selection, {
          addedAt: s.addedAt || existing.generatedAt || new Date().toISOString(),
          thinkerIds,
        });
        const bundle = {
          story: cleanStory,
          selection,
          readings: storyReadings,
        };
        await fs.writeFile(storyBundlePath(cleanStory.id), JSON.stringify(bundle, null, 2) + '\n', 'utf8');
        archivedStories.push(cleanStory);
        seenIds.add(cleanStory.id);
      }
    } else {
      for (const s of existing.stories) {
        if (!s?.id || seenIds.has(s.id)) continue;
        const bundle = await readJsonSafe(storyBundlePath(s.id));
        if (!bundle || !bundle.selection || !bundle.readings) throw Error('Incomplete archive '+s.id);
        if (existing.schemaVersion === 2) {
          for (const id of s.thinkerIds || []) {
            if (!bundle.readings[s.id+':'+id]) throw Error('Missing reading '+s.id+':'+id);
          }
          archivedStories.push(s);
          seenIds.add(s.id);
          continue;
        }

        const thinkerIds =
          Array.isArray(s.thinkerIds) && s.thinkerIds.length > 0
            ? s.thinkerIds
            : extractThinkerIds(bundle.selection, bundle.readings);
        const cleanStory = sanitizeStoryForEdition(s, bundle.selection, {
          addedAt: s.addedAt || bundle.story?.addedAt || existing.generatedAt || new Date().toISOString(),
          thinkerIds,
        });
        archivedStories.push(cleanStory);
        seenIds.add(cleanStory.id);
      }
    }
  }

  // Pick up any orphaned story bundles present in client/public/data/stories/
  try {
    const files = await fs.readdir(STORIES_DIR);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const bundle = await readJsonSafe(path.join(STORIES_DIR, file));
      const s = bundle?.story;
      if (!s?.id || seenIds.has(s.id) || !bundle.selection || !bundle.readings) continue;

      const thinkerIds = extractThinkerIds(bundle.selection, bundle.readings);
      const cleanStory = sanitizeStoryForEdition(s, bundle.selection, {
        addedAt: s.addedAt || existing?.generatedAt || new Date().toISOString(),
        thinkerIds,
      });
      archivedStories.push(cleanStory);
      seenIds.add(cleanStory.id);
      migrated = true;
    }
  } catch {
    // ignore missing dir
  }

  const generatedAt = existing?.generatedAt || null;

  if (migrated && archivedStories.length > 0) {
    const v2Index = buildArchiveIndexPayload(archivedStories, {
      generatedAt: generatedAt || new Date().toISOString(),
      lastRefreshAdded: existing?.lastRefreshAdded ?? archivedStories.length,
      skippedStoryIds,
    });
    await fs.writeFile(EDITION_OUT, JSON.stringify(v2Index, null, 2) + '\n', 'utf8');
    console.log(
      `[build_static_edition] Migrated archive to Schema v2 (${archivedStories.length} stories in split bundles).`
    );
  }

  return { existing, archivedStories, generatedAt, skippedStoryIds };
}

function pickNewCandidates(unseenStories = [], maxCandidates = 18) {
  const orderedCats = ['World', 'Tech', 'Society', 'Economy'];
  const perSourceCap = 2;
  const picked = [];
  const seenIds = new Set();
  const sourceCounts = new Map();

  const canTakeWithinSourceCap = (s) => {
    const src = String(s?.source || '').toLowerCase();
    return (sourceCounts.get(src) || 0) < perSourceCap;
  };

  const addCandidate = (s) => {
    if (!s || seenIds.has(s.id)) return false;
    seenIds.add(s.id);
    const src = String(s.source || '').toLowerCase();
    sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
    picked.push(s);
    return true;
  };

  // Ensure Quanta Magazine & Financial Times representation near the top when unseen items exist
  const quantaFirst = unseenStories.find((s) => /\bquanta magazine\b/i.test(s.source || ''));
  if (quantaFirst && picked.length < maxCandidates) {
    addCandidate(quantaFirst);
  }
  const ftFirst = unseenStories.find(
    (s) => /\bfinancial times\b/i.test(s.source || '') && !seenIds.has(s.id)
  );
  if (ftFirst && picked.length < maxCandidates) {
    addCandidate(ftFirst);
  }

  // Round-robin balanced pass across categories honoring perSourceCap
  const buckets = orderedCats.map((cat) => unseenStories.filter((s) => s.category === cat));
  const maxBucketLen = Math.max(0, ...buckets.map((b) => b.length));
  for (let i = 0; i < maxBucketLen && picked.length < maxCandidates; i++) {
    for (const arr of buckets) {
      const s = arr[i];
      if (!s || seenIds.has(s.id) || !canTakeWithinSourceCap(s)) continue;
      addCandidate(s);
      if (picked.length >= maxCandidates) break;
    }
  }

  // Pass 2: fill any remaining slots within perSourceCap regardless of category order
  for (const s of unseenStories) {
    if (picked.length >= maxCandidates) break;
    if (!seenIds.has(s.id) && canTakeWithinSourceCap(s)) {
      addCandidate(s);
    }
  }

  // Pass 3: overflow buffer if fewer unique sources exist
  for (const s of unseenStories) {
    if (picked.length >= maxCandidates) break;
    if (!seenIds.has(s.id)) {
      addCandidate(s);
    }
  }

  return picked;
}

async function run() {
  await fs.mkdir(PUBLIC_DIR, { recursive: true });
  await fs.mkdir(STORIES_DIR, { recursive: true });

  // 1. Always write deterministic thinkers.json
  const thinkersPayload = {
    disciplines: DISCIPLINES,
    schools: SCHOOLS,
    countries: getCountryList(),
    thinkers: getPublicThinkerRoster(),
  };
  await fs.writeFile(THINKERS_OUT, JSON.stringify(thinkersPayload, null, 2) + '\n', 'utf8');
  console.log(`[build_static_edition] Wrote ${thinkersPayload.thinkers.length} thinkers to thinkers.json`);

  // 2. Restore & auto-migrate existing archive before checking skips
  const { existing, archivedStories, generatedAt: prevGeneratedAt, skippedStoryIds } = await loadAndMigrateArchive();

  if (SKIP_REFRESH) {
    console.log(
      `[build_static_edition] --skip-refresh set; keeping existing archive (${archivedStories.length} stories).`
    );
    return;
  }

  if (IF_CONFIGURED && !hasLlmConfigured()) {
    if (archivedStories.length >= 1) {
      console.log(
        `[build_static_edition] No LLM API key configured; keeping existing archive (${archivedStories.length} stories).`
      );
      return;
    }
    throw new Error('No LLM API key configured and no existing edition archive found.');
  }

  if (
    MAX_AGE_HOURS &&
    Number.isFinite(MAX_AGE_HOURS) &&
    MAX_AGE_HOURS > 0 &&
    prevGeneratedAt &&
    archivedStories.length >= 4
  ) {
    const ageMs = Date.now() - Date.parse(prevGeneratedAt);
    if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < MAX_AGE_HOURS * 3600 * 1000) {
      console.log(
        `[build_static_edition] Existing archive (${archivedStories.length} stories) is ${(ageMs / 3600000).toFixed(2)}h old (< ${MAX_AGE_HOURS}h); keeping it.`
      );
      return;
    }
  }

  if (!hasLlmConfigured()) {
    throw new Error('LLM API key is required to refresh the static edition archive.');
  }

  if (process.env.GITHUB_ACTIONS && !existing)
    throw Error('Missing archive and budget history. Refusing unmetered refresh.');
  const budget=createBudget(existing?.editorialBudget);
  if (budget.stopped) {
    console.log('Atlas allowance unavailable for this window',budget.state.day);
    return;
  }
  if (process.env.GITHUB_ACTIONS && (version!=='v2' || !process.env.GEMINI_API_KEY))
    throw Error('Scheduled editions require metered Gemini v2');
  console.log('[build_static_edition] Fetching live news across World, Economy, Society, Tech (incl. Quanta Magazine & Financial Times)...');
  const liveNews = await getLiveNews({ category: 'All', forceRefresh: true });
  const liveStories = (liveNews.stories || []).map((s) => ({
    ...s,
    url: canonicalizeNewsUrl(s.url || '') || '',
  }));

  const skippedSet = new Set(skippedStoryIds);
  const markSkipped = (item) => {
    if (item?.id) skippedSet.add(item.id);
    const u = normalizeUrlForDedupe(item?.url || '');
    if (u) skippedSet.add(u);
    const tKey = normalizeTitleKey(item?.title || '');
    if (tKey) skippedSet.add(`title:${tKey}`);
  };

  const keys=item=>[item.id,normalizeUrlForDedupe(item.url || ''),normalizeTitleKey(item.title || '')].filter(Boolean);
  const unseen = liveStories.filter(
    (candidate) => !budget.blocked(keys(candidate)) && !isAlreadyArchived(candidate, archivedStories, skippedSet)
  );
  console.log(
    `[build_static_edition] Archive currently holds ${archivedStories.length} stories (${skippedSet.size} skipped keys tracked); ${unseen.length}/${liveStories.length} live stories are new.`
  );

  const candidateBuffer = process.env.ATLAS_TEST==='true' ? ["news_2b1212342fe2","news_9354cfed4cbb","news_4aeeb1e36c83","news_dee42bd0a43f"].map(id=>unseen.find(x=>x.id===id && budget.state.pending[id])).filter(Boolean) : pickNewCandidates(unseen, MAX_NEW_STORIES);
  const newlyAdded = [];
  const batchTimestamp = new Date().toISOString();

  for (const story of candidateBuffer) {
    if (budget.stopped || newlyAdded.length >= MAX_NEW_STORIES) break;
    if (budget.blocked(keys(story))) continue;
    console.log(
      `[build_static_edition] [new ${newlyAdded.length + 1}/${MAX_NEW_STORIES}] Selecting thinkers for (${story.source}): ${story.title}`
    );

    const recentStories = [...newlyAdded].reverse().concat(archivedStories.slice(0, 30));
    let selection, storyReadings;
    if (version === 'v2') {
      const result = await generateStory(story, recentStories,budget,()=>budget.reject(keys(story)));
      if (!result) continue;
      ({selection, readings:storyReadings} = result);
    } else {
      selection = await selectThinkersForNews({ news: story, recentStories });
      await sleep(1200);
      if (!selection || selection.provider === 'fallback') {
        console.log('[build_static_edition]   Retrying selection after 4s...');
        await sleep(4000);
        selection = await selectThinkersForNews({ news: story, recentStories, forceRefresh: true });
        await sleep(1200);
      }

      if (!selection || selection.provider === 'fallback') {
        console.warn(`[build_static_edition]   Skipping story (selection fallback): ${story.title}`);
        markSkipped(story);
        continue;
      }

      const picks = [
        ...(selection.recommended || []).map((r) => ({
          thinkerId: r.thinkerId,
          role: 'recommended',
          selectionReason: r.whySelected || '',
        })),
        ...(selection.blindsided?.thinkerId
          ? [
              {
                thinkerId: selection.blindsided.thinkerId,
                role: 'blindsided',
                selectionReason: selection.blindsided.whyBlindsided || '',
              },
            ]
          : []),
      ];

      storyReadings = {};
      let allOk = true;
      for (const pick of picks) {
        let reading = await generateThinkerReading({
          news: story,
          thinkerId: pick.thinkerId,
          role: pick.role,
          selectionReason: pick.selectionReason,
          forceRefresh: false,
        });
        await sleep(1200);

        if ((!reading || reading.provider === 'fallback') && !reading?.withheld) {
          console.log(`[build_static_edition]   Retrying reading for ${pick.thinkerId} after 4s...`);
          await sleep(4000);
          reading = await generateThinkerReading({
            news: story,
            thinkerId: pick.thinkerId,
            role: pick.role,
            selectionReason: pick.selectionReason,
            forceRefresh: true,
          });
          await sleep(1200);
        }

        if (!reading || reading.provider === 'fallback') {
          console.warn(
            reading?.withheld
              ? `[build_static_edition]   Reading withheld by editorial review for ${pick.thinkerId}; skipping story.`
              : `[build_static_edition]   Reading fell back for ${pick.thinkerId}; skipping story.`
          );
          allOk = false;
          break;
        }

        storyReadings[`${story.id}:${pick.thinkerId}`] = reading;
      }

      if (!allOk || Object.keys(storyReadings).length < 3) {
        markSkipped(story);
        continue;
      }

    }
    const thinkerIds = extractThinkerIds(selection, storyReadings);
    const cleanStory = sanitizeStoryForEdition(story, selection, {
      addedAt: batchTimestamp,
      thinkerIds,
    });
    const bundle = {
      story: cleanStory,
      selection,
      readings: storyReadings,
    };

    await fs.writeFile(storyBundlePath(cleanStory.id), JSON.stringify(bundle, null, 2) + '\n', {flag:'wx'});
    newlyAdded.push(cleanStory);
  }

  if (archivedStories.length === 0 && newlyAdded.length < 4) {
    throw new Error(
      `Cold start only generated ${newlyAdded.length} stories with live LLM output; aborting.`
    );
  }

  console.log('Atlas daily estimated USD including reserves',budget.state.spent/1e6);
  if (!newlyAdded.length && archivedStories.length && version === 'v2') {
    if (candidateBuffer.length) {
      console.warn('::warning title=Atlas refresh withheld::No stories accepted from ' +
        candidateBuffer.length + ' candidates. See Editorial diagnostic entries. Previous edition preserved.');
    } else {
      console.log('[build_static_edition] No eligible new stories. Previous edition preserved.');
    }
    if (candidateBuffer.length) {
      await fs.writeFile(EDITION_OUT, JSON.stringify({...existing,editorialBudget:budget.state},null,2)+'\n');
    }
    return;
  }
  const combinedStories = [...newlyAdded, ...archivedStories];
  const effectiveGeneratedAt =
    newlyAdded.length > 0 || !prevGeneratedAt ? batchTimestamp : prevGeneratedAt;
  const indexPayload = buildArchiveIndexPayload(combinedStories, {
    generatedAt: effectiveGeneratedAt,
    lastRefreshAdded: newlyAdded.length,
    skippedStoryIds: [...skippedSet].slice(-600),
  });

  indexPayload.editorialBudget=budget.state;
  await fs.writeFile(EDITION_OUT, JSON.stringify(indexPayload, null, 2) + '\n', 'utf8');
  console.log(
    `[build_static_edition] Archive updated: +${newlyAdded.length} new stories (${combinedStories.length} total preserved) written to edition.json + data/stories/`
  );
}

run().catch((err) => {
  console.error('[build_static_edition] FAILED:', err);
  process.exit(1);
});
