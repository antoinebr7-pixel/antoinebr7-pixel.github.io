import test from 'node:test';
import assert from 'node:assert/strict';
import {createBudget,lite,flash,BudgetStop} from '../services/editorial_budget.js';
import {usageContext,callLlmJson} from '../services/llm_client.js';
const morning=Date.parse('2026-12-18T13:00Z');
const day=86400000;
test('Full Chicago daily allowance is shared across all refreshes and rejection expires independently',()=>{
  const b=createBudget({},morning,2);
  b.reject(['id','url']);
  b.state.spent=1000000;
  const saved=JSON.parse(JSON.stringify(b.state));
  assert.ok(!createBudget(saved,morning,2).stopped);
  assert.equal(createBudget(saved,morning,2).remainingMicroUsd,1000000);
  assert.ok(!createBudget(saved,morning+12*3600000,2).stopped);
  assert.equal(createBudget(saved,morning+day,2).state.spent,0);
  assert.ok(createBudget(saved,morning+6*day,2).blocked(['url']));
  assert.ok(!createBudget(saved,morning+7*day,2).blocked(['id']));
  assert.ok(createBudget({},morning-day,2).stopped);
});
test('reasoning, search reserve, missing usage and unknown models',()=>{
  const b=createBudget({},morning,2), stats={charges:[]};
  b.reserve(flash,{},900,true,stats)({usageMetadata:{promptTokenCount:100,candidatesTokenCount:10,thoughtsTokenCount:50}});
  assert.equal(b.state.spent,14230);
  b.reserve(lite,{},100,false,stats)({});
  assert.ok(b.state.spent>14230);
  assert.throws(()=>b.reserve('unpriced',{},100,false,stats),BudgetStop);
});
test('meter debits actual reported tokens and blocks dispatch before overspend',async t=>{
  let requests=0;
  t.mock.method(globalThis,'fetch',async(_,request)=>{
    requests++;
    assert.equal(JSON.parse(request.body).model,lite);
    return Response.json({usage:{prompt_tokens:100,completion_tokens:10,total_tokens:110},choices:[{message:{content:'{"ok":true}'}}]});
  });
  const budget=createBudget({},morning,3);
  const stats={calls:0,input:0,output:0,budget,charges:[],story:'fixture',stage:'route'};
  await usageContext.run(stats,async()=>{
    const ask=()=>callLlmJson({runtimeKeys:{geminiApiKey:'fake'},systemPrompt:'test',userPrompt:'test'});
    assert.ok((await ask()).data.ok);
    assert.equal(budget.state.spent,40);
    budget.state.spent=2999999;
    await assert.rejects(ask,BudgetStop);
    assert.equal(requests,1);
  });
});
test('previously rejected stories expire seven days after the last rejection',()=>{
  const ids=['news_3013f6072643'];
  assert.ok(createBudget({},morning,2).blocked(ids));
  assert.ok(!createBudget({},morning+7*day,2).blocked(ids));
});

test('hard cap cannot be increased by an override and optional isolated test ceilings still work',()=>{
  const b=createBudget({},morning,5);
  assert.equal(b.remainingMicroUsd,4000000);
  assert.equal(createBudget({day:b.state.day,spent:2950000},morning,4).remainingMicroUsd,1050000);
  assert.equal(createBudget({},morning,3).remainingMicroUsd,3000000);
  assert.equal(createBudget({},morning,2).remainingMicroUsd,2000000);
  assert.equal(createBudget({},morning,3,300000).remainingMicroUsd,300000);
  const spent={day:b.state.day,spent:2950000};
  assert.equal(createBudget(spent,morning,3).remainingMicroUsd,50000);
});
