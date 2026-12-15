import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewEssay } from './services/essay_review.js';
import { passageFor } from '../client/src/passages.js';

const thinker = { id: 'friedrich_nietzsche', name: 'Friedrich Nietzsche' };
const essay = {
  headline: 'A safe listener stops trying to compose.',
  keyConcepts: ['Last Man'],
  textsReferenced: ['The Gay Science, §370'],
  reading: [
    'In nineteenth-century Europe, Nietzsche worried that modern comfort was replacing risk with polite fatigue.',
    'A listener feels quick relief from an easy tune, settles into warm approval, and stops reaching for harder music.',
  ],
  blindsidedNote: {
    heading: 'What would prove him wrong?',
    text: 'If quiet rest actually helps tired musicians return with sharper ideas, comfort is fuel, not decay—like catching your breath before a climb.',
  },
  stickyNote: 'Notice when easy relief hides the slow death of ambition.',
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
  assert.equal(await review({ ...response, essay: { ...essay, stickyNote: '' } }), null);
  assert.equal(await review({ ...response, essay: { ...essay, stickyNote: 'Sticky note:   ' } }), null);
  assert.equal(await review({ ...response, essay: { ...essay, reading: ['Only one paragraph.'] } }), null);
  assert.equal(await review(null), null);
});

test('leading Sticky note prefix is stripped and unknown quotation is suppressed', async () => {
  const stripped = await review({
    ...response,
    essay: { ...essay, stickyNote: 'Sticky note: Easy comfort can dull sharp hunger.' },
  });
  assert.equal(stripped.data.stickyNote, 'Easy comfort can dull sharp hunger.');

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
        assert.match(systemPrompt, /prove .* wrong|weaken/);
        return { data: { verdict: 'withhold', objection: 'Outcome unconfirmed', essay } };
      },
    });
    assert.equal(result, null);
  });
}

const BANNED_JARGON_RX = /\b(epistemic|overaccumulation|realization crisis|intermediary signals|structural rigidities|moral exemplarship|complex feedback loops)\b/i;
const countWords = text => String(text || '').trim().split(/\s+/).filter(Boolean).length;

test('story_revisions.json satisfies high-retention format for all 10 latest stories', () => {
  const revisions = JSON.parse(
    readFileSync(new URL('./config/story_revisions.json', import.meta.url), 'utf8')
  );
  const ids = Object.keys(revisions);
  assert.equal(ids.length, 10, `Expected 10 revised stories, found ${ids.length}`);
  assert.ok(revisions.news_a4c195369a3e, 'Expected China November story news_a4c195369a3e');

  for (const [id, entry] of Object.entries(revisions)) {
    assert.equal(new Set(entry.thinkers).size, 3, `${id} must have 3 distinct thinkers`);
    assert.ok(typeof entry.newsSummary === 'string' && entry.newsSummary.trim(), `${id} newsSummary`);
    assert.ok(typeof entry.disagreement === 'string' && entry.disagreement.trim(), `${id} disagreement`);
    assert.equal(entry.recommended?.length, 2, `${id} recommended length`);
    for (const rec of entry.recommended) {
      assert.ok(typeof rec.hook === 'string' && rec.hook.trim(), `${id} recommended hook`);
      assert.ok(typeof rec.conceptTriggered === 'string' && rec.conceptTriggered.trim(), `${id} conceptTriggered`);
      assert.ok(typeof rec.whySelected === 'string' && rec.whySelected.trim(), `${id} whySelected`);
    }
    assert.ok(typeof entry.blindsided?.hook === 'string' && entry.blindsided.hook.trim(), `${id} blindsided hook`);
    assert.ok(typeof entry.blindsided?.conceptChallenged === 'string' && entry.blindsided.conceptChallenged.trim(), `${id} conceptChallenged`);
    assert.ok(typeof entry.blindsided?.whyBlindsided === 'string' && entry.blindsided.whyBlindsided.trim(), `${id} whyBlindsided`);

    for (const thinkerId of entry.thinkers) {
      const e = entry.essays?.[thinkerId];
      const key = `${id}:${thinkerId}`;
      assert.ok(e, `Missing essay for ${key}`);
      assert.ok(typeof e.headline === 'string' && e.headline.trim(), `${key} headline`);
      assert.equal(e.reading?.length, 2, `${key} reading must have 2 paragraphs`);
      assert.ok(e.reading.every(p => typeof p === 'string' && p.trim()), `${key} reading non-empty`);
      assert.ok(typeof e.blindsidedNote?.heading === 'string' && e.blindsidedNote.heading.trim(), `${key} blindsidedNote heading`);
      assert.ok(typeof e.blindsidedNote?.text === 'string' && e.blindsidedNote.text.trim(), `${key} blindsidedNote text`);
      assert.ok(typeof e.stickyNote === 'string' && e.stickyNote.trim(), `${key} stickyNote`);
      assert.ok(!/^sticky\s*note:/i.test(e.stickyNote.trim()), `${key} stickyNote must omit prefix`);
      assert.ok(Array.isArray(e.textsReferenced) && e.textsReferenced.length >= 1, `${key} textsReferenced`);

      const totalWords = countWords(
        [e.headline, ...e.reading, e.blindsidedNote.text, e.stickyNote].join(' ')
      );
      assert.ok(totalWords <= 180, `${key} exceeded 180 words (${totalWords})`);

      if (e.passageKey && e.passageKey !== 'omit') {
        assert.ok(passageFor(thinkerId, e.passageKey), `${key} invalid passageKey ${e.passageKey}`);
      }

      const fullText = JSON.stringify(entry);
      assert.ok(!BANNED_JARGON_RX.test(fullText), `${key} contains banned jargon`);
      assert.ok(!fullText.includes('**'), `${key} contains markdown bold markers`);
      assert.ok(!/\.,[A-Za-z]/.test(fullText), `${key} contains malformed array join`);
    }
  }
});
