// Apply reviewed copy after Pages restores the rolling archive. Never edit the archive itself.
import { readFile, writeFile, readdir } from 'node:fs/promises';

const root = new URL('../../client/dist/', import.meta.url);
const read = async url => JSON.parse(await readFile(url, 'utf8'));
const notes = await read(new URL('../config/edition_notes.json', import.meta.url));
const internal = new Set(['quote', 'quotes', 'articleQuote', 'quoteIndex', 'enrichedSnippet',
  'articleExcerpt', 'factBrief', 'rawGroundingResponse']);
const publish = (url, data) => writeFile(url, JSON.stringify(data,
  (key, value) => internal.has(key) ? undefined : value, 2) + '\n');

function applyNotes(id, selection) {
  if (!notes[id] || !selection) return;
  const { thinkers, recommended, blindsided, ...copy } = notes[id];
  const ids = [...selection.recommended.map(pick => pick.thinkerId), selection.blindsided?.thinkerId];
  if (thinkers.some((expected, i) => ids[i] !== expected)) return;
  Object.assign(selection, copy);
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
  applyNotes(id, bundle.selection);
  const summary = bundle.selection?.newsSummary || '';
  if (bundle.story) bundle.story.snippet = summary;
  if (byId.has(id)) byId.get(id).snippet = summary;
  await publish(url, bundle);
}
await publish(index, edition);
