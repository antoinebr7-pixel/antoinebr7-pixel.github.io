import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISCIPLINES, THINKERS, THINKER_MAP } from './config/thinkers.js';
import { getLiveNews, buildCustomNewsItem } from './services/news_service.js';
import { hasLlmConfigured } from './services/llm_client.js';
import {
  selectThinkersForNews,
  generateThinkerReading,
  askThinkerFollowUp,
} from './services/agent_service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTRAITS_DIR = path.resolve(__dirname, '..', 'client', 'public', 'portraits');

function hasImageSignature(buf) {
  if (!buf || buf.byteLength < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WEBP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

async function runTests() {
  console.log('1. Checking 31-thinker catalog, 4 disciplines, textual mechanisms & portraits...');
  assert.equal(THINKERS.length, 31, 'Expected exactly 31 thinkers');
  assert.equal(DISCIPLINES.length, 4, 'Expected 4 non-overlapping primary disciplines');

  const expectedRequired = [
    'aristotle', 'plato', 'confucius', 'immanuel_kant', 'friedrich_nietzsche',
    'john_stuart_mill', 'simone_de_beauvoir', 'simone_weil', 'marcus_aurelius', 'laozi',
    'rene_descartes', 'david_hume', 'john_locke', 'karl_popper', 'ludwig_wittgenstein', 'michel_foucault',
    'niccolo_machiavelli', 'thomas_hobbes', 'karl_marx', 'jean_jacques_rousseau', 'hannah_arendt',
    'ibn_khaldun', 'john_rawls', 'frantz_fanon', 'max_weber',
    'franz_boas', 'bronislaw_malinowski', 'claude_levi_strauss', 'clifford_geertz', 'margaret_mead', 'rene_girard',
  ];
  for (const id of expectedRequired) {
    assert.ok(THINKER_MAP[id], `Missing thinker ${id}`);
  }

  const disciplineIds = new Set(DISCIPLINES.map((d) => d.id));
  const countsByDisc = {};
  for (const t of THINKERS) {
    assert.ok(disciplineIds.has(t.disciplineId), `Thinker ${t.id} has unknown disciplineId ${t.disciplineId}`);
    countsByDisc[t.disciplineId] = (countsByDisc[t.disciplineId] || 0) + 1;
    assert.ok(
      Array.isArray(t.textualMechanisms) && t.textualMechanisms.length >= 3,
      `Thinker ${t.id} must have >= 3 textualMechanisms`
    );
    for (const m of t.textualMechanisms) {
      assert.ok(m.text && m.mechanism, `Thinker ${t.id} mechanism missing text or mechanism`);
    }
    assert.ok(
      Array.isArray(t.bannedCliches) && t.bannedCliches.length >= 2,
      `Thinker ${t.id} must have >= 2 bannedCliches`
    );
  }
  assert.equal(countsByDisc.philosophy, 10);
  assert.equal(countsByDisc.epistemology, 6);
  assert.equal(countsByDisc.political, 9);
  assert.equal(countsByDisc.anthropology, 6);

  const polymathIds = THINKERS.filter((t) => t.isPolymath).map((t) => t.id).sort();
  assert.deepEqual(polymathIds, ['aristotle', 'ibn_khaldun', 'michel_foucault']);

  for (const t of THINKERS) {
    const fileName = path.basename(t.portrait);
    const fullPath = path.join(PORTRAITS_DIR, fileName);
    const buf = await fs.readFile(fullPath);
    assert.ok(buf.byteLength > 2000, `Portrait too small for ${t.id}`);
    assert.ok(hasImageSignature(buf), `Invalid image header for ${t.id} (${fileName})`);
  }
  console.log('   OK: 31 unique thinkers across 4 disciplines, 3 polymaths, textual mechanisms, and 31 verified portraits.');

  console.log('2. Checking live news service (zero metrics)...');
  const newsRes = await getLiveNews({ category: 'All' });
  assert.ok(Array.isArray(newsRes.stories) && newsRes.stories.length > 0, 'Expected live or fallback news stories');
  for (const s of newsRes.stories) {
    assert.ok(s.id && s.title && s.category, 'Story missing required fields');
    assert.equal(s.probability, undefined, 'Must not contain probability metric');
    assert.equal(s.brierScore, undefined, 'Must not contain brierScore metric');
    assert.equal(s.confidence_score, undefined, 'Must not contain confidence_score metric');
  }
  console.log(`   OK: Loaded ${newsRes.stories.length} stories (status: ${newsRes.status}).`);

  console.log('3. Checking custom topic builder...');
  const customStory = await buildCustomNewsItem(
    'French election and Le Canon Français nostalgic banquets for people who miss old France'
  );
  assert.equal(customStory.category, 'Custom');
  assert.ok(customStory.title.includes('Canon Français'));
  console.log('   OK: Custom topic normalized cleanly.');

  console.log('4. Checking live Selection Agent & SQLite cache...');
  assert.ok(hasLlmConfigured(), 'Expected an LLM API key to be configured in this environment');

  const selection1 = await selectThinkersForNews({ news: customStory, forceRefresh: true });
  assert.notEqual(selection1.provider, 'fallback', 'Expected live LLM provider, got fallback');
  assert.ok(selection1.newsSummary.length > 20, 'Expected substantive newsSummary');
  assert.ok(
    selection1.recommended.length >= 3 && selection1.recommended.length <= 4,
    `Expected 3-4 recommended thinkers, got ${selection1.recommended.length}`
  );
  const recIds = new Set(selection1.recommended.map((r) => r.thinkerId));
  assert.equal(recIds.size, selection1.recommended.length, 'Recommended thinkers must be distinct');
  assert.ok(selection1.blindsided?.thinkerId, 'Expected a blindsided thinker');
  assert.ok(!recIds.has(selection1.blindsided.thinkerId), 'Blindsided thinker must be distinct from recommended');

  const selectionCached = await selectThinkersForNews({ news: customStory, forceRefresh: false });
  assert.equal(selectionCached.cached, true, 'Repeat selection call should hit SQLite cache');
  console.log(
    `   OK: Selection via ${selection1.provider}/${selection1.model}: [${[...recIds].join(', ')}], blindsided: ${selection1.blindsided.thinkerId}`
  );

  console.log('5. Checking live Reading Agent (third-person, textual mechanisms, blindsided & advice)...');
  const recPick = selection1.recommended[0];
  const recReading = await generateThinkerReading({
    news: customStory,
    thinkerId: recPick.thinkerId,
    role: 'recommended',
    selectionReason: recPick.whySelected,
    forceRefresh: true,
  });
  assert.notEqual(recReading.provider, 'fallback', 'Expected live LLM reading for recommended thinker');
  assert.ok(recReading.headline.length > 5, 'Expected reading headline');
  assert.ok(Array.isArray(recReading.textsReferenced) && recReading.textsReferenced.length >= 1, 'Expected textsReferenced');
  assert.ok(Array.isArray(recReading.reading) && recReading.reading.length >= 2, 'Expected multi-paragraph prose');
  const joinedEssay = recReading.reading.join('\n');
  assert.ok(
    !/^(I |In my view,|As [A-Z][a-z]+, I )/i.test(joinedEssay.trim()),
    'Essay must be third-person analytical prose, not first-person roleplay'
  );
  assert.ok(recReading.blindsidedNote?.text?.length > 20, 'Expected blind spot note');
  assert.equal(typeof recReading.advice?.isProbant, 'boolean', 'Expected boolean advice.isProbant');

  const blindReading = await generateThinkerReading({
    news: customStory,
    thinkerId: selection1.blindsided.thinkerId,
    role: 'blindsided',
    selectionReason: selection1.blindsided.whyBlindsided,
    forceRefresh: true,
  });
  assert.notEqual(blindReading.provider, 'fallback', 'Expected live LLM reading for blindsided thinker');
  assert.ok(blindReading.blindsidedNote.heading.toLowerCase().includes('blindside'), 'Expected blindsided heading');
  assert.ok(blindReading.reading.length >= 2, 'Expected multi-paragraph blindsided reading');

  const recReadingCached = await generateThinkerReading({
    news: customStory,
    thinkerId: recPick.thinkerId,
    role: 'recommended',
    forceRefresh: false,
  });
  assert.equal(recReadingCached.cached, true, 'Repeat reading call should hit SQLite cache');
  console.log(
    `   OK: Readings via ${recReading.provider}/${recReading.model} (texts=${recReading.textsReferenced.join(', ')}; advice.isProbant=${recReading.advice.isProbant}).`
  );

  console.log('6. Checking follow-up Q&A agent...');
  const followUp = await askThinkerFollowUp({
    news: customStory,
    thinkerId: recPick.thinkerId,
    question: 'What does this nostalgia reveal about modern democratic life?',
    priorReading: recReading,
  });
  assert.notEqual(followUp.provider, 'fallback', 'Expected live LLM answer for follow-up');
  assert.ok(followUp.answer.length > 30, 'Expected substantive follow-up answer');
  console.log('   OK: Follow-up Q&A answered cleanly.');

  console.log('\nAll Atlas Thinkers verification checks passed.');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
