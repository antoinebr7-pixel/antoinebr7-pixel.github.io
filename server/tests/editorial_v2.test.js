const lesson='A promise can change how people cooperate long before anyone tests whether it will be kept. One account explains how trust develops, another shows how shared expectations spread, and the third asks who can afford to wait. The same public commitment may carry very different costs for each person.';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validLogic,ProviderFailure,validSynthesis,compose,decision as evaluate,finalize} from '../services/editorial_pipeline_v2.js';
import {profiles,profilesFor} from '../config/thinker_profiles.js';
import {THINKERS} from '../config/thinkers.js';

const decision=(r,d)=>evaluate(r,d,news);
const checks={grounding:{pass:true,certaintyPreserved:true,reason:'Event reported',evidence:'A documented event.'},scope:{pass:true,mode:'direct',mechanism:'Voting records preferences',boundary:'Private preferences may differ',reason:'Original domain'},blindSpot:{pass:true,fit:'challenges',reply:'Strongest defense',reason:'Constraint remains'}};
const review={passageKey:'primary',passageReason:'persistence',checks,scores:{fidelity:95,relevance:95,accuracy:95,originality:90,counterargument:90,writing:95},
  claims:[{claim:'Example',type:'article',support:'excerpt',supported:true}],criticalFailures:[],objections:[]};
