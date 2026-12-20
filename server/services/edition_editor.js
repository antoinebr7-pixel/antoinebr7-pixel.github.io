import {complete} from './editorial_v3.js';

const line=(s,max=240)=>typeof s==='string' && s.trim().length>=8 && s.length<=max &&
  complete(s) && !/[\r\n<>]|https?:|www\./i.test(s);
const compact=s=>s.replace(/\s+/g,' ').trim();
const promotional=/\$|\b(?:buy|sell|(?:short|long) (?:position|trade|shares)|ticker|price target|stock pick|bullish|bearish|guaranteed|upside|portfolio allocation|invest in|outperform|multibagger)\b|\d+\s*%/i;

// This is a hypothesis about a business, never a criterion for picking news.
// Keep the supporting source span private and drop malformed optional notes.
function validateNote(candidate,source){
  const keys=['thesis','watch','breaks'];
  if(!line(candidate?.evidence,350) || candidate.evidence.trim().length<24 ||
    ![source.articleExcerpt,source.factBrief].some(x=>x && compact(x).includes(compact(candidate.evidence)))) return {reason:'unmatched_evidence'};
  const values=keys.map(k=>candidate[k]);
  if(!values.every(v=>line(v) && /[.!?]$/.test(v)) || values.join(' ').trim().split(/\s+/).length>80)
    return {reason:'invalid_copy'};
  if(values.some(v=>promotional.test(v))) return {reason:'promotional_language'};
  if(!/\b(if|could|may|might|would)\b/i.test(values[0])) return {reason:'unconditional_claim'};
  if(new Set(values.map(v=>compact(v).toLowerCase())).size!==3) return {reason:'duplicate_tests'};
  return {note:Object.fromEntries(keys.map(k=>[k,compact(candidate[k])]))};
}

export function marketNote(candidate,source){
  return validateNote(candidate,source).note ?? null;
}

const levels=['first','second','third'];
const writerReasons=['no_economic_link','weak_evidence','speculative_chain','untestable'];
const editorReasons=['unsupported_premise','speculative_chain','untestable','promotional_language'];

// Only fixed labels go to the log. Neither rejected hypotheses nor evidence
// excerpts are part of the reader-facing bundle.
export function screenInvestment(scan,candidate,source){
  if(!levels.every(k=>line(scan?.[k],360)) ||
     new Set(levels.map(k=>compact(scan[k]).toLowerCase())).size!==3)
    return {stage:'writer',reason:'incomplete_scan'};
  if(scan.selected==='none' && candidate===null)
    return {stage:'writer',reason:writerReasons.includes(scan.reason)?scan.reason:'unspecified_omission'};
  if(!levels.includes(scan.selected) || !candidate) return {stage:'writer',reason:'missing_or_inconsistent_thesis'};
  const checked=validateNote(candidate,source);
  if(!checked.note) return {stage:'validation',level:scan.selected,reason:checked.reason};
  return {stage:'candidate',level:scan.selected,note:checked.note,
    effects:Object.fromEntries(levels.map(k=>[k,compact(scan[k])]))};
}

export const editorPrompt=`You are Royalhare's independent final editor. Compare the entire finished edition item with the supplied reporting, verified excerpts and thinkers. Read it as a single article. Return JSON:
{insight,weakestId,missedDetail,overstatement,takeaway,checks:{facts,fit,distinct,logic},thesisPass,thesisReason,reviseIds:[],removeBlindSpot:boolean,advice,englishTitle,newsSummary}.
Give five short concrete answers: central transferable insight, weakest exact thinker ID even when good, omission that changes the meaning or "none", unsupported specificity or "none", and what readers will remember tomorrow. All checks are booleans, true means satisfactory.
facts: Does the title and summary identify what actually changed? Reject unsupported claims, missing attribution, forecasts stated as facts and assigning aggregate numbers to named people or businesses. Distinguish free software from free operation. Check storyBrief against original reporting, particularly comparison groups, what listeners or participants knew, and before versus after observations. Never equate knowing with being unaware. Only require details whose omission changes the meaning. Never treat inferred motives as reported facts.
fit: Each essay must apply the thinker's actual mechanism and use a relevant excerpt. A shared metaphor alone fails. A blindsided role requires a genuine challenged assumption after a fair defense. 
distinct: The reader should grasp a broader change and why it matters. Reject substantial repeated recaps or three parallel essays. Ensure at least one concrete everyday consequence, using a reported human example where available. 
logic: Check the card summaries, dialogue, blind spot and both future tests against the essays. For each test identify the specific hypothesis, prediction and rival. Fail if support actually favors the rival, or a weakening test merely confirms the original prediction.
Request changes only for material issues. If any check fails, give specific short advice and list ONLY exact IDs whose essay text needs rewriting in reviseIds. Leave it empty for comparison, cards, watch or summary problems. Supply a corrected factual English headline or a complete two-sentence summary only when needed, otherwise null. Never introduce outside facts. If an alleged blind spot is a normal prediction, set removeBlindSpot=true and include that thinker in reviseIds.
Review the selected level against the three private economic effects. The starting premise must come from reporting. Accept indirect consequences beyond the source only as explicitly conditional, plausible links. Reject unsupported leaps or implied commitments. If a proposed thesis fails, set thesisReason to unsupported_premise, speculative_chain, untestable or promotional_language. Otherwise use null. Independently set thesisPass true ONLY if the optional investmentThesis identifies a concrete change grounded in the reporting, explains who might be affected and why through emerging scarcity, infrastructure dependencies, shifting bargaining power, disruption of established industries or overlooked commercial opportunities, and names a measurable confirmation and a distinct reason it could fail. Temporary effects and widely shared benefits qualify. Never require a durable advantage, exclusive control or persistent profits. Require plain English and an insight distinct from the two existing watch sentences. Reject generic trends, securities, recommendations, invented figures or predictions of returns. Absence or failure of a thesis never fails the article.`;

