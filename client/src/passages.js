import studyPassages from './studyPassages.js';
import quotations from './quotations.js';
// Only transcribed passages with an edition and a locator can appear as quotations.
export const passages = {
  john_locke: {
    text: 'Where-ever law ends, tyranny begins, if the law be transgressed to another’s harm',
    work: 'Second Treatise of Government, §202',
    url: 'https://www.gutenberg.org/files/7370/7370-h/7370-h.htm',
  },
  baruch_spinoza: {
    text: 'Everything, in so far as it is in itself, endeavours to persist in its own being.',
    work: 'Ethics, Part III, proposition 6 (trans. Elwes)',
    url: 'https://www.gutenberg.org/files/3800/3800-h/3800-h.htm',
  },
  rene_descartes: {
    text: 'Good sense is, of all things among men, the most equally distributed',
    work: 'Discourse on Method, I',
    url: 'https://www.gutenberg.org/files/59/59-h/59-h.htm',
  },
  laozi: {
    text: 'Governing a great nation is like cooking a small fish.',
    work: 'Dao De Jing, 60',
    url: 'https://www.gutenberg.org/files/49965/49965-h/49965-h.htm',
  },
  ludwig_wittgenstein: {
    text: 'The limits of my language mean the limits of my world.',
    work: 'Tractatus Logico-Philosophicus, 5.6',
    url: 'https://www.gutenberg.org/files/5740/5740-pdf.pdf#page=76',
  },
  bronislaw_malinowski: {
    text: 'In each culture, the values are slightly different',
    work: 'Argonauts of the Western Pacific, introduction',
    url: 'https://www.gutenberg.org/files/55822/55822-h/55822-h.htm',
  },
  friedrich_nietzsche: {
    text: 'He who fights with monsters should be careful lest he thereby become a monster.',
    work: 'Beyond Good and Evil, §146',
    url: 'https://www.gutenberg.org/cache/epub/4363/pg4363-images.html',
  },
  niccolo_machiavelli: {
    text: 'Every one sees what you appear to be, few really know what you are',
    work: 'The Prince, XVIII',
    url: 'https://www.gutenberg.org/files/1232/1232-h/1232-h.htm',
  },
  confucius: {
    text: 'If names be not correct, language is not in accordance with the truth of things.',
    work: 'Analects, XIII.3',
    url: 'https://www.gutenberg.org/cache/epub/3330/pg3330.html',
  },
  marcus_aurelius: {
    text: 'That which is not good for the bee-hive, cannot be good for the bee.',
    work: 'Meditations, Book VI, §49 in this edition',
    url: 'https://www.gutenberg.org/files/2680/2680-h/2680-h.htm',
  },
  immanuel_kant: {
    text: 'in every case as an end withal, never as means only',
    work: 'Fundamental Principles of the Metaphysic of Morals, II',
    url: 'https://www.gutenberg.org/files/5682/5682-h/5682-h.htm',
  },
  karl_marx: {
    text: 'Men make their own history, but they do not make it as they please',
    work: 'The Eighteenth Brumaire of Louis Napoleon, I',
    url: 'https://www.marxists.org/archive/marx/works/subject/hist-mat/18-brum/ch01.htm',
  },
  aristotle: {
    text: 'Imitation is natural to man from childhood',
    work: 'Poetics, IV',
    url: 'https://www.gutenberg.org/cache/epub/6763/pg6763-images.html',
  },
  ibn_khaldun: {
    text: 'The goal to which group feeling leads is royal authority.',
    work: 'The Muqaddimah, II.16',
    url: 'https://www.muslimphilosophy.com/ik/Muqaddimah/Chapter2/Ch_2_16.htm',
  },
  rene_girard: {
    text: 'Mimetic rivalry produces effects out of all proportion to the matter at hand',
    work: 'Introduction to the Grasset collection, on mimetic rivalry',
    url: 'https://violenceandreligion.com/wp-content/uploads/2026/02/Girard-intro-to-one-volume.pdf#page=4',
  },
  john_stuart_mill: {
    text: 'His own good, either physical or moral, is not a sufficient warrant.',
    work: 'On Liberty, chapter I',
    url: 'https://www.gutenberg.org/files/34901/34901-h/34901-h.htm',
  },
  thomas_hobbes: {
    text: 'And Covenants, without the Sword, are but Words, and of no strength to secure a man at all.',
    work: 'Leviathan, chapter XVII',
    url: 'https://www.gutenberg.org/files/3207/3207-h/3207-h.htm',
  },
};

export const lastMan = {
  text: 'We have discovered happiness',
  work: 'Thus Spoke Zarathustra, Prologue §5 · the last men speaking',
  url: 'https://www.gutenberg.org/files/1998/1998-h/1998-h.htm',
};