const draft={keyConcepts:['event'],headline:'These six words test the mechanism',idea:'A dispute arose. Courts intervened.\n\nAn idea.',application:'This application tests an event.',objection:'A competing explanation.',stickyNote:'What would change this judgment?',work:'Ethics'};
test('catalog is complete and unique',()=>{
  assert.equal(Object.keys(profiles).length,71);
  assert.throws(()=>profilesFor([...THINKERS,THINKERS[0]]));
});
test('weighted gates and overrides',()=>{
  assert.equal(decision(review),'accept');
  assert.equal(decision({...review,criticalFailures:['fabrication']}),'reject');
  assert.equal(decision({...review,scores:{...review.scores,counterargument:40}}),'revise');
  assert.equal(decision({...review,scores:{...review.scores,fidelity:70}}),'revise');
  assert.equal(decision({}),'reject');
});
test('mandatory passages and parallels require reviewed provenance',()=>{
  const run=(d,r)=>finalize('baruch_spinoza',d,r,[]);
  assert.equal(run(draft,{...review,passageKey:undefined}),null);
  const r={...review,passageKey:'primary',passageReason:'persistence'};
  assert.equal(run(draft,r).passageKey,'primary');
  assert.equal(run({...draft,work:'Unknown'},r),null);
  assert.equal(run({...draft,parallel:{url:'https://invented.example'}},r).modernTwist,undefined);
});
const news={id:'demo',articleExcerpt:'A documented event.'};
const candidates=['aristotle','plato','john_locke','david_hume'].map((id,i)=>({
  id,steps:[[1],[1,2],[2,3],[3]][i],human:i<2,role:i===3?'blindsided':'recommended',reason:'A specific reason',hook:id,
  mechanism:[99,94,75,90][i],specificity:95,originality:92,contrast:94
}));
function writeFixture(x) {
  return {...draft,work:x.passages[0].work,headline:'These six words test the mechanism of '+x.hook,
    stickyNote:'A specific takeaway for '+x.hook+'.',objection:'A competing explanation for '+x.hook+'.'};
}
function critique(x) { return {...review,passageKey:x.passages[0].key}; }
function logicPass(x) {
  return {pass:true,complete:true,tests:Object.entries(x.watch).map(([direction,outcome])=>({
    thinkerId:x.essays[0].thinkerId,outcome,claimed:direction,expected:direction,reason:'Checks the prediction.'
  }))};
}
function comparison(x) {
  return {watch:{supports:'Check the vote.',weakens:'Check the abstentions.'},sharedBlindSpot:'Absent voters.',
    cards:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.stickyNote]))};
}
function simulation(reject,options=candidates) {
  let calls=0;
  const ask=async(stage,x)=>{
    calls++;
    if(stage==='logicReview') return logicPass(x);
    if(stage==='replacement') return {candidates:[]};
    if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates:options};
    if(stage==='writer') return {...writeFixture(x)};
    if(stage==='critic') return reject(x)?{...review,objections:[{requiredChange:'revise'}]}:critique(x);
    return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
  };
  return async title=>({result:await compose({...news,title},[],ask),calls});
}
test('one rewrite before one replacement, no repeated successful slot',async()=>{
  const {result,calls}=await simulation(x=>x.hook==='plato')('Test');
  assert.equal(calls,14);
  assert.equal(Object.keys(result.readings).length,3);
  assert.ok(result.readings['demo:john_locke']);
  assert.ok(!JSON.stringify(result).includes('scores'));
});
test('withhold after both attempts fail',async()=>{
  const {result,calls}=await simulation(()=>true)('Test');
  assert.equal(result,null);
  assert.equal(calls,10);
});
test('ten offline smoke fixtures with nine stages per story',async()=>{
  for(const topic of ['banks','software','AI regulation','agriculture','social media','reform','cities','negotiations','consumers','aid']) {
    const {result,calls}=await simulation(()=>false)(topic);
    assert.equal(result.selection.relationship,'levels');
    assert.equal(calls,9);
  }
});
test('80 weighted passes, below 80 or accuracy below 85 requires revision',()=>{
  const scores={fidelity:85,relevance:75,accuracy:85,originality:75,counterargument:80,writing:75};
  assert.equal(decision({...review,scores}),'edit');
  assert.equal(decision({...review,scores:{...scores,writing:74}}),'revise');
  assert.equal(decision({...review,scores:{...review.scores,accuracy:84}}),'revise');
  assert.equal(decision({...review,claims:[{...review.claims[0],supported:false}]}),'revise');
});
test('only corrected minor style objections bypass a rewrite',()=>{
  const issue={section:'idea',severity:'minor',kind:'style'};
  const r={...review,objections:[issue],corrections:{idea:'A dispute arose. Courts intervened.\n\nEdited idea.'}};
  assert.equal(decision(r,draft),'edit');
  assert.equal(finalize('baruch_spinoza',draft,r,[]).reading[0],'A dispute arose. Courts intervened.\n\nEdited idea.');
  for(const corrections of [{},{idea:draft.idea},{idea:'https://example.org'}])
    assert.equal(decision({...r,corrections},draft),'revise');
  for(const change of [{severity:'major'},{kind:'accuracy'}])
    assert.equal(decision({...r,objections:[{...issue,...change}]},draft),'revise');
});
test('comparison retries reuse approved readings and stop after three attempts',async()=>{
  for(const succeed of [true,false]) {
    const stages=[],logs=[];
    const result=await compose(news,[],async(stage,x)=>{
      stages.push(stage);
      if(stage==='logicReview') return logicPass(x);
      if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
      if(stage==='writer') return {...writeFixture(x)};
      if(stage==='critic') return critique(x);
      const anchors=succeed && x.feedback ? Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]])) : {};
      return {...comparison(x),relationship:'levels',disagreement:lesson,anchors};
    },event=>logs.push(event));
    assert.equal(!!result,succeed);
    assert.equal(stages.filter(x=>x==='writer').length,3);
    assert.equal(stages.filter(x=>x==='critic').length,3);
    assert.equal(stages.filter(x=>x==='comparison').length,succeed?2:3);
    assert.ok(logs.some(x=>x.stage==='comparison' && x.invalid?.length===3));
    assert.ok(!JSON.stringify(logs).includes(draft.application));
  }
});
test('repair incomplete trio before drafting or withhold without spending on essays',async()=>{
  for(const repair of [true,false]) {
    const stages=[];
    const result=await compose(news,[],async(stage,x)=>{
      stages.push(stage);
      if(stage==='logicReview') return logicPass(x);
      if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates:x.feedback && repair?[candidates[3]]:candidates.slice(0,2)};
      if(stage==='writer') return {...writeFixture(x)};
      if(stage==='critic') return critique(x);
      return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
    });
    assert.equal(!!result,repair);
    assert.deepEqual(stages.slice(0,2),['route','route']);
    if(!repair) assert.equal(stages.length,2);
  }
});

