import test from 'node:test';
import assert from 'node:assert/strict';
import {compose,decision,finalize} from '../services/editorial_pipeline_v2.js';
import {profiles,profilesFor} from '../config/thinker_profiles.js';
import {THINKERS} from '../config/thinkers.js';

const review={scores:{fidelity:95,relevance:95,accuracy:95,originality:90,counterargument:90,writing:95},
  claims:[{claim:'Example',type:'article',support:'excerpt',supported:true}],criticalFailures:[],objections:[]};
const draft={headline:'Test the mechanism',idea:'An idea',application:'This application tests an event.',objection:'A competing explanation.',stickyNote:'What would change this judgment?',work:'Ethics'};
test('catalog is complete and unique',()=>{
  assert.equal(Object.keys(profiles).length,61);
  assert.throws(()=>profilesFor([...THINKERS,THINKERS[0]]));
});
test('weighted gates and overrides',()=>{
  assert.equal(decision(review),'accept');
  assert.equal(decision({...review,criticalFailures:['fabrication']}),'reject');
  assert.equal(decision({...review,scores:{...review.scores,counterargument:40}}),'revise');
  assert.equal(decision({...review,scores:{...review.scores,fidelity:70}}),'edit');
  assert.equal(decision({}),'reject');
});
test('optional passages and parallels require reviewed provenance',()=>{
  const run=(d,r)=>finalize('baruch_spinoza',d,r,[]);
  assert.equal(run(draft,review).passageKey,undefined);
  const r={...review,passageKey:'primary',passageReason:'persistence'};
  assert.equal(run(draft,r).passageKey,'primary');
  assert.equal(run({...draft,work:'Unknown'},r),null);
  assert.equal(run({...draft,parallel:{url:'https://invented.example'}},r).modernTwist,undefined);
});
const news={id:'demo',articleExcerpt:'A documented event.'};
const candidates=['aristotle','plato','john_locke','david_hume'].map((id,i)=>({
  id,role:i===3?'blindsided':'recommended',reason:'A specific reason',hook:id,
  mechanism:99-i*8,specificity:95,originality:92,contrast:94
}));
function simulation(reject) {
  let calls=0;
  const ask=async(stage,x)=>{
    calls++;
    if(stage==='route') return {newsSummary:'Summary',candidates};
    if(stage==='writer') return {...draft,work:x.profile.works[0]};
    if(stage==='critic') return reject(x)?{...review,objections:[{requiredChange:'revise'}]}:review;
    return {relationship:'levels',disagreement:'Different levels',anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
  };
  return async title=>({result:await compose({...news,title},[],ask),calls});
}
test('two rewrites before one replacement, no repeated successful slot',async()=>{
  const {result,calls}=await simulation(x=>x.hook==='plato')('Test');
  assert.equal(calls,14);
  assert.equal(Object.keys(result.readings).length,3);
  assert.ok(result.readings['demo:john_locke']);
  assert.ok(!JSON.stringify(result).includes('scores'));
});
test('withhold after both attempts fail',async()=>{
  const {result,calls}=await simulation(()=>true)('Test');
  assert.equal(result,null);
  assert.equal(calls,13);
});
test('ten offline smoke fixtures with eight stages per story',async()=>{
  for(const topic of ['banks','software','AI regulation','agriculture','social media','reform','cities','negotiations','consumers','aid']) {
    const {result,calls}=await simulation(()=>false)(topic);
    assert.equal(result.selection.relationship,'levels');
    assert.equal(calls,8);
  }
});
