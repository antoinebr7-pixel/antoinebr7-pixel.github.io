import React, { useState } from 'react';
import profiles from '../biographies.json';
import './behind.css';

function Story({ entry, name }) {
  const [fact, url] = entry;
  return <>{fact}{' '}<a href={url} target="_blank" rel="noopener noreferrer" aria-label={'Source for ' + name + ' — ' + fact.slice(0, 36) + '…'}>Source ↗</a></>;
}

export default function BehindThinker({ thinker, story, stories = [], directory = false }) {
  const [offset, setOffset] = useState(0);
  const id = thinker?.id || thinker?.thinkerId;
  const profile = profiles[id];
  if (!profile) return null;
  const { nickname, remember, facts } = profile;
  const position = stories.filter(s => s.thinkerIds?.includes(id)).findIndex(s => s.id === story?.id);
  const index = (Math.max(0, position) + offset) % facts.length;
  return <section className={'behind' + (directory ? ' behind-directory' : '')} aria-label={'Behind the thinker — ' + thinker.name}>
    <div className="micro-label">Behind the thinker</div>
    <h3>{thinker.name} <em>· {nickname}</em></h3>
    {directory ? <ul>{facts.map(entry => <li key={entry[0]}><Story entry={entry} name={thinker.name} /></li>)}</ul>
      : <p aria-live="polite" aria-atomic="true"><Story entry={facts[index]} name={thinker.name} /></p>}
    <div className="behind-foot">
      <span><strong>Remember for</strong> {remember}</span>
      {!directory && <button type="button" className="text-btn" onClick={() => setOffset(n => (n + 1) % facts.length)}>Another story →</button>}
    </div>
  </section>;
}