test('strong scores cannot excuse any failed philosophical check or invented evidence',()=>{
  for(const [key,reason] of [['grounding','Weber treats an imagined incident as reported'],
    ['scope','Rawls applies the difference principle to one firm without a bridge'],
    ['blindSpot','Popper can test predictions even with an opaque model']]) {
    const context={...news,role:key==='blindSpot'?'blindsided':'recommended'};
    const failed={...checks,[key]:{...checks[key],pass:false,reason}};
    assert.equal(evaluate({...review,checks:failed},draft,context),'revise');
    assert.equal(evaluate({...review,checks:{...checks,[key]:null}},draft,context),'revise');
    assert.equal(evaluate(review,draft,context),'accept');
  }
  assert.equal(decision({...review,checks:{...checks,grounding:{...checks.grounding,evidence:'An invented cybersecurity breach.'}}}),'revise');
  assert.equal(decision({...review,checks:{...checks,blindSpot:null}}),'accept');
  assert.equal(finalize('baruch_spinoza',draft,{...review,corrections:{idea:'Unreviewed change'}},[]).reading[0],draft.idea);
});
test('only philosophical drafting gets the upgraded Gemini preference, with fallback',async t=>{
  const {callLlmJson}=await import('../services/llm_client.js');
  const calls=[];
  t.mock.method(globalThis,'fetch',async(_,options)=>{
    calls.push(JSON.parse(options.body).model);
    if(calls.length===3) return new Response('Unavailable',{status:403});
    return Response.json({choices:[{message:{content:'{"ok":true}'}}]});
  });
  const ask=philosophyWriter=>callLlmJson({philosophyWriter,runtimeKeys:{geminiApiKey:'test'},systemPrompt:'test',userPrompt:'test'});
  const normal=await ask(false);
  const writer=await ask(true);
  assert.equal(writer.model,process.env.GEMINI_WRITER_MODEL || 'gemini-4-carbon');
  assert.notEqual(normal.model,writer.model);
  assert.equal((await ask(true)).model,normal.model);
  assert.deepEqual(calls,[normal.model,writer.model,writer.model,normal.model]);
});
test('a failed blind spot reaches the writer and requires a second review',async()=>{
  let reviews=0,rewrites=0;
  const failed={...checks,blindSpot:{pass:false,reason:'Opacity alone is insufficient',reply:'Outputs remain testable'}};
  const result=await compose({...news,title:'Oversight'},[],async(stage,x)=>{
    if(stage==='logicReview') return logicPass(x);
    if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
    if(stage==='writer'){
      if(x.feedback){
        assert.deepEqual(x.feedback.checks,failed);
        assert.match(x.feedback.issues,/blindSpot/);
        rewrites++;
      }
      return {...writeFixture(x),keyConcepts:[x.feedback?'Correction':'event'],application:x.feedback?'Correction may come too late.':draft.application};
    }
    if(stage==='critic'){
      if(x.role==='blindsided'){
        if(++reviews===1) return {...review,checks:failed};
        assert.equal(x.draft.application,'Correction may come too late.');
      }
      return critique(x);
    }
    return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
  });
  assert.ok(result);
  assert.equal(reviews,2);
  assert.equal(rewrites,1);
});

