import { selectPassage } from '../passages.js';
import React from 'react';

export const concepts = [
  ['Duty', 'What do we owe others when the outcome is uncertain?', ['vyasa','immanuel_kant','thomas_aquinas','maimonides']],
  ['Desire', 'How do our attachments shape our judgment?', ['gautama_buddha','augustine','al_ghazali','rene_girard']],
  ['Power', 'Who can make a decision stick, and whose cooperation do they need?', ['james_c_scott', 'stanley_milgram', 'thomas_schelling', 'sun_tzu', 'carl_von_clausewitz', 'michel_foucault', 'niccolo_machiavelli', 'hannah_arendt', 'max_weber']],
  ['Imitation', 'We learn what to want by watching others. A model can become a rival.', ['rene_girard', 'aristotle', 'margaret_mead']],
  ['Decline', 'A group can lose the habits of cooperation that once made it powerful.', ['ibn_khaldun', 'niccolo_machiavelli', 'frantz_fanon']],
  ['Freedom', 'Which choices can people actually make under the conditions they inherit?', ['soren_kierkegaard', 'augustine', 'simone_de_beauvoir', 'john_stuart_mill', 'john_locke', 'karl_marx']],
  ['Legitimacy', 'Why do people accept a decision even when they lose?', ['alexis_de_tocqueville', 'john_rawls', 'max_weber', 'thomas_hobbes', 'jean_jacques_rousseau']],
  ['Evidence', 'What observation would give us a reason to change our minds?', ['ibn_rushd','daniel_kahneman', 'karl_popper', 'david_hume', 'rene_descartes', 'franz_boas']],
  ['Scarcity', 'When does pressure on resources encourage invention?', ['thomas_malthus', 'ester_boserup', 'adam_smith', 'jane_jacobs']],
  ['Attention', 'Which features of a message determine what reaches us?', ['william_james', 'marshall_mcluhan', 'michel_serres']],
  ['Identity', 'What makes the self seem stable across changes?', ['nagarjuna', 'carl_jung', 'david_hume']],
  ['Ritual', 'Repeated public acts can turn private beliefs into shared obligations.', ['mary_douglas', 'marcel_mauss', 'bronislaw_malinowski', 'clifford_geertz', 'confucius']],
];

export function Debate({ selection }) {
  const v2 = ['v2','v3'].includes(selection.editorialVersion);
  const { disagreement, counterevidence, historicalParallel, investmentThesis: note } = selection;
  const economicNote = note?.thesis && note.watch && note.breaks ? note : null;
  const hasWatch = selection.watch || counterevidence || economicNote;
  if (!disagreement && !hasWatch && !historicalParallel && !selection.sharedBlindSpot) return null;
  return (
    <section className="debate" aria-label="Compare the interpretations">
      {selection.editorialVersion !== 'v3' && disagreement && <><h2>In dialogue</h2><p>{disagreement}</p></>}
      {hasWatch && <details open={v2 || !!economicNote || undefined}><summary>Developments to watch</summary>{
        selection.watch ? <>
          <p><strong>Would support</strong> · {selection.watch.supports}</p>
          <p><strong>Would weaken</strong> · {selection.watch.weakens}</p>
        </> : counterevidence && <p>{counterevidence}</p>}
        {economicNote && <p>{economicNote.thesis} {economicNote.watch} {economicNote.breaks}</p>}
      </details>}
      {v2 && selection.sharedBlindSpot && <details open><summary>Shared blind spot</summary><p>{selection.sharedBlindSpot}</p></details>}
      {historicalParallel && <details><summary>Historical parallel</summary><p>{historicalParallel} {selection.parallelUrl?.startsWith("https://") && <a href={selection.parallelUrl} target="_blank" rel="noreferrer">Source</a>}</p></details>}
    </section>
  );
}

export function SourcePassage({ thinker, reading }) {
  const passage = selectPassage(thinker?.thinkerId || thinker?.id, reading);
  if (!passage) return null;
  return (
    <blockquote className="editorial-quote">
      <p className="editorial-quote-text">“{passage.text}”</p>
      <footer className="editorial-quote-source">
        {thinker.name} · <a href={passage.url} target="_blank" rel="noreferrer">{passage.work}, {passage.chapter}</a>
      </footer>
    </blockquote>
  );
}

export function Methodology({ onBack }) {
  return (
    <main className="methodology">
      <button className="text-btn" onClick={onBack}>← Headlines</button>
      <h1>How Royalhare works</h1>
      <h2>What happened?</h2>
      <p>Royalhare collects headlines from publisher feeds and groups similar stories. Its editorial desk favors consequential developments, lasting changes, and genuine questions about human life and institutions over routine updates or sensational headlines. It may use an article excerpt, web search or related coverage for context. Sometimes only a headline and introduction are available. The source link leads to the publisher.</p>
      <h2>Why these thinkers?</h2>
      <p>An AI model compares the story with ideas from the Royalhare directory. For new editions it selects three different fields, including one perspective on everyday consequences. The essays trace a chain of events, compare rival explanations or connect individual choices to wider effects. If the model is unavailable, the live reader can use a simpler rule-based selection.</p>
      <h2>Where does interpretation begin?</h2>
      <p>Royalhare uses AI to draft summaries and essays. A second AI pass checks the argument against the supplied reporting and thinker profile, considers a rival reading and edits the draft. For new editions, the critic can request a rewrite or reject an interpretation. Comparisons follow the finished essays. A modern parallel appears only with a supporting source. AI cannot independently verify every fact. Archive essays were revised separately using saved story summaries and drafts. The comparisons are editorial readings of the thinkers’ work. They can be mistaken. The questions about evidence ask how a particular reading might fail. Historical parallels highlight one similarity and where it ends.</p>
      <h2>How do we choose developments to watch?</h2>
      <p>We look for events that could strengthen or weaken an interpretation. Where the reporting supports it, we also ask who might face a shortage, depend on a new supplier, gain bargaining power or find a new opportunity. We describe what would support that possibility and what would cast doubt on it. These observations play no role in story selection and carry no trading recommendations.</p>
      <h2>How are quotations checked?</h2>
      <p>Only passages checked against a linked edition appear in quotation blocks. Each links to the work and identifies the passage. A quotation may be a short excerpt. Royalhare uses editorial selections or matches concepts in the interpretation with passages by the same thinker, favoring the work discussed. A related work is identified in the citation. The daily concept rotates through a curated list, with links to thinkers who approach it from different angles.</p>
    </main>
  );
}
