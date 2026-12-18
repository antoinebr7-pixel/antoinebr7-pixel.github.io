import React from 'react';

export default function StudyMode({ value, onChange, curricula }) {
  return <label className="study-mode">Study Mode
    <select value={value} onChange={e => onChange(e.target.value)}>
      <option value="">All curricula</option>
      {curricula.map(name => <option key={name}>{name}</option>)}
    </select>
  </label>;
}
