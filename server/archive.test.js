import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { passageFor } from '../client/src/passages.js';

const notes = JSON.parse(readFileSync(new URL('./config/edition_notes.json', import.meta.url)));
test('every archived perspective has a distinct, complete reading', () => {
  const unique = new Set();
  for (const [id, note] of Object.entries(notes)) {
    assert.equal(new Set(note.thinkers).size, 3, id);
    for (const thinker of note.thinkers) {
      const essay = note.essays?.[thinker];
      const key = id + ':' + thinker;
      assert.ok(essay, key);
      assert.ok(essay.reading.length >= 3 && essay.reading.length <= 5, key);
      assert.ok(essay.textsReferenced.length && essay.keyConcepts.length, key);
      assert.match(essay.closingQuestion, /\?$/, key);
      for (const text of [essay.headline, ...essay.reading, essay.blindsidedNote.heading,
        essay.blindsidedNote.text, essay.closingQuestion, ...essay.textsReferenced, ...essay.keyConcepts]) {
        assert.ok(typeof text === 'string' && text.trim(), key);
      }
      for (const text of [essay.headline, essay.closingQuestion, ...essay.reading]) {
        assert.ok(!unique.has(text.trim()), key);
        unique.add(text.trim());
      }
      if (essay.passageKey && essay.passageKey !== 'omit') {
        assert.ok(passageFor(thinker, essay.passageKey), key);
      }
    }
  }
});
