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
