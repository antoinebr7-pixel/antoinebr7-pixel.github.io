import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewEssay } from './services/essay_review.js';

const thinker = { id: 'friedrich_nietzsche', name: 'Friedrich Nietzsche' };
const essay = {
  headline: 'Who made the music?',
  textsReferenced: ['The Gay Science, §370'],
  reading: ['A listener feels relief.', 'Rest might help.', 'They may return to composing.'],
  blindsidedNote: { text: 'Follow the listener over time.' },
  closingQuestion: 'What would they make next?',
  passageKey: 'lastMan',
};
const response = { verdict: 'revise', objection: 'Relief alone proves little.', essay };
const review = data => reviewEssay({
  thinker, context: 'A song', draft: { headline: 'A sweeping claim' },
  generate: async ({ userPrompt }) => {
    const input = JSON.parse(userPrompt);
    assert.equal(input.draft.headline, 'A sweeping claim');
    assert.ok(input.candidates.lastMan);
    return { data };
  },
});

test('only a complete edited essay is returned', async () => {
  assert.deepEqual((await review(response)).data, essay);
  assert.equal(await review({ ...response, verdict: 'withhold' }), null);
  assert.equal(await review({ ...response, essay: { ...essay, closingQuestion: '' } }), null);
  assert.equal(await review(null), null);
});

test('an unknown quotation is suppressed', async () => {
  const result = await review({ ...response, essay: { ...essay, passageKey: 'invented' } });
  assert.equal(result.data.passageKey, 'omit');
});
