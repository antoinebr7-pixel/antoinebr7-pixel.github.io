const lesson='A promise can change how people cooperate long before anyone tests whether it will be kept. One account explains how trust develops, another shows how shared expectations spread, and the third asks who can afford to wait. The same public commitment may carry very different costs for each person.';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getPublicThinkerRoster } from './config/thinkers.js';
import { profiles } from './config/thinker_profiles.js';
import { createBudget } from './services/editorial_budget.js';
import { finalize } from './services/editorial_pipeline_v2.js';
import { candidatesFor, selectPassage } from '../client/src/passages.js';

test('the directory and selection profiles agree, without curriculum prompt tokens',()=>{
  const roster=getPublicThinkerRoster();
  assert.equal(roster.length,71);
  for(const [tag,n] of Object.entries({'IB Philosophy':8,'AP European History':10,'Philosophy 101':16}))
    assert.equal(roster.filter(t=>t.curricula.includes(tag)).length,n);
  for(const t of roster) {
    assert.ok(profiles[t.id]);
    assert.equal(profiles[t.id].curricula,undefined);
    assert.ok(candidatesFor(t.id).some(p=>selectPassage(t.id,{
      editorialVersion:'v2',passageKey:p.key,textsReferenced:[p.work]
    })?.url?.startsWith('https://')),t.id);
  }
});
test('full daily allowance is available at any hour in Chicago, including across DST',()=>{
  for(const date of ['2027-01-12','2027-07-12']) {
    for(const hour of [11,19,23,27]) {
      const limit=3000000;
      const now=Date.parse(date+'T00:17Z')+hour*3600000;
      const {day}=createBudget({},now,3).state;
      assert.equal(day,date);
      assert.equal(createBudget({day,spent:limit},now,3).stopped,true);
      assert.equal(createBudget({day,spent:limit-1},now,3).stopped,false);
    }
  }
});
test('copy checks apply after critic edits, including verified quote and takeaway',()=>{
  const d={keyConcepts:['ambition'],headline:'A crown buys silence in the square',work:'The City of God',
    idea:'Rome was sacked in 410. Augustine heard the accusations in North Africa.\n\nTwo cities grow from two loves.',
    application:'Public order can hide a private ambition.',objection:'Fear alone could explain the silence.',
    stickyNote:'The quietest square may conceal a fierce struggle over public honor.'};
  const review={passageKey:'royal1',passageReason:'Contrasts the two cities.'};
  const run=(draft,changes={})=>finalize('augustine',draft,{...review,...changes},[]);
  assert.ok(run(d));
  for(const change of [{stickyNote:' '},{idea:'One sentence with no separate concept paragraph.'},{headline:'Too short'},{application:'I famously argued this.'}])
    assert.equal(run({...d,...change}),null);
  assert.equal(run(d,{passageKey:'missing'}),null);
  assert.equal(run(d,{corrections:{headline:'Short'},objections:[{kind:'style',severity:'minor',section:'headline'}]}),null);
});

test('cards follow approved essays and incomplete comparisons are withheld',async()=>{
  const {compose}=await import('./services/editorial_pipeline_v2.js');
  const articleExcerpt='The assembly met at noon to consider the proposed change.';
  const ids=['isaiah_berlin','leo_tolstoy','augustine'];
  const candidates=ids.map((id,i)=>({id,human:i===1,steps:[i+1],role:i===2?'blindsided':'recommended',hook:'Question '+id,
    reason:'Examine '+id,mechanism:100-i*5,specificity:95,originality:95,contrast:95}));
  const checkpoint={};
  let comparisons=0, drafts=0;
  const ask=async(stage,input)=>{
    if(stage==='route') return {englishTitle:'A vote',structure:'levels',newsSummary:articleExcerpt+' A vote followed.',candidates};
    if(stage==='writer') {
      assert.equal(input.priorAngles.length,drafts++);
      const name=input.profile.name.split(' ').at(-1);
      return {work:input.passages[0].work,headline:'Six concrete words to test '+name,
        idea:'The city faced a crisis. The council met.\n\nA second paragraph explains the concept.',
        keyConcepts:['assembly'],application:articleExcerpt,objection:'A competing explanation for '+name+'.',stickyNote:'A separate takeaway for '+name+'.'};
    }
    if(stage==='critic') return {criticalFailures:[],claims:[{claim:articleExcerpt,supported:true,support:articleExcerpt,type:'fact'}],
      checks:{grounding:{pass:true,certaintyPreserved:true,evidence:articleExcerpt,reason:'reported'},
        scope:{pass:true,mode:'direct',mechanism:'Voting records preferences',boundary:'Private preferences may differ',reason:'bounded'},blindSpot:{pass:true,fit:'challenges',reply:'defense',reason:'challenge'}},
      objections:[],passageKey:input.passages[0].key,passageReason:'Relevant.',
      scores:{fidelity:95,relevance:95,accuracy:95,originality:95,counterargument:95,writing:95}};
    if(stage==='logicReview') return {pass:true,complete:true,tests:Object.entries(input.watch).map(([direction,outcome])=>({thinkerId:input.essays[0].thinkerId,
      outcome,claimed:direction,expected:direction,reason:'Test the claim.'}))};
    assert.equal(stage,'comparison');
    assert.equal(drafts,3);
    const c={cards:{},anchors:{},relationship:'levels',disagreement:lesson,watch:{supports:'Observe a vote.',weakens:'Observe a boycott.'},sharedBlindSpot:'Missing voices.'};
    for (const e of input.essays) {
      c.cards[e.thinkerId]=e.stickyNote;
      c.anchors[e.thinkerId]=e.anchors[0].id;
    }
    if(comparisons++<3) c.sharedBlindSpot=' ';
    return c;
  };
  const run=()=>compose({id:'test',title:'Vote',articleExcerpt},[],ask,()=>{},checkpoint);
  assert.equal(await run(),null);
  const {selection}=await run();
  assert.equal(drafts,3);
  assert.equal(selection.sharedBlindSpot,'Missing voices.');
  assert.match(selection.recommended[0].whySelected,/takeaway/);
});
