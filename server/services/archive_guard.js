import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function checkHistory(root,edition) {
  const manifest = JSON.parse(await readFile(new URL('../config/history_v1.json',import.meta.url)));
  const stories = new Map(edition.stories.map(s=>[s.id,s]));
  if(stories.size!==edition.stories.length) throw Error('Duplicate archive ID');
  for (const [id,expected] of Object.entries(manifest)) {
    const story = stories.get(id);
    const bundle = JSON.parse(await readFile(new URL('data/stories/'+id+'.json',root)));
    if (!story || digest([story,bundle])!==expected ||
        story.thinkerIds.some(t=>!edition.thinkerStoryMap[t]?.includes(id))) {
      throw Error('Historical story or thinker index changed: '+id);
    }
  }
}
