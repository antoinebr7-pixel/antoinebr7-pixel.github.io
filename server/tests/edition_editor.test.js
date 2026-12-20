import test from 'node:test';
import assert from 'node:assert/strict';
import {editStory,marketNote} from '../services/edition_editor.js';
import notes from '../config/investment_notes.json' with {type:'json'};

const evidence='A local cooperative placed a second order for treatment equipment.';
const note={...notes.news_b95d23b86cd5.investmentThesis,evidence};
const result=()=>({selection:{investmentThesis:note,blindsided:{thinkerId:'c'}},
  readings:Object.fromEntries(['a','b','c'].map(thinkerId=>[thinkerId,{thinkerId}]))});
const ok={insight:'A new cost',weakestId:'c',missedDetail:'none',overstatement:'none',takeaway:'A cost can shift',
  checks:{facts:true,distinct:true,logic:true,fit:true},reviseIds:[],thesisPass:true};
const revise={...ok,checks:{...ok.checks,fit:false},reviseIds:['c'],removeBlindSpot:true,advice:'Explain the mechanism directly.'};
const state=()=>({route:{},approved:result().readings,pool:[{id:'c',role:'blindsided'}]});
const noop=()=>{};
test('economic notes need an exact source span, distinct tests and conditional language',()=>{
  for(const entry of Object.values(notes)) assert.deepEqual(marketNote({...entry.investmentThesis,evidence},{factBrief:evidence}),entry.investmentThesis);
  assert.equal(marketNote(note,{articleExcerpt:'Different facts.'}),null);
  for(const edit of [{thesis:'Revenue will double.'},{watch:'Buy the stock now.'},{breaks:note.watch},{breaks:'Unfinished…'}])
    assert.equal(marketNote({...note,...edit},{articleExcerpt:evidence}),null);
});
test('optional thesis failure never rejects approved writing',async()=>{
  const out=await editStory(result,async()=>({...ok,thesisPass:false}),{},state(),noop);
  assert.ok(out && !out.selection.investmentThesis);
});
test('the editor rechecks only after isolating the weak essay and clearing a forced blind spot',async()=>{
  const cp=state();
  let builds=0;
  const out=await editStory(()=>{
    if(++builds===2){
      assert.deepEqual(Object.keys(cp.approved),['a','b']);
      assert.equal(cp.pool[0].role,'recommended');
      assert.equal(cp.edit.advice,revise.advice);
    }
    return result();
  },async()=>builds===1?revise:ok,{},cp,noop);
  assert.ok(out.selection.investmentThesis);
  assert.equal(builds,2);
  assert.ok(!cp.edit);
});
test('malformed verdicts, reversed evidence and unresolved revisions cannot publish',async()=>{
  for(const verdict of [null,{...ok,weakestId:'unknown'},revise,{...revise,reviseIds:[],checks:{...ok.checks,logic:false}}]){
    let calls=0;
    assert.equal(await editStory(result,async()=>{calls++;return verdict;},{},state(),noop),null);
    assert.equal(calls,2);
  }
});

import {screenInvestment} from '../services/edition_editor.js';
const scan={first:'Farmers incur disposal costs.',second:'They may pay to move nutrients.',
  third:'A scarce transport network could earn recurring fees.',selected:'third',reason:null};
test('screen all three levels, permit indirect hypotheses and publish only the reviewed note',async()=>{
  for(const selected of ['first','second','third']){
    const investment=screenInvestment({...scan,selected},note,{factBrief:evidence});
    assert.equal(investment.level,selected);
    const events=[];
    const out=await editStory(()=>({...result(),investment,selection:{investmentThesis:investment.note}}),
      async(stage,packet)=>{
        assert.equal(packet.economicReview.level,selected);
        assert.equal(packet.economicReview.effects.second,scan.second);
        return ok;
      },{},state(),e=>events.push(e));
    assert.equal(events[0].outcome,'published');
    assert.deepEqual(out.selection.investmentThesis,notes.news_b95d23b86cd5.investmentThesis);
    assert.ok(!JSON.stringify([events,out]).includes(scan.second));
    assert.ok(!JSON.stringify([events,out]).includes(evidence));
  }
});
test('log distinct omission reasons without losing the article or exposing private fields',async()=>{
  for(const [input,candidate,verdict,stage,reason] of [
    [{...scan,third:''},note,ok,'writer','incomplete_scan'],
    [{...scan,selected:'none',reason:'no_economic_link'},null,ok,'writer','no_economic_link'],
    [scan,{...note,evidence:'This premise does not match the supplied article.'},ok,'validation','unmatched_evidence'],
    [scan,note,{...ok,thesisPass:false,thesisReason:'speculative_chain'},'editor','speculative_chain'],
    [scan,note,{...ok,thesisPass:false,thesisReason:'private text'},'editor','unspecified_rejection']
  ]){
    const investment=screenInvestment(input,candidate,{articleExcerpt:evidence});
    const events=[];
    const out=await editStory(()=>({...result(),selection:investment.note?{investmentThesis:investment.note}:{},investment}),
      async()=>verdict,{},state(),e=>events.push(e));
    assert.ok(out && !out.selection.investmentThesis);
    assert.deepEqual([events[0].decisionBy,events[0].reason,events[0].outcome],[stage,reason,'omitted']);
    assert.ok(!JSON.stringify([out,events]).includes('private text'));
  }
});

test('an absent blindsided role cannot trigger a rewrite or excuse a failed check',async()=>{
  const make=()=>{const draft=result();delete draft.selection.blindsided;return draft;};
  for(const facts of [true,false]){
    const output=await editStory(make,async()=>({...ok,removeBlindSpot:true,checks:{...ok.checks,facts},advice:'Check the factual claim.'}),{},state(),noop);
    assert.equal(!!output,facts);
  }
});

test('a temporary shortage can qualify without a durable advantage',async()=>{
  const source={articleExcerpt:evidence};
  const candidate={evidence,
    thesis:'A second order could leave local installers temporarily short of staff.',
    watch:'Longer waits for installation would support that explanation.',
    breaks:'If equipment arrives late while crews sit idle, deliveries would explain the delays.'};
  const investment=screenInvestment({...scan,first:candidate.thesis,selected:'first'},candidate,source);
  assert.equal(investment.stage,'candidate');
  const out=await editStory(()=>({...result(),selection:{investmentThesis:investment.note},investment}),
    async()=>ok,source,state(),noop);
  assert.equal(out.selection.investmentThesis.thesis,candidate.thesis);
  assert.ok(!('evidence' in out.selection.investmentThesis));
});
