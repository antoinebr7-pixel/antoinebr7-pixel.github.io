import test from 'node:test';
import assert from 'node:assert/strict';
import { createBudget } from '../services/editorial_budget.js';
import { rankCandidates, canStartStory, estimatedStoryMicroUsd, selectEditorialStories } from '../services/editorial_selection.js';
const news=[
  {id:'routine',title:'FT: Shares rise after earnings beat',source:'Financial Times',category:'Economy',snippet:'Routine price update.'},
  {id:'work',title:'New law gives workers rights over AI automation',source:'BBC News',category:'Society',snippet:'A new regulation will shift decisions about jobs and responsibility from employers to workers.'},
  {id:'science',title:'Major physics breakthrough opens new ways to understand the universe',source:'Quanta Magazine',category:'Tech',snippet:'Researchers documented a new model and its limitations.'},
  {id:'work2',title:'Workers gain a say over algorithms under new law',source:'New York Times',category:'Society',snippet:'Another report about the regulation.'},
  {id:'fear',title:'Terrifying AI apocalypse: should we panic?',source:'Other',category:'Tech',snippet:'A speculative viral column without a new development.'},
];
function review(id,score,theme,event=null,duplicateOf=null) {
  return {id,stakes:score,future:score,tension:score,novelty:score,support:score,theme,event,duplicateOf,reason:'Editorial test'};
}
test('consequential changes outrank routine and sensational headlines; duplicate events excluded',()=>{
  const results=rankCandidates(news,[],[
    review('routine',22,'economy'),review('work',96,'society','law'),
    review('science',85,'science'),review('work2',78,'society','law'),review('fear',25,'technology'),
  ]);
  assert.deepEqual(results.map(p=>p.story.id),['work','science']);
});
test('recent duplicates are excluded but partial pending essays can resume',()=>{
  const recent=[{id:'old',title:'Earlier report about the law',category:'Society'}];
  const rows=news.map(s=>review(s.id,72,s.id==='science'?'science':'technology'));
  rows.find(x=>x.id==='work').duplicateOf='old';
  const picked=rankCandidates(news,recent,rows,{routine:{approved:{a:{}}}});
  assert.equal(picked[0].story.id,'routine');
  assert.ok(!picked.some(p=>p.story.id==='work'));
});
test('no model output: deterministic ranking does not force a specific source',()=>{
  const results=rankCandidates(news,[],[{id:'invented',stakes:100},{id:'work',stakes:'invalid'}]);
  assert.equal(results[0].story.id,'work');
  assert.ok(!results.some(p=>p.story.id==='routine'));
});
test('one capped selection call; evidence-free low scoring stories are not commissioned',async()=>{
  let calls=0;
  const now=Date.parse('2026-12-18T15:00:00Z');
  const budget=createBudget({},now,2);
  const result=await selectEditorialStories(news,[],budget,10,async args=>{
    calls++;
    assert.deepEqual(args.models,['gemini-3.1-flash-lite']);
    assert.ok(JSON.parse(args.userPrompt).candidates.length<=30);
    return {data:{reviews:news.map(s=>review(s.id,s.id==='work'?90:20,'society'))}};
  });
  assert.equal(calls,1);
  assert.deepEqual(result.map(x=>x.story.id),['work']);
  budget.state.spent=1900000;
  await selectEditorialStories(news,[],budget,10,async()=>{calls++;throw Error('Do not dispatch');});
  assert.equal(calls,1);
});
test('whole-story admission checks remaining allowance before starting, with cheaper resumptions',()=>{
  const b=createBudget({},Date.parse('2026-12-18T15:00:00Z'),2);
  b.state.spent=1780000;
  assert.equal(canStartStory(b,news[0]),false);
  b.state.pending.routine={approved:{first:{},second:{}}};
  assert.equal(estimatedStoryMicroUsd(b.state.pending.routine),155000);
  assert.equal(canStartStory(b,news[0]),true);
  b.state.spent=1999999;
  assert.equal(canStartStory(b,news[0]),false);
});

test('one supported discovery gets an early opportunity without forcing a weak one',()=>{
  const rows=news.map(s=>review(s.id,90,'society'));
  Object.assign(rows[2],{stakes:10,future:20,overlooked:true});
  assert.equal(rankCandidates(news,[],rows,{},3)[2].story.id,'science');
  rows[2].support=15;
  assert.ok(!rankCandidates(news,[],rows).some(s=>s.story.id==='science'));
});
test('a story without major news keywords can reach the bounded review',async()=>{
  const items=Array.from({length:32},(_,i)=>({...news[1],id:String(i)}));
  items.push({id:'odd',title:'Why small birds take turns',snippet:'A careful observation of a recurring behaviour among nesting birds.'});
  const budget=createBudget({},Date.parse('2026-12-18T15:00:00Z'),2);
  let batch;
  await selectEditorialStories(items,[],budget,10,async args=>{
    batch=JSON.parse(args.userPrompt).candidates;
    return {data:{reviews:[]}};
  });
  assert.equal(batch.length,30);
  assert.ok(batch.some(s=>s.id==='odd'));
});
