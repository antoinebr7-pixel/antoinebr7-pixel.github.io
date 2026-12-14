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
  john_locke: {
    text: 'Where-ever law ends, tyranny begins, if the law be transgressed to another’s harm',
    work: 'Second Treatise of Government, §202',
    url: 'https://www.gutenberg.org/files/7370/7370-h/7370-h.htm',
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
    work: 'Meditations, VI.49',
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

export function StoryPassage({ selection }) {
  const candidates = [...(selection.recommended || []), selection.blindsided];
  const pick = candidates.find(person => person && Object.hasOwn(passages, person.thinkerId));
  return pick ? <SourcePassage thinker={pick} /> : null;
}

export function SourcePassage({ thinker }) {
  const passage = passages[thinker?.thinkerId || thinker?.id];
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
      <p>Only passages checked against a linked edition appear in quotation blocks. Each links to the work and identifies the passage. Atlas chooses a passage from one of the featured thinkers when one is available. The daily concept rotates through a curated list, with links to thinkers who approach it from different angles.</p>
    </main>
  );
}
