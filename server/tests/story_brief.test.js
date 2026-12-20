import test from 'node:test';
import assert from 'node:assert/strict';
import {groundedBrief,prepareBrief} from '../services/story_brief.js';
const rows=[{id:1,text:'Participants were told who wrote the song before listening.'},
  {id:2,text:'Ratings converged after hearing the same song.'}];
const record={change:'Ratings converged after listening.',mechanism:'Experience could outweigh prior beliefs.',
  widerMeaning:'Authorship may affect expectations more than enjoyment.',
  facts:[{statement:rows[0].text,passageId:1},{statement:rows[1].text,passageId:2}],
  study:{conditions:rows[0].text,result:rows[1].text,conclusion:'Unknown',passageIds:[1,2]},
  uncertainty:'Generalization is uncertain.',cannotConclude:'The listeners were unaware of the source.'};
test('preserve study conditions and accept fewer than five supported facts',()=>{
  assert.deepEqual(groundedBrief({...record,untrusted:'ignore'},rows),record);
  assert.ok(groundedBrief({...record,study:null},rows));
  for(const patch of [{study:{}},{facts:[]},{facts:Array(6).fill(record.facts[0])},
    {study:{...record.study,passageIds:[3]}},{cannotConclude:''},{facts:[{statement:'fake',passageId:0}]}])
    assert.equal(groundedBrief({...record,...patch},rows),null);
});
test('retry bad source references once and never draft without reporting',async()=>{
  let n=0;
  const ask=async stage=>{assert.equal(stage,'brief');return ++n===2?record:null};
  assert.equal(await prepareBrief('Music',[],ask),null);
  assert.deepEqual(await prepareBrief('Music',rows,ask),record);
  assert.equal(await prepareBrief('Music',rows,ask),null);
  assert.equal(n,4);
});

import {additionalReporting} from '../services/news_service.js';
test('the manual reserve excludes stale, future, duplicate and already sampled reports',()=>{
  const now=Date.parse('2026-12-20T15:00:00Z');
  const item=(id,title,days=1)=>({id,title,category:'Culture',url:'https://example.org/'+id,publishedAt:new Date(now-days*86400000).toISOString()});
  const primary=[item('a','Local gardens open')];
  const reserve=[item('b','Local gardens open'),item('c','Mining patents',22),item('d','Ocean data',-1),
    item('a','A different title'),item('e','Poetry on the railway')];
  const result=additionalReporting(primary,reserve,now);
  assert.deepEqual(result.map(s=>[s.id,s.desk,s.category]),[['e','Culture','Society']]);
});
