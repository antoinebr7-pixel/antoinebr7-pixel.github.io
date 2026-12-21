import test from 'node:test';
import assert from 'node:assert/strict';
import {createBudget,lite,BudgetStop} from './editorial_budget.js';
import {editionQueue} from './editorial_selection.js';

const story=i=>({id:'news_'+i,title:'Community research project '+i,snippet:'Local residents document the changing coastline over many decades.'});
const review=({id})=>({id,theme:'science',mechanism:85,paradox:80,stakes:80,teaching:85,novelty:80,support:90,diversity:90,reason:'Local observations matter.'});
const budget=usd=>createBudget({},Date.UTC(2027,0,5),usd);
async function run(b,n,reply){
  const calls=[],selected=[];
  const ask=async({userPrompt,reportFailure})=>{
    const group=JSON.parse(userPrompt).candidates;
    calls.push(group.map(x=>x.id));
    return reply?reply(group,calls.length,reportFailure,JSON.parse(userPrompt).correctFields):{data:{reviews:group.map(review)}};
  };
  for await(const s of editionQueue(Array.from({length:n},(_,i)=>story(i)),[],[],b,1,ask)) {
    selected.push(s.id);
    break;
  }
  return {calls,selected};
}
test('30 stories use three batches of ten',async()=>{
  const {calls}=await run(budget(4),30);
  assert.deepEqual(calls.map(x=>x.length),[10,10,10]);
  assert.equal(new Set(calls.flat()).size,30);
});
test('only affordable checkpoints reach screening',async()=>{
  const b=budget(.1397);
  assert.deepEqual((await run(b,30)).calls,[]);
  b.state.pending.news_19={approved:{a:{},b:{},c:{}}};
  const result=await run(b,30);
  assert.deepEqual(result.calls,[['news_19']]);
  assert.deepEqual(result.selected,['news_19']);
});
test('screening holds preserve writing room without stopping the writer',()=>{
  const b=budget(.251);
  assert.throws(()=>b.reserve(lite,{},4000,false,{stage:'commission',storyFloor:250000,charges:[]}),BudgetStop);
  assert.equal(b.stopped,false);
  assert.equal(b.state.spent,0);
  assert.equal(typeof b.reserve(lite,{},4000,false,{stage:'writer',charges:[]}),'function');
});
test('keep valid rows and retry only invalid or omitted IDs',async()=>{
  const {calls,selected}=await run(budget(4),3,(group,n)=>{
    const rows=group.map(review);
    if(n===1){rows[1].support='high';rows.pop();}
    return {data:{reviews:rows}};
  });
  assert.deepEqual(calls[1],calls[0].slice(1));
  assert.equal(selected.length,1);
});
test('a malformed batch cannot suppress the following ten',async()=>{
  const {calls,selected}=await run(budget(4),20,(group,n,fail)=>{
    if(n<=2){fail({reason:'invalid_json'});return null;}
    return {data:{reviews:group.map(review)}};
  });
  assert.deepEqual(calls.map(x=>x.length),[10,3,10]);
  assert.ok(calls[2].includes(selected[0]));
});
test('prioritize a viable checkpoint when only one fresh draft fits',async()=>{
  const b=budget(.32);
  b.state.pending.news_1={approved:{a:{},b:{}}};
  const result=await run(b,2);
  assert.deepEqual(result.calls,[['news_1'],['news_0']]);
  assert.deepEqual(result.selected,['news_1']);
});
test('unusable reviews never qualify an article',async()=>{
  const result=await run(budget(4),3,group=>({data:{reviews:group.map(s=>({...review(s),support:101}))}}));
  assert.deepEqual(result.selected,[]);
  assert.equal(result.calls.length,2);
});
test('quoted scores survive, teaching prose receives targeted correction',async()=>{
  const result=await run(budget(4),2,(group,n,fail,fields)=>{
    const rows=group.map(review);
    if(n===1){ rows[0].teaching='85'; rows[1].teaching='very useful'; }
    else assert.deepEqual(fields[group[0].id],['teaching:non_numeric']);
    return {data:{reviews:rows}};
  });
  assert.deepEqual(result.calls[1],[result.calls[0][1]]);
  assert.equal(result.selected.length,1);
});
