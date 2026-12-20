import { checkHistory } from '../services/archive_guard.js';
// Apply reviewed copy after Pages restores the rolling archive. Never edit the archive itself.
import { readFile, writeFile, readdir } from 'node:fs/promises';

const root = new URL('../../client/dist/', import.meta.url);
const read = async url => JSON.parse(await readFile(url, 'utf8'));
const chinaAutomation = await read(new URL('../config/china_automation.json', import.meta.url));
const investmentNotes = await read(new URL('../config/investment_notes.json', import.meta.url));
const notes = await read(new URL('../config/edition_notes.json', import.meta.url));
const storyRevisions = await read(new URL('../config/story_revisions.json', import.meta.url));
const revisions = await read(new URL('../config/reading_revisions.json', import.meta.url));
const internal = new Set(['scores', 'criticalFailures', 'claims', 'objections', 'corrections', 'editVersion', 'archiveEdits', 'advice', 'quote', 'quotes', 'articleQuote', 'quoteIndex', 'enrichedSnippet',
  'articleExcerpt', 'factBrief', 'rawGroundingResponse', 'skippedStoryIds', 'editorialBudget']);
const publish = (url, data) => writeFile(url, JSON.stringify(data,
  (key, value) => internal.has(key) ? undefined : value, 2) + '\n');

function applyNotes(id, { selection, readings }, sourceMap) {
  if (!sourceMap?.[id] || !selection) return;
  const { thinkers, recommended, blindsided, essays, ...copy } = sourceMap[id];
  const ids = [...selection.recommended.map(pick => pick.thinkerId), selection.blindsided?.thinkerId];
  if (thinkers.some((expected, i) => ids[i] !== expected)) return;
  Object.assign(selection, copy);
  for (const [thinkerId, edit] of Object.entries(essays || {})) {
    const essay = readings?.[`${id}:${thinkerId}`];
    if (essay?.thinkerId === thinkerId) {
      Object.assign(essay, edit);
      if (edit.stickyNote) delete essay.closingQuestion;
    }
  }
  recommended?.forEach((edit, i) => Object.assign(selection.recommended[i], edit));
  if (blindsided) Object.assign(selection.blindsided, blindsided);
}

const roster = new URL('thinkers.json', root);
await publish(roster, await read(roster));
const index = new URL('edition.json', root);
const edition = await read(index);
const stories = new URL('data/stories/', root);
const byId = new Map(edition.stories.map(story => [story.id, story]));
for (const file of await readdir(stories)) {
  if (!file.endsWith('.json')) continue;
  const url = new URL(file, stories);
  const bundle = await read(url);
  const id = file.slice(0, -5);
  applyNotes(id, bundle, notes);
  applyNotes(id, bundle, investmentNotes);
  applyNotes(id, bundle, storyRevisions);
  applyNotes(id, bundle, chinaAutomation);
  for (const [key, reading] of Object.entries(bundle.readings || {})) {
    if (revisions[key]) Object.assign(reading, revisions[key]);
  }
  if (id === 'news_5a6703e94e37' && bundle.selection?.newsSummary?.startsWith('The provided article title')) {
    bundle.selection.newsSummary = 'A question inspired by the headline — If AI makes it easier to coordinate work, which tasks will companies bring in-house and which will they entrust to others?';
  }
  const reviewed = Object.values(bundle.readings || {}).filter(item => item.passageKey);
  if (bundle.selection && reviewed.length) {
    bundle.selection.reviewedPassages = Object.fromEntries(
      reviewed.map(item => [item.thinkerId, item.passageKey])
    );
  }
  const summary = bundle.selection?.newsSummary || '';
  if (bundle.story) bundle.story.snippet = summary;
  if (byId.has(id)) byId.get(id).snippet = summary;
  await publish(url, bundle);
}
await checkHistory(root, edition);
await publish(index, edition);