test('evidence repairs reuse essays and invented evidence still fails',async()=>{
  for (const valid of [true,false]) {
    let writes=0,repairs=0;
    const result=await compose(news,[],async(stage,x)=>{
      if(stage==='logicReview') return logicPass(x);
      if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
      if(stage==='replacement') return {candidates:[]};
      if(stage==='writer'){writes++;return {...writeFixture(x)};}
      if(stage==='critic') return {...critique(x),checks:{...checks,grounding:{...checks.grounding,evidence:''}}};
      if(stage==='evidence'){repairs++;return {evidence:valid?news.articleExcerpt:'This is invented.'};}
      return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
    });
    assert.equal(!!result,valid);
    assert.equal(writes,repairs);
    if(valid) assert.equal(writes,3);
  }
});

test('clarity carries 20 percent and a local edit keeps the draft structure',()=>{
  const scores={fidelity:85,relevance:85,accuracy:85,originality:85,counterargument:85,writing:60};
  assert.equal(decision({...review,scores}),'edit');
  assert.equal(decision({...review,scores:{...scores,writing:59}}),'revise');
  const idea='Imagine a fire. Flames spread.\n\nIt needs fuel.';
  const copy={...review,objections:[{kind:'style',severity:'minor',section:'idea'}],corrections:{idea}};
  assert.equal(decision(copy,draft),'edit');
  assert.deepEqual(finalize('baruch_spinoza',draft,copy,[]).reading,[idea,draft.application]);
});

test('numbered evidence resolves only to supplied source text',async()=>{
  const {sourcePassages,resolveEvidence}=await import('../services/editorial_pipeline_v2.js');
  const rows=sourcePassages({...news,factBrief:'Additional supported detail. '.repeat(15)});
  assert.ok(rows.every(r=>r.text.length>=12 && r.text.length<=180));
  const verified=resolveEvidence('critic',{...review,checks:{...checks,grounding:{pass:true,certaintyPreserved:true,reason:'Event',evidenceId:1}}},rows);
  assert.equal(decision(verified),'accept');
  assert.equal(resolveEvidence('evidence',{evidenceId:999,evidence:'invented'},rows).evidence,null);
});
test('approved slots survive an interrupted story and expire on source change',async()=>{
  const checkpoint={};
  let drafts=0,fail=true;
  const ask=async(stage,x)=>{
    if(stage==='logicReview') return logicPass(x);
    if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
    if(stage==='writer'){
      if(++drafts===2 && fail) throw Error('interrupted');
      return {...writeFixture(x)};
    }
    if(stage==='critic') return critique(x);
    return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
  };
  await assert.rejects(compose(news,[],ask,undefined,checkpoint),/interrupted/);
  fail=false;
  const saved=JSON.parse(JSON.stringify(checkpoint));
  assert.ok(await compose(news,[],ask,undefined,saved));
  assert.equal(drafts,4);
  assert.ok(await compose({...news,articleExcerpt:news.articleExcerpt+' New detail.'},[],ask,undefined,saved));
  assert.equal(drafts,7);
});
test('comparison accepts numbered passages only from each finished essay',async()=>{
  let comparisons=0;
  const result=await compose(news,[],async(stage,x)=>{
    if(stage==='logicReview') return logicPass(x);
    if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
    if(stage==='writer') return {...writeFixture(x)};
    if(stage==='critic') return critique(x);
    comparisons++;
    return {...comparison(x),relationship:'levels',disagreement:lesson,
      anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,comparisons===1?999:e.anchors[0].id]))};
  });
  assert.ok(result);
  assert.equal(comparisons,2);
});

test('strong scores cannot turn a prediction into an outcome or confirmation into a blind spot',()=>{
  const grounding={...checks.grounding,certaintyPreserved:false};
  assert.equal(decision({...review,checks:{...checks,grounding}},draft),'revise');
  const blindSpot={...checks.blindSpot,fit:'confirms'};
  assert.equal(evaluate({...review,checks:{...checks,blindSpot}},draft,{...news,role:'blindsided'}),'reject');
  assert.equal(finalize('baruch_spinoza',{...draft,idea:'The shared mechanism is pressure.'},review,[]),null);
});


