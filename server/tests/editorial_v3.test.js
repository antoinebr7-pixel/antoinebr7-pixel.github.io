import test from 'node:test';
import assert from 'node:assert/strict';
import { domains, planTrio, appliedTags, directionsChecked, complete, preferredStructure } from '../services/editorial_v3.js';
import { profiles } from '../config/thinker_profiles.js';
import { rankCandidates } from '../services/editorial_selection.js';
import { parseRssXml } from '../services/news_service.js';
import { selectPassage } from '../../client/src/passages.js';

const pick=(id,step,human=false,rank=80)=>({id,hook:id,role:'recommended',steps:[step],human,rank});
test('all thinkers have a primary domain; politics alone cannot fill three positions',()=>{
  assert.deepEqual(Object.keys(domains).sort(),Object.keys(profiles).sort());
  const pool=[pick('sun_tzu',1),pick('thomas_schelling',2,true),pick('john_locke',3)];
  assert.equal(planTrio(pool,[]),undefined);
  pool.push(pick('carl_jung',2),pick('jane_jacobs',3));
  assert.equal(planTrio(pool,[]),undefined);
  pool.push(pick('mary_douglas',2,true));
  assert.deepEqual(planTrio(pool,[]).map(p=>p.id),['sun_tzu','mary_douglas','jane_jacobs']);
});
test('recent winners yield to a qualified alternative and remain eligible as a last resort',()=>{
  const pool=[pick('sun_tzu',1),pick('carl_jung',2,true,98),pick('jane_jacobs',3)];
  const recent=[{},{},{thinkerIds:['carl_jung']}];
  assert.equal(planTrio(pool,recent)[1].id,'carl_jung');
  pool.push(pick('william_james',2,true));
  assert.equal(planTrio(pool,recent)[1].id,'william_james');
  assert.equal(planTrio(pool,[{},...recent])[1].id,'carl_jung');
  assert.equal(preferredStructure(Array(12).fill({editorial:{structure:'chain'}})),'competing');
});
test('a missing structural beat helps a qualified story only',()=>{
  const recent=Array.from({length:11},(_,i)=>({id:String(i),title:'Previous',editorial:{theme:i%2?'science':'society'}}));
  const stories=['Trade routes','Rural schools','Local markets'].map((title,i)=>({id:String(20+i),title,source:'Journal'}));
  const rows=stories.map(({id},i)=>({id,structural:i>0,theme:'economy',reason:'Test',
    mechanism:i===2?45:80,teaching:80,diversity:80,paradox:80,stakes:80,novelty:80,support:80}));
  assert.deepEqual(rankCandidates(stories,recent,rows).map(x=>x.story.id),['21','20']);
});
test('concepts require actual use, missing quotes cannot silently fall back and cut-off titles fail',()=>{
  const draft={application:'People experience *loss aversion*.',keyConcepts:['Loss aversion']};
  assert.deepEqual(appliedTags(draft),draft.keyConcepts);
  assert.equal(appliedTags({...draft,keyConcepts:['loss aversion','framing']}),null);
  assert.equal(complete('The case for…'),false);
  assert.equal(selectPassage('john_locke',{editorialVersion:'v3',textsReferenced:['Second Treatise of Government']}),null);
});
test('one observation cannot validate both directions',()=>{
  const watch={supports:'Entry rises.',weakens:'Entry falls.'};
  const tests=Object.entries(watch).map(([claimed,outcome])=>({claimed,expected:claimed,outcome}));
  assert.ok(directionsChecked({tests},watch));
  assert.ok(!directionsChecked({tests:tests.slice(0,1)},watch));
  assert.ok(!directionsChecked({tests},{supports:watch.weakens,weakens:watch.supports}));
});
test('a dash in a headline does not turn its ending into a publisher',()=>{
  const title='Families face difficult choices - who gets to study?';
  const [item]=parseRssXml('<item><title>'+title+'</title><link>https://example.org/news</link></item>','International','Rappler');
  assert.equal(item.title,title);
  assert.equal(item.source,'Rappler');
});

import { routeFromQuestions, ProviderFailure } from '../services/editorial_pipeline_v2.js';
test('the three questions precede thinker selection and invalid frames never reach routing',async()=>{
  const stages=[];
  const questions=['What changed?','Who reacted?','Who paid?'];
  const result=await routeFromQuestions({directory:[],preferred:'economy'},async(stage,x)=>{
    stages.push(stage);
    if(stage==='questions'){
      assert.equal(x.directory,undefined);
      return {structure:'economy',questions:stages.length===1?['Same?','Same?','Same?']:questions};
    }
    assert.deepEqual(x.frame.questions,questions);
    assert.ok(x.directory.some(row=>row[4].length));
    return {structure:'economy',candidates:[]};
  });
  assert.deepEqual(stages,['questions','questions','route']);
  assert.deepEqual(result.questions,questions);
  await assert.rejects(routeFromQuestions({},async()=>null),ProviderFailure);
});
test('story type guides the form of the dialogue',()=>{
  assert.deepEqual(['power','science','technology','culture','economy','society'].map(theme=>preferredStructure([],{theme})),
    ['chain','science','technology','culture','economy','everyday']);
});

test('avoid a third appearance within ten stories unless no matching alternative exists',()=>{
  const pool=[pick('sun_tzu',1),pick('carl_jung',2,true,99),pick('jane_jacobs',3)];
  const recent=[{},{},{},{thinkerIds:['carl_jung']},{thinkerIds:['carl_jung']}];
  assert.equal(planTrio(pool,recent)[1].id,'carl_jung');
  pool.push(pick('william_james',2,true,75));
  assert.equal(planTrio(pool,recent)[1].id,'william_james');
});
test('a second search can broaden the pool without repeating or inventing names',async()=>{
  const out=await routeFromQuestions({underused:['thomas_aquinas','claude_levi_strauss'],recent_thinkers:['thomas_aquinas']},async(stage,x)=>{
    if(stage==='questions')return {structure:'chain',questions:['What changed?','Why now?','Who paid?']};
    if(stage==='route')return {candidates:[{id:'sun_tzu'}]};
    assert.deepEqual(x.directory.map(r=>r[0]),['claude_levi_strauss']);
    return {candidates:[{id:'claude_levi_strauss'},{id:'thomas_aquinas'},{id:'fake'}]};
  });
  assert.deepEqual(out.candidates.map(c=>c.id),['sun_tzu','claude_levi_strauss']);
});
