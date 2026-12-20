// Keep the reporting separate from proposed interpretations. Passage numbers
// come from the same source excerpts used by the independent essay critic.
const concise=s=>typeof s==='string' && s.trim().length>0 && s.length<=500;
export function groundedBrief(raw,passages){
  const ids=new Set(passages.map(p=>p.id));
  if(!['change','mechanism','widerMeaning','uncertainty','cannotConclude'].every(k=>concise(raw?.[k])) ||
     !Array.isArray(raw.facts) || !raw.facts.length || raw.facts.length>5) return null;
  const anchored=f=>concise(f?.statement) && ids.has(f.passageId);
  if(!raw.facts.every(anchored)) return null;
  const study=raw.study;
  if(study!==null && (!study || !['conditions','result','conclusion'].every(k=>concise(study[k])) ||
      !Array.isArray(study.passageIds) || !study.passageIds.length || !study.passageIds.every(id=>ids.has(id)))) return null;
  const {change,mechanism,widerMeaning,uncertainty,cannotConclude}=raw;
  return {change,mechanism,widerMeaning,uncertainty,cannotConclude,
    facts:raw.facts.map(({statement,passageId})=>({statement,passageId})),
    study:study && {conditions:study.conditions,result:study.result,conclusion:study.conclusion,passageIds:study.passageIds}};
}

export async function prepareBrief(title,passages,ask){
  if(!passages.length) return null;
  for(let n=0;n<2;n++){
    const record=groundedBrief(await ask('brief',{title,passages,
      repair:n?'Use only the supplied numeric passage IDs. Include every required field.':undefined}),passages);
    if(record) return record;
  }
  return null;
}
