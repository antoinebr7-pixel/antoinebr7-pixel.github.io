// A stable primary domain for routing only. The historical directory and
// curriculum tags can still describe the full range of each author's work.
const groups = {
  'Strategy and politics': 'niccolo_machiavelli thomas_hobbes john_locke jean_jacques_rousseau hannah_arendt alexis_de_tocqueville sun_tzu carl_von_clausewitz thomas_schelling isaiah_berlin john_rawls',
  'Psychology': 'daniel_kahneman carl_jung william_james stanley_milgram rene_girard',
  'Anthropology': 'mary_douglas marcel_mauss franz_boas bronislaw_malinowski claude_levi_strauss clifford_geertz margaret_mead',
  'Society and institutions': 'max_weber james_c_scott ibn_khaldun erving_goffman frantz_fanon michel_foucault jane_jacobs',
  'Political economy': 'john_maynard_keynes joseph_schumpeter adam_smith friedrich_hayek karl_marx albert_hirschman thomas_malthus ester_boserup',
  'Knowledge and reasoning': 'david_hume karl_popper rene_descartes ludwig_wittgenstein blaise_pascal edgar_morin',
  'Media and culture': 'marshall_mcluhan michel_serres peter_sloterdijk gilles_deleuze fyodor_dostoevsky leo_tolstoy',
  'Faith and practice': 'augustine martin_luther gautama_buddha al_ghazali ibn_rushd maimonides thomas_aquinas vyasa nagarjuna laozi',
  'Metaphysics': 'plato baruch_spinoza',
  'Ethics and freedom': 'aristotle confucius immanuel_kant friedrich_nietzsche simone_weil simone_de_beauvoir marcus_aurelius john_stuart_mill soren_kierkegaard',
};
export const domains=Object.fromEntries(Object.entries(groups).flatMap(([domain,ids])=>
  ids.split(' ').map(id=>[id,domain])));

export const structures={
  chain:['condition or incentive','reaction','consequence or bottleneck'],
  science:['established belief','observed anomaly','what people must reconsider'],
  technology:['innovation','adoption','new dependency'],
  culture:['social convention','departure from the norm','changing expectations'],
  economy:['scarcity','adaptation','who receives the gains or bears the costs'],
  everyday:['everyday habit','hidden mechanism','human consequence'],
  competing:['proposed cause','rival explanation','distinguishing consequence'],
  levels:['individual choice','institutional response','wider consequence']
};
export function preferredStructure(recent,meta={}){
  if(meta.energy) return 'economy';
  const fit={power:'chain',environment:'science',science:'science',technology:'technology',
    culture:'culture',economy:'economy',society:'everyday'}[meta.theme];
  if(fit) return fit;
  const history=recent.slice(0,19).map(s=>s.editorial?.structure);
  const gap=(k,n)=>n-history.filter(x=>x===k).length;
  return Object.entries({chain:12,competing:5,levels:3})
    .sort(([a,x],[b,y])=>gap(b,y)-gap(a,x))[0][0];
}

// Enumerate feasible completions before paying for the next draft. A backup
// must fit the open position without changing any previously approved role.
export function exposure(recent){
  const counts=new Map(Object.keys(domains).map(id=>[id,{ten:0,month:0,long:0}]));
  recent.slice(0,90).forEach((s,i)=>{
    for(const id of new Set(s.thinkerIds||[])){
      const c=counts.get(id);
      if(c){if(i<9)c.ten++;if(i<30)c.month++;c.long++;}
    }
  });
  return counts;
}
export function planTrio(pool,recent,prefix=[],used=new Set(),approved={}){
  const last=new Set(recent.slice(0,3).flatMap(s=>s.thinkerIds||[]));
  const frequency=exposure(recent);
  let best, bestScore=-Infinity;
  function extend(picks){
    if(picks.length===3){
      if(!picks.some(p=>p.human)) return;
      const score=picks.reduce((sum,p,i)=>sum+p.rank+(approved[p.id]?.position===i+1?150:0)
        -(last.has(p.id)?1000:0)-(frequency.get(p.id).ten>=2?4000:0)
        -Math.min(24,frequency.get(p.id).month*4+frequency.get(p.id).long)
        -i*p.rank*.01,0)
        + (picks.some(p=>p.underused)?18:0)
        + (picks.some(p=>p.originality>=85 && p.specificity>=80)?8:0);
      if(score>bestScore){best=picks;bestScore=score;}
      return;
    }
    for(const p of pool){
      if(used.has(p.id) || !domains[p.id] || !p.steps?.includes(picks.length+1) ||
        (picks.length<2 && p.role!=='recommended') ||
        picks.some(q=>domains[p.id]===domains[q.id] ||
          p.hook.trim().toLowerCase()===q.hook.trim().toLowerCase())) continue;
      extend([...picks,p]);
    }
  }
  extend(prefix);
  return best;
}

export const complete=s=>typeof s==='string' && !!s.trim() && !/(?:…|\.{2,}|[,;:–—-])\s*$/.test(s);
export function appliedTags(draft){
  const tags=draft?.keyConcepts;
  const prose=(' '+draft?.application+' ').toLowerCase().replaceAll('*','').replace(/[^\p{L}\d]+/gu,' ');
  if(!Array.isArray(tags)||tags.length<1||tags.length>2 ||
    !tags.every(t=>complete(t)&&/^[\p{L}\d ’'-]{2,55}$/u.test(t)&&
      prose.includes(' '+t.trim().toLowerCase().replace(/[^\p{L}\d]+/gu,' ')+' '))) return null;
  const unique=new Set(tags.map(t=>t.trim().toLowerCase()));
  return unique.size===tags.length?tags.map(t=>t.trim()):null;
}

export function directionsChecked(logic,watch){
  return ['supports','weakens'].every(direction=>logic?.tests?.some(t=>
    t.claimed===direction && t.expected===direction && t.outcome?.trim().length>=8 &&
    watch[direction].includes(t.outcome.trim()) && !watch[direction==='supports'?'weakens':'supports'].includes(t.outcome.trim())));
}
