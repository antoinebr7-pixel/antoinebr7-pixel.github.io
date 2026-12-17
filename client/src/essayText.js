const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('en', { granularity: 'sentence' }) : null;

// Respect authored paragraphs. For older single blocks, break only at sentence boundaries.
export function paragraphs(text) {
  const blocks = text.trim().split(/\n\s*\n/);
  if (!segmenter || blocks.length > 1 || text.length < 380 || text.includes('*')) return blocks;
  const sentences = Array.from(segmenter.segment(text), part => part.segment);
  if (sentences.length < 4) return blocks;
  const size = Math.ceil(sentences.length / Math.ceil(sentences.length / 3));
  const result = [];
  for (let i = 0; i < sentences.length; i += size) {
    result.push(sentences.slice(i, i + size).join('').trim());
  }
  return result;
}

export function readingMinutes(essay) {
  const text = [...(essay.reading || []), essay.blindsidedNote?.text, essay.modernTwist?.text,
    essay.stickyNote || essay.closingQuestion].filter(Boolean).join(' ');
  return Math.max(1, Math.ceil((text.match(/\S+/g)?.length || 0) / 220));
}