const tags = {
  john_locke:'law tyranny rights', baruch_spinoza:'conatus persistence survival',
  rene_descartes:'reason judgment', laozi:'government restraint intervention',
  ludwig_wittgenstein:'language limits world', bronislaw_malinowski:'culture value exchange',
  friedrich_nietzsche:'transformation monsters conflict', niccolo_machiavelli:'appearance deception reputation',
  confucius:'rectification names truth language', marcus_aurelius:'common good community',
  immanuel_kant:'dignity autonomy means ends', karl_marx:'agency history conditions',
  aristotle:'imitation learning', ibn_khaldun:'asabiyyah solidarity authority',
  rene_girard:'mimetic rivalry escalation', john_stuart_mill:'harm liberty paternalism',
  thomas_hobbes:'covenants enforcement sovereignty'
};
function legacy(p,key,concepts) {
  const [work,...rest]=p.work.split(', ');
  return {...p,key,work,chapter:rest.join(', '),concepts:concepts.split(' ')};
}
export function candidatesFor(id) {
  if (!Object.hasOwn(quotations,id)) return [];
  const list=[...quotations[id]];
  if(id==='thomas_aquinas') list.push(
    {key:'lawConscience',work:'Summa Theologiae',chapter:'I–II, q. 96, art. 4',
      text:'If they be just, they have the power of binding in conscience',
      concepts:['law','conscience','common good','authority'],url:'https://www.newadvent.org/summa/2096.htm#article4'},
    {key:'truthIntention',work:'Summa Theologiae',chapter:'II–II, q. 110, art. 1',
      text:'the will to tell a falsehood, and finally the intention to deceive',
      concepts:['truth','lying','intention','deception'],url:'https://www.newadvent.org/summa/3110.htm#article1'}
  );
  if (passages[id]) list.push(legacy(passages[id],'primary',tags[id]));
  if (id==='friedrich_nietzsche') list.push(legacy(lastMan,'lastMan','comfort complacency happiness'));
  return [...list,...(studyPassages[id] || [])];
}

const aliases = {
  'groundwork of the metaphysics of morals':'fundamental principles of the metaphysic of morals',
  'groundwork for the metaphysics of morals':'fundamental principles of the metaphysic of morals',
  'tao te ching':'dao de jing', 'das kapital':'capital',
  'thus spake zarathustra':'thus spoke zarathustra',
  'discourse on the method':'discourse on method',
  'an inquiry into the nature and causes of the wealth of nations':'wealth of nations',
};
function title(s) {
  const name=s.toLowerCase().replace(/[*_]/g,'').split(/[:(]|, (?:book|chapter|part|vol\.|§)/)[0].trim().replace(/^the /,'');
  return Object.hasOwn(aliases,name)?aliases[name]:name;
}
function cited(p,works) {
  return Array.isArray(works) && works.some(w=>typeof w==='string' && title(w)===title(p.work));
}
export function passageFor(id,key,works) {
  return candidatesFor(id).find(p=>p.key===key && cited(p,works)) || null;
}

function terms(value) {
  return String(value).normalize('NFD').toLowerCase().replace(/\p{M}/gu,'')
    .match(/[a-z]{3,}/g)?.map(t=>t.replace(/(?:ing|ies|ed|es|s)$/,'')) || [];
}
// Score only transcribed excerpts. Keep the archive immutable, including older omissions.
export function selectPassage(id,reading) {
  if (!reading || (reading.thinkerId && reading.thinkerId!==id)) return null;
  const works=reading.textsReferenced;
  const chosen=passageFor(id,reading.passageKey,works);
  // An absent editorial choice must stay absent. Only legacy entries use automatic matching.
  if (['v2','v3'].includes(reading.editorialVersion) || reading.passageKey===null)
    return chosen && chosen.text.trim().split(/\s+/).length>=6 ? chosen : null;
  if (chosen) return chosen;
  const focus=new Set(terms([reading.headline,reading.stickyNote]));
  const body=new Set(terms(reading.reading));
  let best=null, high=-Infinity;
  for (const p of candidatesFor(id)) {
    if (p.key.startsWith("study")) continue; // Preserve legacy automatic quotation choices.
    const length=p.text.split(/\s+/).length;
    let score=(cited(p,works)?4:0)+Math.min(length,12)/4-(length<4?10:length<6?5:0);
    for (const t of new Set(terms(p.concepts))) {
      score+=focus.has(t)?6:body.has(t)?2:0;
    }
    if (score>high) { high=score; best=p; }
  }
  return best;
}
