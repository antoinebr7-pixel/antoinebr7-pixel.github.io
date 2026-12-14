import React from 'react';

export const concepts = [
  ['Power', 'Who can make a decision stick, and whose cooperation do they need?', ['michel_foucault', 'niccolo_machiavelli', 'hannah_arendt', 'max_weber']],
  ['Imitation', 'We learn what to want by watching others. A model can become a rival.', ['rene_girard', 'aristotle', 'margaret_mead']],
  ['Decline', 'A group can lose the habits of cooperation that once made it powerful.', ['ibn_khaldun', 'niccolo_machiavelli', 'frantz_fanon']],
  ['Freedom', 'Which choices can people actually make under the conditions they inherit?', ['simone_de_beauvoir', 'john_stuart_mill', 'john_locke', 'karl_marx']],
  ['Legitimacy', 'Why do people accept a decision even when they lose?', ['john_rawls', 'max_weber', 'thomas_hobbes', 'jean_jacques_rousseau']],
  ['Evidence', 'What observation would give us a reason to change our minds?', ['karl_popper', 'david_hume', 'rene_descartes', 'franz_boas']],
  ['Ritual', 'Repeated public acts can turn private beliefs into shared obligations.', ['bronislaw_malinowski', 'clifford_geertz', 'confucius']],
];

export function DailyConcept({ onExplore }) {
  const day = Math.floor(Date.now() / 86400000);
  const [name, description] = concepts[day % concepts.length];
  return (
    <button className="daily-concept" onClick={() => onExplore(name)}>
      <span className="micro-label">Concept of the day</span>
      <strong>{name} →</strong>
      {description}
    </button>
  );
}

export function Debate({ selection }) {
  const { disagreement, counterevidence, historicalParallel } = selection;
  if (!disagreement && !counterevidence && !historicalParallel) return null;
  return (
    <section className="debate" aria-label="Compare the interpretations">
      {disagreement && <><h2>Where do they disagree?</h2><p>{disagreement}</p></>}
      {counterevidence && <details><summary>What would prove them wrong?</summary><p>{counterevidence}</p></details>}
      {historicalParallel && <details><summary>Historical parallel</summary><p>{historicalParallel} {selection.parallelUrl?.startsWith("https://") && <a href={selection.parallelUrl} target="_blank" rel="noreferrer">Source</a>}</p></details>}
    </section>
  );
}

// Only transcribed passages with an edition and a locator can appear as quotations.
const passages = {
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

export function SourcePassage({ thinker }) {
  const passage = passages[thinker?.id];
  if (!passage) return null;
  return (
    <blockquote className="editorial-quote">
      <p className="editorial-quote-text">“{passage.text}”</p>
      <footer className="editorial-quote-source">
        {thinker.name} · <a href={passage.url} target="_blank" rel="noreferrer">{passage.work}</a>
      </footer>
    </blockquote>
  );
}

export function Methodology({ onBack }) {
  return (
    <main className="methodology">
      <button className="text-btn" onClick={onBack}>← Headlines</button>
      <h1>How Atlas works</h1>
      <h2>What happened?</h2>
      <p>Atlas collects headlines from publisher feeds and groups similar stories. It may use an article excerpt, web search or related coverage for context. Sometimes only a headline and introduction are available. The source link leads to the publisher.</p>
      <h2>Why these thinkers?</h2>
      <p>An AI model compares the story with ideas from the Atlas directory. It picks two thinkers whose ideas help explain the event and a third whose assumptions the event challenges. If the model is unavailable, the live reader can use a simpler rule-based selection.</p>
      <h2>Where does interpretation begin?</h2>
      <p>Atlas uses AI to draft summaries and essays. The comparisons are editorial readings of the thinkers’ work. They can be mistaken. The questions about evidence ask how a particular reading might fail. Historical parallels highlight one similarity and where it ends.</p>
      <h2>How are quotations checked?</h2>
      <p>Only passages checked against a linked edition appear in quotation blocks. Each gives the work and chapter. The daily concept rotates through a curated list, with links to thinkers who approach it from different angles.</p>
    </main>
  );
}