const sentences=new Intl.Segmenter('en',{granularity:'sentence'});
export function assessEditor(review,ids){
  if(!ids.includes(review?.weakestId) ||
    !['insight','missedDetail','overstatement','takeaway'].every(k=>typeof review[k]==='string' && review[k].trim()) ||
    !['facts','fit','distinct','logic'].every(k=>typeof review.checks?.[k]==='boolean') ||
    !Array.isArray(review.reviseIds) || !review.reviseIds.every(id=>ids.includes(id))) return null;
  const failed=['facts','fit','distinct','logic'].filter(k=>!review.checks[k]);
  if(!failed.length && !review.reviseIds.length && review.removeBlindSpot!==true) return {pass:true,thesisPass:review.thesisPass===true,
    thesisReason:editorReasons.includes(review.thesisReason)?review.thesisReason:
      review.thesisPass===false?'unspecified_rejection':'missing_verdict'};
  if(!line(review.advice,1600) && !(typeof review.advice==='string' && line(compact(review.advice),1600))) return null;
  const fix={pass:false,removeBlindSpot:review.removeBlindSpot===true,failed,ids:[...new Set(review.reviseIds)],advice:compact(review.advice)};
  if(line(review.englishTitle,180)) fix.englishTitle=review.englishTitle.trim();
  if(line(review.newsSummary,600) && [...sentences.segment(review.newsSummary.trim())].length===2 &&
     /[.!?]$/.test(review.newsSummary.trim())) fix.newsSummary=review.newsSummary.trim();
  return fix;
}

// One targeted revision. A missing verdict can never publish a draft.
// A checkpoint retains only the instructions required for a later retry.
export async function editStory(build,ask,source,checkpoint,trace){
  for(let round=1;round<=2;round++){
    const result=await build();
    if(!result) return null;
    const {selection,readings,investment}=result;
    const economicReview=investment?.effects ? {level:investment.level,effects:investment.effects} : undefined;
    const essays=Object.values(readings);
    const ids=essays.map(e=>e.thinkerId);
    let verdict;
    for(let attempt=0;attempt<2 && !verdict;attempt++){
      const review=await ask('editor',{source,selection,essays,economicReview,previousAdvice:checkpoint.edit?.advice});
      // A request to remove a role that was never assigned is a no-op.
      verdict=assessEditor(review && !selection.blindsided?.thinkerId
        ? {...review,removeBlindSpot:false} : review,ids);
    }
    if(!verdict){trace({stage:'editor',reason:'invalid_review'});return null;}
    if(verdict.pass){
      const proposed=!!selection.investmentThesis;
      if(!verdict.thesisPass) delete selection.investmentThesis;
      trace({stage:'investment',round,level:investment?.level,
        outcome:selection.investmentThesis?'published':'omitted',
        decisionBy:proposed?'editor':investment?.stage??'writer',
        reason:selection.investmentThesis?undefined:proposed?verdict.thesisReason:investment?.reason??'missing_scan'});
      delete checkpoint.edit;
      trace({stage:'editor',round,approved:true,thesis:!!selection.investmentThesis});
      return {selection,readings};
    }
    trace({stage:'editor',round,reason:'revise',checks:verdict.failed,ids:verdict.ids});
    const blind=selection.blindsided?.thinkerId;
    if(blind && verdict.removeBlindSpot){
      for(const p of checkpoint.pool) if(p.id===blind) p.role='recommended';
      if(!verdict.ids.includes(blind)) verdict.ids.push(blind);
    }
    checkpoint.edit=verdict;
    for(const id of verdict.ids) delete checkpoint.approved[id];
    for(const key of ['englishTitle','newsSummary']) if(verdict[key]) checkpoint.route[key]=verdict[key];
  }
  trace({stage:'editor',reason:'withheld'});
  return null;
}
