import { createHash } from 'node:crypto';
import config from '../config/editorial_budget.json' with { type: 'json' };

export const lite = 'gemini-3.1-flash-lite';
export const flash = 'gemini-3-flash-preview';
// Microdollars per token. Recheck against Google standard pricing when changing models.
const rates = { [lite]: [.25,1.5], [flash]: [.5,3], 'gemini-4-carbon': [4,20] };
export class BudgetStop extends Error {}
const digest = key => createHash('sha256').update(key).digest('hex');

export function createBudget(previous={}, now=Date.now(), usd=process.env.ATLAS_DAILY_USD ?? config.dailyUsd, runCeiling=Infinity) {
  const day = new Intl.DateTimeFormat('en-CA',{timeZone:config.timeZone}).format(now);
  const configuredLimit = Math.floor(Number(usd)*1e6);
  const limit = Math.min(configuredLimit, Math.floor(config.dailyUsd*1e6));
  const initial = Object.fromEntries(Object.entries(config.initialRejections ?? {})
    .map(([id,when])=>[digest(id),Date.parse(when)+7*86400000]));
  const state = {
    pending: Object.fromEntries(Object.entries(previous.pending ?? {}).filter(([,item])=>item.expires>now)),
    day, spent: previous.day===day ? previous.spent : 0,
    rejected: Object.fromEntries(Object.entries(previous.rejected ?? initial).filter(([,until])=>until>now))
  };
  if (!Number.isSafeInteger(configuredLimit) || configuredLimit<0 || !Number.isSafeInteger(limit) || limit<0 || !Number.isSafeInteger(state.spent) || state.spent<0)
    throw Error('Invalid Atlas budget or charge history');
  // One daily allowance, shared across scheduled and manual runs; reset at
  // Chicago midnight. Only explicit isolated test runs may set runCeiling.
  const available = day < config.resumeOn ? 0 : Math.min(limit, state.spent + runCeiling);
  // Report planning shares without locking money in separate allowances.
  const runCharges=[];
  return {
    state,
    spendingReport(){
      const targetPct={discovery:10,matching:15,writing:50,review:25};
      const microUsd={discovery:0,matching:0,writing:0,review:0};
      for(const {stage,microUsd:cost} of runCharges){
        const group=['grounding','commission'].includes(stage)?'discovery':
          ['questions','route','replacement'].includes(stage)?'matching':
          ['writer','comparison'].includes(stage)?'writing':'review';
        microUsd[group]+=cost;
      }
      return {targetPct,microUsd};
    },
    stopped: state.spent>=available,
    get remainingMicroUsd() { return Math.max(0, available-state.spent); },
    blocked(keys) { return keys.some(k=>state.rejected[digest(k)]>now); },
    reject(keys) { for(const k of keys) state.rejected[digest(k)]=now+7*86400000; },
    reserve(model,body,maxTokens,search,stats) {
      const rate = Object.hasOwn(rates,model) && rates[model];
      if (!rate || this.stopped) throw new BudgetStop('Unpriced model or exhausted budget');
      const [inRate,outRate]=rate;
      // Reserve conservatively. Failed transports and missing usage retain the reserve.
      const tool = search ? 14000 : 0;
      const estimate = Math.ceil((Buffer.byteLength(JSON.stringify(body))+256)*inRate + maxTokens*outRate + tool);
      // A screening hold must never consume the writing allowance or stop drafting.
      if(stats?.stage==='commission' && stats.storyFloor>0 && estimate+stats.storyFloor>this.remainingMicroUsd)
        throw new BudgetStop('Preserving story allowance');
      if (!Number.isSafeInteger(estimate) || estimate+state.spent>available) {
        this.stopped=true;
        throw new BudgetStop('Insufficient remaining allowance');
      }
      state.spent+=estimate;
      const event={story:stats.story,stage:stats.stage,model,microUsd:estimate,status:'reserved'};
      stats.charges.push(event);
      runCharges.push(event);
      return data=>{
        const u=data.usage, n=data.usageMetadata;
        const input=u?.prompt_tokens ?? n?.promptTokenCount;
        const output=u?.completion_tokens ?? (n && (n.candidatesTokenCount ?? 0)+(n.thoughtsTokenCount ?? 0));
        const total=u?.total_tokens ?? n?.totalTokenCount;
        if(!Number.isSafeInteger(input) || !Number.isSafeInteger(output) || input<=0 || output<0) return;
        const billedOutput=Math.max(output,(total ?? 0)-input);
        const cost=Math.ceil(input*inRate+billedOutput*outRate+tool);
        if (!Number.isSafeInteger(cost)) return;
        state.spent+=cost-estimate;
        this.stopped=state.spent>=available;
        Object.assign(event,{cached:u?.prompt_tokens_details?.cached_tokens ?? n?.cachedContentTokenCount ?? 0,input,output:billedOutput,microUsd:cost,status:'estimated'});
      };
    }
  };
}
