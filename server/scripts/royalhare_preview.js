import { generateStory } from '../services/editorial_pipeline_v2.js';
import { createBudget } from '../services/editorial_budget.js';
import { selectPassage } from '../../client/src/passages.js';

if (!process.env.GEMINI_API_KEY) throw Error('Missing Gemini configuration');
const story = {
  id:'news_73271f95b5f9', title:'German states to explore legal grounds for banning AfD',
  source:'Financial Times', url:'https://www.ft.com/content/dff0ff5b-b3d4-4e4a-8aaa-b961c20a4b65',
  publishedAt:'2026-12-18T12:05:03.000Z', category:'World',
  snippet:'German state governments are investigating the legal viability of banning the AfD party under the 1949 constitution.'
};
// Isolated, bounded single-story review. Never write the archive or publish.
// Use an isolated full-day sandbox with a hard 30-cent ceiling.
const budget=createBudget({},Date.now(),undefined,300000);
const result=await generateStory(story,[],budget);
console.log('Preview USD',budget.state.spent/1e6);
if (!result) {
  for (const r of Object.values(budget.state.pending[story.id]?.approved || {}))
    console.log('Approved partial',JSON.stringify({...r,opening:selectPassage(r.thinkerId,r)}));
  throw Error('Editorial checks did not approve all three readings');
}
for (const r of Object.values(result.readings)) {
  const p=selectPassage(r.thinkerId,r);
  if (!p?.text.trim()) throw Error('No sourced quotation');
  console.log('Review reading',JSON.stringify({...r,opening:p}));
}
console.log('Review selection',JSON.stringify(result.selection));
