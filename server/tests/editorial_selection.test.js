import test from 'node:test';
import assert from 'node:assert/strict';
import { createBudget } from '../services/editorial_budget.js';
import { allowedStory, rankCandidates, canStartStory, estimatedStoryMicroUsd, selectEditorialStories } from '../services/editorial_selection.js';
const news=[
  {id:'routine',title:'FT: Shares rise after earnings beat',source:'Financial Times',category:'Economy',snippet:'Routine price update.'},
  {id:'work',title:'New law gives workers rights over AI automation',source:'BBC News',category:'Society',snippet:'A new regulation will shift decisions about jobs and responsibility from employers to workers.'},
  {id:'science',title:'Major physics breakthrough opens new ways to understand the universe',source:'Quanta Magazine',category:'Tech',snippet:'Researchers documented a new model and its limitations.'},
  {id:'work2',title:'Workers gain a say over algorithms under new law',source:'New York Times',category:'Society',snippet:'Another report about the regulation.'},
  {id:'fear',title:'Terrifying AI apocalypse: should we panic?',source:'Other',category:'Tech',snippet:'A speculative viral column without a new development.'},
];
function review(id,score,theme,event=null,duplicateOf=null) {
  return {id,stakes:score,mechanism:score,teaching:score,paradox:score,diversity:score,novelty:score,support:score,theme,event,duplicateOf,reason:'Editorial test'};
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
  Object.assign(rows[2],{stakes:10,paradox:65,overlooked:true,theme:'science'});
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

test('an explainer about an already published proposal cannot bypass deduplication as a resumed story',()=>{
  const prior={id:'old-lords',title:'The UK’s House of Lords Survived Centuries. Is This How It Ends?',snippet:'Prime minister announces plans to replace the upper chamber',editorialEvent:'UK proposal to replace House of Lords'};
  const resumed={id:'explain',title:'What Is the House of Lords and What Does It Do?',snippet:'The British government plans to abolish the second chamber.'};
  const pending={explain:{approved:{a:{}}}};
  const rows=[review('explain',90,'power',null,'old-lords')];
  assert.equal(rankCandidates([resumed],[prior],rows,pending).length,0);
  assert.equal(rankCandidates([resumed],[prior],[],pending).length,0);
  assert.equal(rankCandidates([resumed],[prior],[review('explain',90,'power','UK proposal to replace House of Lords')],pending).length,0);
  const newEvent={id:'later',title:'Commons vote approves new Senate law'};
  assert.equal(rankCandidates([newEvent],[prior],[review('later',90,'power','Commons passes Senate law')]).length,1);
});
test('a single affordable resumed story must undergo a new commissioning review',async()=>{
  const budget=createBudget({},Date.parse('2026-12-18T15:00:00Z'),2);
  budget.state.pending.routine={approved:{a:{},b:{}}};
  budget.state.spent=1800000;
  let calls=0;
  const ranked=await selectEditorialStories([news[0]],[{id:'old',title:'Previous report'}],budget,5,async args=>{
    calls++;
    assert.equal(JSON.parse(args.userPrompt).candidates[0].resume,true);
    return {data:{reviews:[review('routine',90,'economy',null,'old')]}};
  });
  assert.equal(calls,1);
  assert.equal(ranked.length,0);
});
test('topic spacing applies across sources, categories and refreshes',()=>{
  const old=title=>({title,addedAt:new Date().toISOString()});
  assert.equal(allowedStory(old('Huang testifies'),[old('AI at work'),old('Poetry'),old('Grok trading')]),false);
  assert.equal(allowedStory(old('What is the House of Lords?'),[old('Reforming the House of Lords')]),false);
  assert.equal(allowedStory(old('Dance'),[old('Nvidia'),old('AI')]),true);
  const culture={editorial:{theme:'culture'}};
  assert.equal(allowedStory(culture,[culture,culture]),false);
});

import { editionQueue, mixedPick, chooseDesk } from '../services/editorial_selection.js';
test('only publication unlocks deferred AI stories after a failed first attempt',async()=>{
  const archive=Array.from({length:9},(_,i)=>({title:'Old '+i,editorial:{ai:i>=7}}));
  const added=[],seen=[];
  const items=[{id:'bbc',title:'Family homes'},{id:'tax',title:'AI tax warning'},{id:'art',title:'New gallery'}];
  const ask=async()=>({data:{reviews:[review('bbc',96,'society'),review('tax',95,'economy'),review('art',80,'culture')]}});
  for await(const story of editionQueue(items,archive,added,createBudget({},Date.parse('2026-12-20T12:00Z')),5,ask)){
    seen.push(story.id);
    if(story.id!=='bbc')added.push(story);
  }
  assert.deepEqual(seen,['bbc','art','tax']);
});
test('three disjoint rounds backfill failed attempts and stop at five publications',async()=>{
  const items=Array.from({length:94},(_,i)=>({id:String(i),title:'Report'+i}));
  const submitted=[],added=[];
  const ask=async({userPrompt})=>{
    const batch=JSON.parse(userPrompt).candidates;
    submitted.push(batch.map(x=>x.id));
    return {data:{reviews:batch.map((s,i)=>review(s.id,submitted.length===3?90:40,i%2?'power':'culture'))}};
  };
  for await(const story of editionQueue(items,[],added,createBudget({},Date.parse('2026-12-20T12:00Z')),5,ask))added.push(story);
  assert.equal(added.length,5);
  assert.deepEqual(submitted.map(b=>b.length),[30,30,30]);
  assert.equal(new Set(submitted.flat()).size,90);
});
test('partial reviews retry only omitted or malformed IDs once in groups of three',async()=>{
  const items=Array.from({length:9},(_,i)=>({id:String(i),title:'Report'+i}));
  const calls=[],seen=[];
  const ask=async({userPrompt})=>{
    const ids=JSON.parse(userPrompt).candidates.map(s=>s.id);
    calls.push(ids);
    const rows=calls.length===1
      ? [...ids.slice(0,3).map(id=>review(id,20,'science')),review(ids[3],101,'science')]
      : [review(calls[0][0],98,'science'),review(ids[0],90,'culture')];
    return {data:{reviews:rows}};
  };
  for await(const story of editionQueue(items,[],[],createBudget({},Date.parse('2026-12-20T12:00Z')),5,ask))seen.push(story.id);
  assert.deepEqual(calls.slice(1),[calls[0].slice(3,6),calls[0].slice(6)]);
  assert.deepEqual(seen.sort(),[calls[1][0],calls[2][0]].sort());
});
test('investigate promising work after stronger reports with all evidence and spacing gates intact',async()=>{
  const rows=[review('edge',60,'culture'),review('skip',59,'culture'),review('high',80,'economy'),
    review('strong',72,'power'),{...review('thin',69,'science'),support:59},
    {...review('sale',69,'culture'),promotion:true},review('repeat',68,'society',null,'old')];
  const items=rows.map(({id})=>({id,title:'Report'+id}));
  const ids=[];
  for await(const s of editionQueue(items,[{id:'old',title:'Earlier'}],[],createBudget({},Date.parse('2026-12-20T12:00Z')),5,
    async()=>({data:{reviews:rows}}))) ids.push(s.id);
  assert.deepEqual(ids,['high','strong','edge']);
});
test('investigations fill all six desks and stop after twelve failed stories',async()=>{
  const rows=['power','culture','science','economy','other','society'].flatMap((theme,k)=>
    Array.from({length:5},(_,i)=>({...review(k+'-'+i,90,theme),structural:k===4,overlooked:k===5})));
  const ids=[];
  for await(const s of editionQueue(rows.map(({id})=>({id,title:'Report'+id})),[],[],createBudget({},Date.parse('2026-12-20T12:00Z')),5,
    async()=>({data:{reviews:rows}}))) ids.push(s.id);
  assert.deepEqual([0,1,2,3,4,5].map(k=>ids.filter(id=>id.startsWith(k+'-')).length),[2,3,2,2,2,1]);
});

test('revisit the best overlooked story per desk with fuller reporting and retain evidence gates',async()=>{
  const items=['bird','song','dance'].map(id=>({id,title:id,url:'https://example.org/'+id}));
  const fetched=[],seen=[];
  const ask=async({userPrompt})=>({data:{reviews:JSON.parse(userPrompt).candidates.map(s=>{
    const full=s.snippet.length>350;
    const row=review(s.id,full?82:s.id==='dance'?48:58,s.id==='bird'?'science':'culture');
    return full && s.id==='bird'?{...row,support:30}:row;
  })}});
  for await(const s of editionQueue(items,[],[],createBudget({},Date.now()),5,ask,async url=>{
    fetched.push(url.split('/').pop());return {ok:true,excerpt:'Reporting. '.repeat(80)};
  })) seen.push(s.id);
  assert.deepEqual(fetched.sort(),['bird','song']);
  assert.deepEqual(seen,['song']);
});

test('four commissioning paths have the intended weights and random can pick ordinary reporting',()=>{
  const recent=[{title:'Earlier',editorial:{theme:'power',region:'us'}},{title:'Past',editorial:{theme:'economy',region:'us'}}];
  const rows=[review('high',95,'power'),review('local',42,'culture'),review('quiet',20,'power'),review('shift',65,'economy'),
    review('advert',99,'power'),review('thin',99,'power'),review('duplicate',99,'power')].map(r=>({...r,
    promotion:r.id==='advert',support:r.id==='thin'?30:85,region:r.id==='local'?'asia':'us',structural:r.id==='shift'}));
  const stories=rows.map(({id})=>({id,title:id==='duplicate'?'Earlier':id,source:'News',url:'https://example.org/'+id}));
  const totals={};
  for(let i=0;i<100;i++){
    const draws=[(i+.5)/100,.999];
    const pool=rankCandidates(stories,recent,rows,{},9,{random:()=>0,used:{},counts:{}});
    assert.equal(pool.length,4);
    const pick=mixedPick(pool.sort((a,b)=>b.score-a.score),recent,()=>draws.shift());
    const path=pick.story.editorial.selectionPath;
    totals[path]=(totals[path]||0)+1;
    assert.equal(pick.story.id,{editorial:'high',diversity:'local',random:'quiet',emerging:'shift'}[path]);
  }
  assert.deepEqual(totals,{editorial:35,diversity:25,random:25,emerging:15});
});

test('twenty published selections balance five desks even when politics scores highest',()=>{
  const recent=[],counts={};
  const pool=['power','economy','culture','science','society'].map(theme=>({editorial:{theme},score:theme==='power'?100:25}));
  for(let i=0;i<20;i++){
    const theme=chooseDesk(pool,recent);
    counts[theme]=(counts[theme]||0)+1;
    recent.unshift({editorial:{theme}});
  }
  assert.deepEqual(counts,{society:5,culture:4,science:4,economy:3,power:4});
});
