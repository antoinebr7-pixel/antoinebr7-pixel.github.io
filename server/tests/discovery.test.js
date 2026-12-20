import test from 'node:test';
import assert from 'node:assert/strict';
import { createBudget } from '../services/editorial_budget.js';
import { rankCandidates, selectEditorialStories } from '../services/editorial_selection.js';
import { parseRssXml } from '../services/news_service.js';

const report={id:'library',title:'Rural libraries lend tools to small farms',source:'Community Journal',desk:'Society'};
const review={id:report.id,mechanism:86,paradox:80,stakes:80,teaching:85,novelty:80,support:80,
  diversity:75,theme:'society',change:'repurpose',consequence:90,promotion:false,reason:'A new use for an existing institution.'};
test('emerging practices can come from any desk and never count twice',()=>{
  const [result]=rankCandidates([report],[],[{...review,overlooked:true}]);
  assert.equal(result.story.editorial.change,'repurpose');
  assert.equal(result.story.editorial.emerging,true);
  assert.equal(result.story.editorial.discovery,false);
  for(const change of [{consequence:51},{support:72},{change:'unspecified'}]){
    const [ordinary]=rankCandidates([report],[],[{...review,...change}]);
    assert.ok(!ordinary.story.editorial.emerging);
  }
});
test('no slot for promotion, weak evidence, repeated AI or below-threshold work',()=>{
  for(const bad of [{promotion:true},{support:20},{mechanism:50},{paradox:0,stakes:20}]){
    assert.deepEqual(rankCandidates([report],[],[{...review,...bad}]),[]);
  }
  assert.deepEqual(rankCandidates([report],[{title:'AI reform'},{title:'AI in space'}],[{...review,ai:true}]),[]);
});
test('a filled discovery allocation gives equally strong unusual stories priority',()=>{
  const odd={id:'song',title:'A village choir preserves a language',source:'Arts Review'};
  const rows=[review,{...review,id:odd.id,change:'none',consequence:0,overlooked:true,theme:'culture'}];
  const recent=emerging=>[{title:'Earlier story',editorial:{emerging,discovery:!emerging}}];
  assert.equal(rankCandidates([report,odd],recent(true),rows)[0].story.id,odd.id);
  assert.equal(rankCandidates([report,odd],recent(false),rows)[0].story.id,report.id);
});
test('one call reviews at most 30 candidates and keeps all six existing desks',async()=>{
  const old=['Culture','International','Society','World','Economy','Tech'];
  const news=[...old,'Discovery','Ideas'].flatMap(desk=>Array.from({length:10},(_,i)=>({
    id:desk+i,source:desk+i,desk,title:'A surprising observation about '+desk+i,
    snippet:'How communities discover unexpected new uses for local resources.'
  })));
  const budget=createBudget({},Date.parse('2026-12-20T13:00Z'));
  let calls=0,batch;
  await selectEditorialStories(news,[],budget,12,async args=>{
    calls++;
    batch=JSON.parse(args.userPrompt).candidates.map(x=>news.find(s=>s.id===x.id));
    return {data:{reviews:[]}};
  });
  assert.equal(calls,1);
  assert.equal(batch.length,30);
  assert.equal(new Set(batch.map(s=>s.id)).size,30);
  for(const desk of old) assert.ok(batch.filter(s=>s.desk===desk).length>=4);
  assert.equal(batch.filter(s=>s.desk==='Discovery').length,2);
  assert.equal(batch.filter(s=>s.desk==='Ideas').length,1);
});
test('specialist intake excludes promotions while retaining cross-disciplinary reporting',()=>{
  const titles=['Top stocks to buy right now','Engineers adapt a camera for growing crops','The Best Headphones','A story about laboratory equipment','New signals from farming communities'];
  const xml=titles.map((t,i)=>'<item><title>'+t+'</title><link>https://example.org/'+(i===3?'gear/':'')+i+'</link></item>').join('');
  assert.deepEqual(parseRssXml(xml,'Discovery','Journal').map(s=>s.title),[titles[1],titles[4]]);
});