test('punchy headlines are flexible and exact copy failures are reported',async()=>{
  const {copyIssues}=await import('../services/editorial_pipeline_v2.js');
  const result=finalize('baruch_spinoza',{...draft,
    headline:'Power outlives the gate',
    idea:'Rome faced uncertainty.\n\nInstitutions endure through shared practices.',
    keyConcepts:['decision'],application:'A decision was made. A vote followed. One objection arose. The council responded. The outcome remained uncertain.',
    stickyNote:'We should ask what makes the decision endure.'
  },review,[]);
  assert.ok(result);
  assert.match(result.reading[1],/\n\n/);
  assert.ok(copyIssues({...draft,headline:'Short'}).includes('headline_word_count (4–12)'));
  assert.ok(copyIssues({...draft,stickyNote:'First. Second.'}).includes('sticky_note_must_be_one_sentence'));
});

test('three distinct perspectives require no forced challenge or extra routing',async()=>{
  const {result,calls}=await simulation(()=>false,candidates.slice(0,3))('Test');
  assert.equal(calls,9);
  assert.equal(result.selection.recommended.length,3);
  assert.equal(result.selection.blindsided,undefined);
  assert.ok(result.selection.recommended.every(p=>p.whySelected));
});
test('a failed challenge can be replaced by a separately reviewed perspective',async()=>{
  const {result}=await simulation(x=>x.role==='blindsided')('Test');
  assert.equal(result.selection.recommended.length,3);
  assert.equal(result.selection.blindsided,undefined);
  assert.ok(result.readings['demo:john_locke']);
  assert.ok(!result.readings['demo:david_hume']);
});

test('educational synthesis can explain agreement but rejects appended roleplay or repetition',()=>{
  assert.ok(validSynthesis(lesson));
  assert.ok(!validSynthesis(lesson+' Machiavelli says no.'));
  assert.ok(!validSynthesis(lesson+' '+lesson));
  assert.ok(!validSynthesis('Too short.'));
  assert.ok(!validSynthesis(lesson+' An extra sentence. An extra sentence.'));
});

test('a technically failed senior review uses the initial critique and still requires reapproval',async()=>{
  for(const invalidShape of [false,true]) {
    const stages=[],logs=[];
    const ask=async(stage,x)=>{
      stages.push([stage,x.hook]);
      if(stage==='logicReview') return logicPass(x);
      if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
      if(stage==='writer') {
        if(x.hook==='aristotle' && x.feedback)
          assert.match(x.feedback.issues,/accuracy/);
        return writeFixture(x);
      }
      if(stage==='critic') {
        ask.lastModel='gemini-3.1-flash-lite';
        if(x.hook==='aristotle' && stages.filter(([s,h])=>s==='critic' && h===x.hook).length===1)
          return {...critique(x),scores:{...review.scores,accuracy:75}};
        return critique(x);
      }
      if(stage==='seniorCritic') {
        if(invalidShape) return {};
        throw new ProviderFailure('Unavailable seniorCritic');
      }
      return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.reading[1]]))};
    };
    const result=await compose(news,[],ask,e=>logs.push(e));
    assert.ok(result.readings['demo:aristotle']);
    assert.equal(stages.filter(([s,h])=>s==='writer'&&h==='aristotle').length,2);
    assert.equal(stages.filter(([s,h])=>s==='critic'&&h==='aristotle').length,2);
    assert.ok(logs.some(x=>x.stage==='seniorCritic'&&x.reason.includes('use_first_review')));
  }
});
test('truncated provider responses are logged as such and never accepted',async t=>{
  const {callLlmJson}=await import('../services/llm_client.js');
  const failures=[];
  let n=0;
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{finish_reason:++n===1?'length':'stop',message:{content:'{"ok":true}'}}]}));
  const result=await callLlmJson({models:['gemini-3-flash-preview','gemini-3.1-flash-lite'],reportFailure:x=>failures.push(x),runtimeKeys:{geminiApiKey:'test'},systemPrompt:'test',userPrompt:'test'});
  assert.equal(failures[0].reason,'output_truncated');
  assert.equal(result.model,'gemini-3.1-flash-lite');
});

