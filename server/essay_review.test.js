import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { editorialStandard, goldStandard, reviewEssay } from './services/essay_review.js';
import { passageFor } from '../client/src/passages.js';

const thinker = { id: 'friedrich_nietzsche', name: 'Friedrich Nietzsche' };
const essay = {
  headline: 'A safe listener stops trying to compose.',
  keyConcepts: ['Last Man'],
  textsReferenced: ['The Gay Science, §370'],
  reading: [
    'In nineteenth-century Europe, Nietzsche warned against the *Last Man*, the comfortable modern citizen who avoids danger, strong feeling, and effort just to stay calm.',
    'In *Thus Spoke Zarathustra*, the Last Man blinks happily and asks what love, creation, and longing are—preferring small daily sedation over anything risky enough to hurt.',
    'A listener feels quick relief from an easy algorithm-picked tune, settles into warm approval, and stops reaching for harder music worth playing.',
  ],
  blindsidedNote: {
    heading: 'What would prove him wrong?',
    text: 'If quiet rest actually helps tired musicians return with sharper ideas, comfort is fuel, not decay—like catching your breath before a climb.',
  },
  modernTwist: {
    title: 'Frictionless feeds and creative decay',
    text: 'Behavioral economist Barry Schwartz documented in *The Paradox of Choice* how endless low-effort options breed complacency rather than satisfaction—validating Nietzsche’s worry that frictionless ease dulls real ambition.',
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

test('goldStandard matches the exact specification without example bias and enforces metaphor/analogy guardrails', () => {
  assert.equal(editorialStandard, goldStandard);
  assert.match(goldStandard, /## Role & Aesthetic/);
  assert.match(goldStandard, /## Core Writing Rules/);
  assert.match(goldStandard, /## Banned Jargon & AI Clichés/);
  assert.match(goldStandard, /## Output Structure \(Single Philosopher View\)/);
  assert.match(goldStandard, /Never guess or borrow a famous metaphor/);
  assert.match(goldStandard, /scalpel/i);
  assert.doesNotMatch(goldStandard, /goodhart/i);
});

test('only a complete edited essay is returned', async () => {
  assert.deepEqual((await review(response)).data, essay);
  assert.equal(await review({ ...response, verdict: 'withhold' }), null);
  assert.equal(await review({ ...response, essay: { ...essay, stickyNote: '' } }), null);
  assert.equal(await review({ ...response, essay: { ...essay, stickyNote: 'Sticky note:   ' } }), null);
  assert.equal(await review({ ...response, essay: { ...essay, reading: ['Only one paragraph.', 'Only two paragraphs.'] } }), null);
  assert.equal(await review({ ...response, essay: { ...essay, modernTwist: { title: 'Short', text: '' } } }), null);
  assert.equal(await review(null), null);
});

test('leading Sticky note prefix and outer asterisks are stripped and unknown quotation is suppressed', async () => {
  const stripped = await review({
    ...response,
    essay: {
      ...essay,
      stickyNote: 'Sticky note: Easy comfort can dull sharp hunger.',
      modernTwist: { title: '*Clean Title*', text: essay.modernTwist.text },
    },
  });
  assert.equal(stripped.data.stickyNote, 'Easy comfort can dull sharp hunger.');
  assert.equal(stripped.data.modernTwist.title, 'Clean Title');

  const italicStripped = await review({
    ...response,
    essay: {
      ...essay,
      stickyNote: '*Sticky note:* Watch what trades speed for depth.',
    },
  });
  assert.equal(italicStripped.data.stickyNote, 'Watch what trades speed for depth.');

  const result = await review({ ...response, essay: { ...essay, passageKey: 'invented' } });
  assert.equal(result.data.passageKey, 'omit');
});

for (const [id, context, claim] of [
  ['laozi', 'Burnham will call out Putin if he joins G20 via video', 'The confrontation hardened his resolve.'],
  ['john_locke', 'A challenge to bar association accreditation', 'The authority has been revoked.'],
]) {
  test(`${id} review separates the draft from reporting and can withhold unsupported claims`, async () => {
    let withheldReason = '';
    const result = await reviewEssay({
      thinker: { id }, context, draft: { reading: [claim] },
      onWithhold: reason => { withheldReason = reason; },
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
    assert.equal(withheldReason, 'Outcome unconfirmed');
  });
}

const BANNED_JARGON_RX = /\b(pervasive|highlights the|highlights how|underscores|reveals underlying limits|complex feedback loops|intermediary signals|structural rigidities|moral exemplarship|applying this lens|through this framework|brings into sharp relief)\b/i;
const countWords = text => String(text || '').trim().split(/\s+/).filter(Boolean).length;

test('story_revisions.json satisfies balanced philosophical gold standard for all 14 latest stories', () => {
  const revisions = JSON.parse(
    readFileSync(new URL('./config/story_revisions.json', import.meta.url), 'utf8')
  );
  const ids = Object.keys(revisions);
  assert.equal(ids.length, 14, `Expected 14 revised stories, found ${ids.length}`);
  assert.ok(revisions.news_a4c195369a3e, 'Expected China November story news_a4c195369a3e');
  assert.ok(revisions.news_c5b7fd78c6fe, 'Expected newest South Korea AI story news_c5b7fd78c6fe');

  const twistCounts = new Map();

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
      assert.equal(e.reading?.length, 3, `${key} reading must have 3 paragraphs`);
      assert.ok(e.reading.every(p => typeof p === 'string' && p.trim()), `${key} reading non-empty`);
      assert.ok(typeof e.blindsidedNote?.heading === 'string' && e.blindsidedNote.heading.trim(), `${key} blindsidedNote heading`);
      assert.ok(typeof e.blindsidedNote?.text === 'string' && e.blindsidedNote.text.trim(), `${key} blindsidedNote text`);
      assert.ok(typeof e.modernTwist?.title === 'string' && e.modernTwist.title.trim(), `${key} modernTwist title`);
      assert.ok(!/^\*|\*$/.test(e.modernTwist.title.trim()), `${key} modernTwist title must not have outer asterisks`);
      assert.ok(typeof e.modernTwist?.text === 'string' && e.modernTwist.text.trim(), `${key} modernTwist text`);
      assert.ok(typeof e.stickyNote === 'string' && e.stickyNote.trim(), `${key} stickyNote`);
      assert.ok(!/^sticky\s*note:/i.test(e.stickyNote.trim()), `${key} stickyNote must omit prefix`);
      assert.ok(Array.isArray(e.textsReferenced) && e.textsReferenced.length >= 1, `${key} textsReferenced`);

      const normalizedTwist = e.modernTwist.title.trim().toLowerCase();
      twistCounts.set(normalizedTwist, (twistCounts.get(normalizedTwist) || 0) + 1);

      const ideaWords = countWords(`${e.reading[0]} ${e.reading[1]}`);
      assert.ok(ideaWords <= 105, `${key} Idea & Setting word count ${ideaWords} > 105`);
      assert.ok(countWords(e.reading[2]) <= 65, `${key} Through Their Eyes > 65`);
      assert.ok(countWords(e.blindsidedNote.text) <= 45, `${key} blindsidedNote > 45`);
      assert.ok(countWords(e.modernTwist.text) <= 65, `${key} modernTwist > 65`);

      const totalWords = countWords(
        [
          e.headline,
          ...e.reading,
          e.blindsidedNote.text,
          e.modernTwist.title,
          e.modernTwist.text,
          e.stickyNote,
        ].join(' ')
      );
      assert.ok(totalWords >= 120 && totalWords <= 300, `${key} word count ${totalWords} outside [120, 300]`);

      if (e.passageKey && e.passageKey !== 'omit') {
        assert.ok(passageFor(thinkerId, e.passageKey), `${key} invalid passageKey ${e.passageKey}`);
      }

      const fullText = JSON.stringify(entry);
      assert.ok(!BANNED_JARGON_RX.test(fullText), `${key} contains banned jargon`);
      assert.ok(!fullText.includes('**'), `${key} contains markdown bold markers`);
      assert.ok(!/\.,[A-Za-z]/.test(fullText), `${key} contains malformed array join`);
    }
  }

  for (const [twistTitle, count] of twistCounts.entries()) {
    assert.ok(count <= 2, `Modern twist "${twistTitle}" repeated ${count} times (> 2)`);
  }
});

test('reading_revisions.json patches Popper and Fanon live essays without misattributions or stock clichés', () => {
  const readingRevisions = JSON.parse(
    readFileSync(new URL('./config/reading_revisions.json', import.meta.url), 'utf8')
  );
  const popper = readingRevisions['news_c231dc40c468:karl_popper'];
  const fanon = readingRevisions['news_f0d73489c9f7:frantz_fanon'];
  assert.ok(popper && fanon, 'Expected patched Popper and Fanon entries');

  for (const [label, item] of [['popper', popper], ['fanon', fanon]]) {
    const serialized = JSON.stringify(item);
    assert.doesNotMatch(serialized, /ship at sea|plank by plank|scalpel|surgeon/i, `${label} contains banned cliché`);
    assert.equal(item.reading.length, 3, `${label} must have 3 paragraphs`);
    assert.ok(countWords(`${item.reading[0]} ${item.reading[1]}`) <= 100, `${label} Idea & Setting > 100w`);
    assert.ok(countWords(item.reading[2]) <= 65, `${label} Through Their Eyes > 65w`);
    assert.ok(countWords(item.blindsidedNote.text) <= 45, `${label} blindspot > 45w`);
    assert.ok(countWords(item.modernTwist.text) <= 65, `${label} modernTwist > 65w`);
    assert.ok(typeof item.stickyNote === 'string' && item.stickyNote.trim(), `${label} missing stickyNote`);
    const totalWords = countWords(
      [item.headline, ...item.reading, item.blindsidedNote.text, item.modernTwist.title, item.modernTwist.text, item.stickyNote].join(' ')
    );
    assert.ok(totalWords <= 300, `${label} total words ${totalWords} > 300`);
  }

  assert.match(popper.reading[1], /1919 eclipse|canvas/i);
  assert.match(popper.modernTwist.text, /Flyvbjerg/);
  assert.match(fanon.modernTwist.text, /M-Pesa/);
});
