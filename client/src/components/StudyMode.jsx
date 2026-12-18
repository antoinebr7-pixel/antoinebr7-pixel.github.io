import React from 'react';

export default function StudyMode({ value, onChange, curricula, compact = false }) {
  return <label className={`study-mode${compact ? ' study-mode-compact' : ''}`}>
    {!compact && 'Study Mode'}
    <select aria-label="Study curriculum" value={value} onChange={e => onChange(e.target.value)} title={compact ? (value || 'All curricula') : undefined}>
      <option value="">All curricula</option>
      {curricula.map(name => <option key={name}>{name}</option>)}
    </select>
  </label>;
}
