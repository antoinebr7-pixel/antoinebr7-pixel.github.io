import React, { useEffect } from 'react';

// These are overlapping reading paths, not exclusive identities.
const paths = [
  ['Stoicism', 'What remains in our hands when events escape our control?', 'marcus_aurelius'],
  ['Confucianism', 'What do we owe one another in the roles we play?', 'confucius'],
  ['Daoism (Taoism)', 'When does trying harder make matters worse?', 'laozi'],
  ['Liberalism', 'Where should the freedom of one person meet the rights of another?', 'john_locke john_stuart_mill john_rawls'],
  ['Marxism', 'Who owns the tools, and who benefits from the work?', 'karl_marx'],
  ['Existentialism', 'How much freedom do we have to make a life of our own?', 'simone_de_beauvoir'],
  ['Virtue ethics', 'What kind of person do our everyday habits make us?', 'aristotle plato confucius'],
  ['Social contract theory', 'What makes a rule worth accepting, even when we lose?', 'thomas_hobbes john_locke jean_jacques_rousseau john_rawls'],
  ['Political realism', 'What can leaders afford to do to keep power?', 'niccolo_machiavelli thomas_hobbes'],
  ['Mimetic theory', 'How do rivals come to want the same thing?', 'rene_girard'],
  ['Empiricism', 'How far can experience take us in predicting what comes next?', 'david_hume john_locke'],
  ['Rationalism', 'What can we establish by reasoning alone?', 'rene_descartes baruch_spinoza'],
  ['Kantian ethics', 'Could everyone live by the rule behind this choice?', 'immanuel_kant'],
  ['Utilitarianism', 'Whose well-being counts when we weigh the consequences?', 'john_stuart_mill'],
  ['Critical rationalism', 'What evidence would change our minds?', 'karl_popper'],
  ['Philosophy of language', 'How do the words we use shape the problem we see?', 'ludwig_wittgenstein'],
  ['Genealogy', 'How did these values come to seem natural?', 'friedrich_nietzsche michel_foucault'],
  ['Post-structuralism', 'Who gets to define what counts as normal?', 'michel_foucault gilles_deleuze'],
  ['Anticolonial thought', 'How does colonial rule shape a person’s sense of self?', 'frantz_fanon'],
  ['Historical sociology', 'What holds institutions together as generations change?', 'ibn_khaldun max_weber'],
  ['Cultural anthropology', 'Which familiar customs would seem strange to an outsider?', 'margaret_mead franz_boas bronislaw_malinowski clifford_geertz claude_levi_strauss james_c_scott mary_douglas marcel_mauss'],
  ['Political thought', 'What makes it possible to act together in public?', 'hannah_arendt simone_weil jean_jacques_rousseau alexis_de_tocqueville'],
  ['Critiques of modernity', 'What do we lose when we call a change progress?', 'friedrich_nietzsche peter_sloterdijk simone_weil'],
  ['Population and resources', 'Does scarcity lead to hardship or invention?', 'thomas_malthus ester_boserup'],
  ['Political economy', 'How does specialization change a community?', 'adam_smith jane_jacobs karl_marx'],
  ['Strategic thought', 'How does an opponent’s response change the value of a choice?', 'sun_tzu carl_von_clausewitz thomas_schelling'],
  ['Psychology', 'How do attention and authority shape judgment?', 'stanley_milgram carl_jung william_james daniel_kahneman'],
  ['Media studies', 'How does the channel change the message?', 'marshall_mcluhan michel_serres'],
  ['Christian philosophy', 'Why do we fail to act on what we believe?', 'augustine thomas_aquinas soren_kierkegaard'],
  ['Buddhist philosophy', 'Which conditions sustain what we take for granted?', 'gautama_buddha nagarjuna'],
  ['Islamic philosophy', 'How do reason and revelation inform judgment?', 'al_ghazali ibn_rushd ibn_khaldun'],
  ['Jewish philosophy', 'How can giving protect independence?', 'maimonides'],
  ['Hindu philosophy', 'What does duty require when results are uncertain?', 'vyasa'],
  ['Complexity thinking', 'How do small decisions combine into unexpected results?', 'edgar_morin'],
];

export default function SchoolsView({ stories, thinkers, school, onChange, onRead, loading }) {
  useEffect(() => { window.scrollTo(0, 0); }, [school]);
  const groups = paths.map(([name, question, ids]) => {
    const members = ids.split(' ').map(id => thinkers.find(t => t.id === id)).filter(Boolean);
    const matches = stories.filter(s => members.some(t => s.thinkerIds?.includes(t.id)));
    return { name, question, members, matches };
  }).filter(g => g.members.length);
  const current = groups.find(g => g.name === school);
  return (
    <main className="schools-page">
      {current ? <>
        <button className="text-btn" onClick={() => onChange('')}>← All traditions</button>
        <h1>{current.name}</h1>
        <p>{current.question}</p>
        <p>{current.members.map(t => t.name).join(" · ")}</p>
        <div className="school-filter">
          <span>{current.matches.length} {current.matches.length === 1 ? 'story' : 'stories'}</span>
          <select aria-label="Change tradition" value={school} onChange={e => onChange(e.target.value)}>
            {groups.map(g => <option key={g.name}>{g.name}</option>)}
          </select>
        </div>
        {current.matches.map(story => (
          <article className="school-story" key={story.id}>
            <span className="micro-label">{story.source}</span>
            <h2>{story.title}</h2>
            {current.members.filter(t => story.thinkerIds.includes(t.id)).map(t =>
              <button key={t.id} onClick={() => onRead(story, t.id)}>
                <img src={t.portrait} alt="" />{t.name} <span aria-hidden="true">→</span>
              </button>)}
          </article>
        ))}
      </> : <>
        <h1>Traditions of thought</h1>
        <p>Explore the archive through a tradition or an approach. Some thinkers appear in more than one.</p>
        {loading ? <p>Loading the archive…</p> : !groups.length ? <p>No archived readings available.</p> :
          <div className="school-grid">{groups.map(g =>
            <button key={g.name} onClick={() => onChange(g.name)}>
              <strong>{g.name}</strong>
              <span>{g.question}</span>
              <small>{g.matches.length} {g.matches.length === 1 ? 'story' : 'stories'}</small>
            </button>)}</div>}
      </>}
    </main>
  );
}
