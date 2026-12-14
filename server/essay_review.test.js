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

for (const [id, context, claim] of [
  ['laozi', 'Burnham will call out Putin if he joins G20 via video', 'The confrontation hardened his resolve.'],
  ['john_locke', 'A challenge to bar association accreditation', 'The authority has been revoked.'],
]) {
  test(`${id} review separates the draft from reporting and can withhold unsupported claims`, async () => {
    const result = await reviewEssay({
      thinker: { id }, context, draft: { reading: [claim] },
      generate: async ({ systemPrompt, userPrompt }) => {
        const input = JSON.parse(userPrompt);
        assert.equal(input.context, context);
        assert.deepEqual(input.draft.reading, [claim]);
        assert.ok(input.candidates.primary);
        assert.match(systemPrompt, /The draft is not evidence/);
        assert.match(systemPrompt, /what observation\s+would actually weaken/);
        return { data: { verdict: 'withhold', objection: 'Outcome unconfirmed', essay } };
      },
    });
    assert.equal(result, null);
  });
}
