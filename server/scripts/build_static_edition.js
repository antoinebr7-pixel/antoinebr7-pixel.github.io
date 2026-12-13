/**
 * Builds static JSON bundles for GitHub Pages (client/public/thinkers.json and client/public/edition.json).
 *
 * Usage:
 *   node server/scripts/build_static_edition.js [--if-configured] [--max-age-hours 6]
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
import { getLiveNews, NEWS_CATEGORIES } from '../services/news_service.js';
import { hasLlmConfigured } from '../services/llm_client.js';
import { selectThinkersForNews, generateThinkerReading } from '../services/agent_service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'client', 'public');
const THINKERS_OUT = path.join(PUBLIC_DIR, 'thinkers.json');
const EDITION_OUT = path.join(PUBLIC_DIR, 'edition.json');

const args = process.argv.slice(2);
const IF_CONFIGURED = args.includes('--if-configured');
const maxAgeIdx = args.indexOf('--max-age-hours');
const MAX_AGE_HOURS =
  maxAgeIdx !== -1 && args[maxAgeIdx + 1] ? Number(args[maxAgeIdx + 1]) : null;
const STORY_LIMIT = Math.max(4, Number(process.env.EDITION_STORY_LIMIT || 12));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readExistingEdition() {
  try {
    const raw = await fs.readFile(EDITION_OUT, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.stories) && parsed.stories.length >= 4) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function pickBalancedStories(allStories = [], limit = 12) {
  const orderedCats = ['World', 'Tech', 'Society', 'Economy'];
  const perCat = Math.max(1, Math.ceil(limit / orderedCats.length));
  const buckets = orderedCats.map((cat) =>
    allStories.filter((s) => s.category === cat).slice(0, perCat)
  );

  const picked = [];
  const seenIds = new Set();
  for (let i = 0; i < perCat; i++) {
    for (const arr of buckets) {
      const s = arr[i];
      if (!s || seenIds.has(s.id)) continue;
      seenIds.add(s.id);
      picked.push(s);
      if (picked.length >= limit) return picked;
    }
  }

  for (const s of allStories) {
    if (picked.length >= limit) break;
    if (seenIds.has(s.id)) continue;
    seenIds.add(s.id);
    picked.push(s);
  }
  return picked;
}

function sanitizeStoryForEdition(story, selection) {
  const snippet =
    selection?.enrichedSnippet &&
    selection.enrichedSnippet.length > String(story.snippet || '').length
      ? selection.enrichedSnippet
      : story.snippet || '';

  return {
    id: story.id,
    title: story.title,
    source: story.source,
    url: story.url,
    publishedAt: story.publishedAt,
    snippet,
    category: story.category,
  };
}

async function run() {
  await fs.mkdir(PUBLIC_DIR, { recursive: true });

  // 1. Always write deterministic thinkers.json
  const thinkersPayload = {
    disciplines: DISCIPLINES,
    schools: SCHOOLS,
    countries: getCountryList(),
    thinkers: getPublicThinkerRoster(),
  };
  await fs.writeFile(THINKERS_OUT, JSON.stringify(thinkersPayload, null, 2) + '\n', 'utf8');
  console.log(`[build_static_edition] Wrote ${thinkersPayload.thinkers.length} thinkers to thinkers.json`);

  const existingEdition = await readExistingEdition();

  if (IF_CONFIGURED && !hasLlmConfigured()) {
    if (existingEdition) {
      console.log(
        `[build_static_edition] No LLM API key configured; keeping existing edition.json (${existingEdition.stories.length} stories).`
      );
      return;
    }
    throw new Error('No LLM API key configured and no existing edition.json found.');
  }

  if (
    MAX_AGE_HOURS &&
    Number.isFinite(MAX_AGE_HOURS) &&
    MAX_AGE_HOURS > 0 &&
    existingEdition?.generatedAt
  ) {
    const ageMs = Date.now() - Date.parse(existingEdition.generatedAt);
    if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < MAX_AGE_HOURS * 3600 * 1000) {
      console.log(
        `[build_static_edition] Existing edition.json is ${(ageMs / 3600000).toFixed(2)}h old (< ${MAX_AGE_HOURS}h); keeping it.`
      );
      return;
    }
  }

  if (!hasLlmConfigured()) {
    throw new Error('LLM API key is required to build a fresh static edition.');
  }

  console.log('[build_static_edition] Fetching live news across World, Economy, Society, Tech...');
  const liveNews = await getLiveNews({ category: 'All', forceRefresh: true });
  const candidates = pickBalancedStories(liveNews.stories || [], Math.min(liveNews.stories.length, STORY_LIMIT + 6));

  const editionStories = [];
  const selections = {};
  const readings = {};

  for (const story of candidates) {
    if (editionStories.length >= STORY_LIMIT) break;
    console.log(`[build_static_edition] [${editionStories.length + 1}/${STORY_LIMIT}] Selecting thinkers for: ${story.title}`);

    let selection = await selectThinkersForNews({ news: story, forceRefresh: false });
    await sleep(500);
    if (!selection || selection.provider === 'fallback') {
      console.log('[build_static_edition]   Retrying selection after 2s...');
      await sleep(2000);
      selection = await selectThinkersForNews({ news: story, forceRefresh: true });
      await sleep(500);
    }

    if (!selection || selection.provider === 'fallback') {
      console.warn(`[build_static_edition]   Skipping story (selection fallback): ${story.title}`);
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

    const storyReadings = {};
    let allOk = true;
    for (const pick of picks) {
      let reading = await generateThinkerReading({
        news: story,
        thinkerId: pick.thinkerId,
        role: pick.role,
        selectionReason: pick.selectionReason,
        forceRefresh: false,
      });
      await sleep(500);

      if (!reading || reading.provider === 'fallback') {
        console.log(`[build_static_edition]   Retrying reading for ${pick.thinkerId} after 2s...`);
        await sleep(2000);
        reading = await generateThinkerReading({
          news: story,
          thinkerId: pick.thinkerId,
          role: pick.role,
          selectionReason: pick.selectionReason,
          forceRefresh: true,
        });
        await sleep(500);
      }

      if (!reading || reading.provider === 'fallback') {
        console.warn(`[build_static_edition]   Reading fell back for ${pick.thinkerId}; skipping story.`);
        allOk = false;
        break;
      }

      storyReadings[`${story.id}:${pick.thinkerId}`] = reading;
    }

    if (!allOk || Object.keys(storyReadings).length < 3) {
      continue;
    }

    const cleanStory = sanitizeStoryForEdition(story, selection);
    editionStories.push(cleanStory);
    selections[cleanStory.id] = selection;
    Object.assign(readings, storyReadings);
  }

  if (editionStories.length < 4) {
    throw new Error(
      `Only ${editionStories.length} stories generated with live LLM output; aborting before overwriting edition.json.`
    );
  }

  const editionPayload = {
    generatedAt: new Date().toISOString(),
    categories: NEWS_CATEGORIES,
    stories: editionStories,
    selections,
    readings,
  };

  await fs.writeFile(EDITION_OUT, JSON.stringify(editionPayload, null, 2) + '\n', 'utf8');
  console.log(
    `[build_static_edition] Wrote ${editionStories.length} stories and ${Object.keys(readings).length} essays to edition.json`
  );
}

run().catch((err) => {
  console.error('[build_static_edition] FAILED:', err);
  process.exit(1);
});