test('a bare analogy or a repeated mechanism masquerading as a limit requires revision',()=>{
  for(const boundary of ['',checks.scope.mechanism]) {
    assert.equal(decision({...review,checks:{...checks,scope:{...checks.scope,mode:'analogy',boundary}}}),'revise');
  }
});
test('a direction mismatch fails even with an overall pass and cannot be hidden by unrelated evidence',()=>{
  const essays=[{thinkerId:'machiavelli'}], text='Higher fines reduced leakage.';
  const t={thinkerId:'machiavelli',outcome:text,reason:'Behavior responds to cost.',claimed:'supports',expected:'supports'};
  const ok=change=>validLogic({complete:true,pass:true,tests:[{...t,...change}]},text,essays);
  assert.ok(ok({}));
  assert.ok(!ok({claimed:'weakens'}));
  assert.ok(!ok({expected:'inconclusive'}));
  assert.ok(!ok({outcome:'A different observation'}));
  assert.ok(!ok({thinkerId:'new'}));
  assert.ok(!validLogic({pass:true,complete:true,tests:[]},text,essays));
});
test('reversed inference repairs only the evidence and withholds if still wrong',async()=>{
  for(const recover of [true,false]) {
    const stages=[];
    const result=await compose(news,[],async(stage,x)=>{
      stages.push(stage);
      if(stage==='route') return {englishTitle:'A council votes',structure:'chain',newsSummary:'A council met. Members voted.',candidates};
      if(stage==='writer'){
        assert.ok(x.passages.every(p=>p.chapter && p.concepts.length));
        return writeFixture(x);
      }
      if(stage==='critic') return critique(x);
      if(stage==='logicReview'){
        const r=logicPass(x);
        if(!recover || x.watch.supports==='Check the vote.') r.tests[0].claimed='weakens';
        return r;
      }
      if(stage==='repairEvidence') return {watch:{supports:'Participation rises.',weakens:'Participation falls.'},disagreement:'Discard this.'};
      return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.anchors[0].id]))};
    });
    assert.equal(!!result,recover);
    if(recover) assert.equal(result.selection.disagreement,lesson);
    assert.equal(stages.filter(x=>x==='writer').length,3);
    assert.equal(stages.filter(x=>x==='comparison').length,1);
    assert.equal(stages.filter(x=>x==='repairEvidence').length,recover?1:2);
  }
});

test('a rejected third thinker stays excluded across runs and only a new third essay is written',async()=>{
  const checkpoint={},writes=[];
  let replacements=0;
  const ask=async(stage,x)=>{
    if(stage==='route')return {englishTitle:'A vote',newsSummary:'Officials met. A vote followed.',structure:'chain',
      candidates:[candidates[0],candidates[1],candidates[3]]};
    if(stage==='writer'){writes.push(x.hook);return writeFixture(x);}
    if(stage==='critic')return x.hook==='david_hume'?{...critique(x),criticalFailures:['fabrication']}:critique(x);
    if(stage==='replacement'){
      assert.equal(x.position,3);
      assert.equal(x.approved.length,2);
      assert.ok(!x.directory.some(([id])=>id==='david_hume'));
      return {candidates:++replacements===1?[]:[candidates[2]]};
    }
    if(stage==='logicReview')return logicPass(x);
    return {...comparison(x),relationship:'levels',disagreement:lesson,anchors:Object.fromEntries(x.essays.map(e=>[e.thinkerId,e.anchors[0].id]))};
  };
  assert.equal(await compose(news,[],ask,undefined,checkpoint),null);
  assert.deepEqual(checkpoint.rejectedIds,['david_hume']);
  const out=await compose(news,[],ask,undefined,structuredClone(checkpoint));
  assert.ok(out.readings['demo:john_locke']);
  assert.deepEqual(writes,['aristotle','plato','david_hume','john_locke']);
});
