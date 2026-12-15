import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DISCIPLINES,
  SCHOOLS,
  THINKERS,
  THINKER_MAP,
  getCountryList,
} from './config/thinkers.js';
import {
  getLiveNews,
  buildCustomNewsItem,
  parseRssXml,
  fetchArticleContext,
  canonicalizeNewsUrl,
  isPaywalledDomain,
  isPaywallOrBlockedExcerpt,
} from './services/news_service.js';
import { hasLlmConfigured } from './services/llm_client.js';
import {
  enrichStoryContext,
  selectThinkersForNews,
  generateThinkerReading,
  askThinkerFollowUp,
} from './services/agent_service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTRAITS_DIR = path.resolve(__dirname, '..', 'client', 'public', 'portraits');

function hasImageSignature(buf) {
  if (!buf || buf.byteLength < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

async function runTests() {
  console.log('1. Checking 35-thinker catalog, 4 disciplines, 8 schools, 13 countries, 10 Giants, quotes & portraits...');
  assert.equal(THINKERS.length, 35, 'Expected exactly 35 thinkers');
  assert.equal(DISCIPLINES.length, 4, 'Expected 4 non-overlapping primary disciplines');
  assert.equal(SCHOOLS.length, 8, 'Expected 8 philosophical traditions/schools');

  const expectedRequired = [
    'aristotle', 'plato', 'confucius', 'immanuel_kant', 'friedrich_nietzsche',
    'john_stuart_mill', 'simone_de_beauvoir', 'simone_weil', 'marcus_aurelius', 'laozi',
    'gilles_deleuze', 'peter_sloterdijk',
    'rene_descartes', 'david_hume', 'john_locke', 'baruch_spinoza', 'karl_popper', 'ludwig_wittgenstein', 'michel_foucault', 'edgar_morin',
    'niccolo_machiavelli', 'thomas_hobbes', 'karl_marx', 'jean_jacques_rousseau', 'hannah_arendt',
    'ibn_khaldun', 'john_rawls', 'frantz_fanon', 'max_weber',
    'franz_boas', 'bronislaw_malinowski', 'claude_levi_strauss', 'clifford_geertz', 'margaret_mead', 'rene_girard',
  ];
  for (const id of expectedRequired) {
    assert.ok(THINKER_MAP[id], `Missing thinker ${id}`);
  }

  const disciplineIds = new Set(DISCIPLINES.map((d) => d.id));
  const schoolIds = new Set(SCHOOLS.map((s) => s.id));
  const countsByDisc = {};
  const countsBySchool = {};

  for (const t of THINKERS) {
    assert.ok(disciplineIds.has(t.disciplineId), `Thinker ${t.id} has unknown disciplineId ${t.disciplineId}`);
    assert.ok(schoolIds.has(t.schoolId), `Thinker ${t.id} has unknown schoolId ${t.schoolId}`);
    assert.ok(t.country && t.school, `Thinker ${t.id} missing country or school`);
    countsByDisc[t.disciplineId] = (countsByDisc[t.disciplineId] || 0) + 1;
    countsBySchool[t.schoolId] = (countsBySchool[t.schoolId] || 0) + 1;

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
    assert.ok(Array.isArray(t.quotes) && t.quotes.length >= 1, `Thinker ${t.id} must have >= 1 quote`);
    for (const q of t.quotes) {
      assert.ok(q.text && q.source, `Thinker ${t.id} quote missing text or source`);
      assert.ok(
        !/young have become immigrants in time/i.test(q.text),
        `Found inverted Mead quote in ${t.id}`
      );
    }
  }

  assert.equal(countsByDisc.philosophy, 12);
  assert.equal(countsByDisc.epistemology, 8);
  assert.equal(countsByDisc.political, 9);
  assert.equal(countsByDisc.anthropology, 6);

  const schoolSum = Object.values(countsBySchool).reduce((a, b) => a + b, 0);
  assert.equal(schoolSum, 35, 'School counts must sum to 35');

  const countries = getCountryList();
  assert.equal(countries.length, 13, 'Expected 13 countries');
  assert.equal(countries.reduce((s, c) => s + c.count, 0), 35, 'Country counts must sum to 35');

  const giants = THINKERS.filter((t) => t.isGiant);
  assert.equal(giants.length, 10, 'Expected exactly 10 Giants');
  for (const g of giants) {
    assert.ok(g.giantNote && g.giantNote.length > 20, `Giant ${g.id} missing giantNote`);
  }

  const polymathIds = THINKERS.filter((t) => t.isPolymath).map((t) => t.id).sort();
  assert.deepEqual(polymathIds, ['aristotle', 'ibn_khaldun', 'michel_foucault']);

  for (const t of THINKERS) {
    const fileName = path.basename(t.portrait);
    const fullPath = path.join(PORTRAITS_DIR, fileName);
    const buf = await fs.readFile(fullPath);
    assert.ok(buf.byteLength > 2000, `Portrait too small for ${t.id}`);
    assert.ok(hasImageSignature(buf), `Invalid image header for ${t.id} (${fileName})`);
  }
  console.log('   OK: 35 unique thinkers, 4 disciplines, 8 schools, 13 countries, 10 Giants, 3 polymaths, quotes & 35 portraits.');

  console.log('1b. Checking deterministic RSS 2.0, RDF & Atom parsing + paywall detectors...');
  const sampleFeedXml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed>
    <item>
      <title>Central Banks Weigh Rate Patience</title>
      <link>https://example.org/rates</link>
      <description>Policymakers warn sticky services inflation could delay easing into next year.</description>
      <pubDate>Sun, 13 Dec 2026 12:00:00 GMT</pubDate>
    </item>
    <item rdf:about="https://www.nature.com/articles/d41586-026-0001">
      <title><![CDATA[Lawmakers Pause Research Overhaul]]></title>
      <link>https://www.nature.com/articles/d41586-026-0001</link>
      <content:encoded><![CDATA[<p>Nature, Published online: 12 December 2026; doi:10.1038/d41586-026-0001</p>Lawmakers reached a bipartisan budget compromise protecting basic science grants across national laboratories while extending oversight requirements for computational infrastructure, biomedical research fellowships, and public university partnerships through next spring.]]></content:encoded>
    </item>
    <entry>
      <title type="html">Inside &lt;em&gt;Modern&lt;/em&gt; Classrooms</title>
      <link href="https://www.theatlantic.com/ideas/sample-story/" rel="alternate" type="text/html" />
      <link href="https://www.theatlantic.com/feed/all/" rel="self" />
      <published>2026-12-13T10:00:00Z</published>
      <summary>Schools adapt oral assessments as machine proofs reshape math instruction.</summary>
      <content type="html">&lt;p&gt;Universities are moving rapidly away from take-home proofs toward in-person oral examinations. Faculty report that automated theorem provers and reasoning models have rendered unproctored problem sets obsolete, forcing a return to direct mathematical dialogue at the chalkboard.&lt;/p&gt;</content>
      <media:content url="https://cdn.theatlantic.com/img.jpg" />
    </entry>
    <item>
      <title>Sponsored Partner Post</title>
      <link>https://example.org/promo</link>
      <category>sponsored</category>
      <description>Promoted content.</description>
    </item>
    <item>
      <title><![CDATA[FirstFT: Glitz and low expectations at Miami summit]]></title>
      <link>https://www.ft.com/content/firstft-digest?syn-25a6b1a6=1</link>
      <description><![CDATA[Also in today’s newsletter: multiple unrelated briefs.]]></description>
    </item>
    <item>
      <title><![CDATA[Chip-backed AI debt deals surpass $200bn]]></title>
      <link>https://www.ft.com/content/ai-debt-deals?syn-25a6b1a6=1&amp;utm_source=rss</link>
      <description><![CDATA[Investors structure sprawling silicon-collateralized facilities for hyperscale clusters.]]></description>
      <pubDate>Sun, 13 Dec 2026 21:00:07 GMT</pubDate>
    </item>
  </feed>`;
  const parsedSample = parseRssXml(sampleFeedXml, 'Tech', 'Financial Times');
  assert.equal(parsedSample.length, 4, 'Sponsored & FirstFT items should be filtered while RSS, RDF, Atom & FT article items parse');
  assert.equal(parsedSample[0].snippet, 'Policymakers warn sticky services inflation could delay easing into next year.');
  assert.ok(!parsedSample[1].snippet.includes('doi:10.1038'), 'Nature DOI prefix should be stripped');
  assert.ok(parsedSample[1].articleExcerpt.length >= 200, 'Nature content:encoded should populate articleExcerpt');
  assert.equal(parsedSample[2].url, 'https://www.theatlantic.com/ideas/sample-story/');
  assert.equal(parsedSample[2].title, 'Inside Modern Classrooms');
  assert.ok(parsedSample[2].articleExcerpt.includes('in-person oral examinations'), 'Atom <content> should populate articleExcerpt');
  assert.equal(
    canonicalizeNewsUrl('https://www.ft.com/content/abc?syn-25a6b1a6=1&utm_source=rss'),
    'https://www.ft.com/content/abc'
  );
  assert.equal(parsedSample[3].url, 'https://www.ft.com/content/ai-debt-deals');
  assert.equal(parsedSample[3].source, 'Financial Times');
  assert.equal(isPaywalledDomain('https://www.wsj.com/tech/ai/story'), true);
  assert.equal(isPaywalledDomain('https://www.npr.org/2026/12/11/story'), false);
  assert.equal(isPaywallOrBlockedExcerpt('Please verify you are a human to continue'), true);
  console.log('   OK: RSS 2.0, RDF, Atom, sponsored/FirstFT filtering, canonicalizeNewsUrl & paywall helpers verified.');

  console.log('2. Checking live direct-publisher news service, snippets & open article extraction...');
  const newsRes = await getLiveNews({ category: 'All', forceRefresh: true });
  assert.ok(Array.isArray(newsRes.stories) && newsRes.stories.length > 0, 'Expected live or fallback news stories');
  assert.ok(Number.isFinite(newsRes.refreshIntervalMinutes) && newsRes.refreshIntervalMinutes >= 5, 'Expected refreshIntervalMinutes');
  assert.ok(newsRes.nextRefreshAt, 'Expected nextRefreshAt timestamp');
  for (const s of newsRes.stories) {
    assert.ok(s.id && s.title && s.category, 'Story missing required fields');
    assert.ok(!/news\.google\.com/i.test(s.url || ''), `Unexpected Google News redirect URL: ${s.url}`);
    assert.ok(
      !/^(facebook|instagram|tiktok|reddit|youtube|x|twitter)$/i.test(s.source || ''),
      `Unexpected social aggregator source: ${s.source}`
    );
    assert.ok(
      !/(el paso times|bossier press-tribune|ktsm|parish voters)/i.test(`${s.title} ${s.source}`),
      `Unexpected local announcement/promo story: ${s.title} (${s.source})`
    );
    assert.equal(s.probability, undefined, 'Must not contain probability metric');
    assert.equal(s.brierScore, undefined, 'Must not contain brierScore metric');
    assert.equal(s.confidence_score, undefined, 'Must not contain confidence_score metric');
    assert.equal(s.score, undefined, 'Must not expose internal score field');
    assert.equal(s.editorialScore, undefined, 'Must not expose internal editorialScore field');
  }
  if (newsRes.status === 'live') {
    const distinctSources = [...new Set(newsRes.stories.map((s) => s.source))];
    console.log(`   Live distinct sources (${distinctSources.length}): ${distinctSources.join(', ')}`);
    const withSnippets = newsRes.stories.filter((s) => s.snippet && s.snippet.length > 10).length;
    assert.ok(
      withSnippets >= Math.ceil(newsRes.stories.length * 0.8),
      `Expected >= 80% of live stories to carry non-empty snippets, got ${withSnippets}/${newsRes.stories.length}`
    );

    const openStory =
      newsRes.stories.find((s) => /\b(quanta|npr|bbc)\b/i.test(s.source || '') && !isPaywalledDomain(s.url)) ||
      newsRes.stories.find((s) => s.url && !isPaywalledDomain(s.url));
    if (openStory) {
      const openCtx = await fetchArticleContext(openStory.url);
      assert.equal(openCtx.ok, true, `Expected clean fetch for open story ${openStory.url}`);
      assert.ok(
        openCtx.excerpt && openCtx.excerpt.length > 250,
        `Expected > 250 chars of clean prose for ${openStory.source}, got ${openCtx.excerpt?.length || 0}`
      );
      assert.equal(isPaywallOrBlockedExcerpt(openCtx.excerpt), false, 'Open story excerpt must not be paywall text');
    }
  }
  console.log(`   OK: Loaded ${newsRes.stories.length} stories (status: ${newsRes.status}, interval: ${newsRes.refreshIntervalMinutes}m).`);

  console.log('3. Checking custom topic builder & WSJ URL resolution...');
  const customStory = await buildCustomNewsItem(
    'French election and Le Canon Français nostalgic banquets for people who miss old France'
  );
  assert.equal(customStory.category, 'Custom');
  assert.ok(customStory.title.includes('Canon Français'));

  const wsjUrlStory = await buildCustomNewsItem(
    'https://www.wsj.com/tech/ai/harvard-math-class-ai-future-34aa87fa?mod=hp_lead_pos7'
  );
  assert.equal(wsjUrlStory.category, 'Custom');
  assert.ok(!wsjUrlStory.title.startsWith('Article from '), `Unexpected fallback title: ${wsjUrlStory.title}`);
  assert.ok(/\b(math|ai|harvard)\b/i.test(wsjUrlStory.title), `Expected Math/AI/Harvard in title, got: ${wsjUrlStory.title}`);
  console.log(`   OK: Custom topic & WSJ URL normalized cleanly ("${wsjUrlStory.title}").`);

  console.log('3b. Checking WSJ Harvard Math 55 grounding + Gilles Deleuze anti-inversion regression...');
  assert.ok(hasLlmConfigured(), 'Expected an LLM API key to be configured in this environment');

  const wsjMathStory = {
    title: "The World's Hardest Math Class Has a Brutal New Problem—and AI Can't Solve It",
    source: 'Wall Street Journal',
    url: 'https://www.wsj.com/tech/ai/harvard-math-class-ai-future-34aa87fa?mod=hp_lead_pos7',
    snippet: '',
    category: 'Tech',
  };
  const enrichedCtx1 = await enrichStoryContext({ news: wsjMathStory, forceRefresh: true });
  const factBriefText = enrichedCtx1.news.factBrief || '';
  assert.ok(
    /harvard|math 55/i.test(`${factBriefText} ${enrichedCtx1.news.snippet || ''}`),
    `Expected enriched WSJ Math 55 context to reference Harvard / Math 55, got mode=${enrichedCtx1.groundingMode}`
  );
  assert.ok(
    /mathocalypse|solv(?:ing|ed)|transform|rewrit/i.test(factBriefText),
    `Expected factBrief to capture AI solving/transforming math, got: ${factBriefText}`
  );
  const invertedPremiseRx =
    /(?:failure of (?:artificial intelligence|ai) to (?:resolve|conquer|solve)|ai (?:tools? |models? |systems? )?(?:that )?(?:fail|fails|failed|cannot|can't|struggle|struggles) to (?:consistently )?(?:solve|resolve|conquer) (?:the )?(?:world's most |unique|high-level|complex|math 55))/i;
  assert.ok(
    !invertedPremiseRx.test(factBriefText),
    `factBrief inverted the premise: ${factBriefText}`
  );
  const enrichedCtx2 = await enrichStoryContext({ news: wsjMathStory, forceRefresh: false });
  assert.equal(enrichedCtx2.cached, true, 'Repeat enrichStoryContext call should hit SQLite story_context_cache');

  const deleuzeReading = await generateThinkerReading({
    news: wsjMathStory,
    thinkerId: 'gilles_deleuze',
    role: 'recommended',
    forceRefresh: true,
  });
  assert.notEqual(deleuzeReading.provider, 'fallback', 'Expected live LLM reading for WSJ Math 55 Deleuze regression');
  const deleuzeProse = `${deleuzeReading.headline}\n${deleuzeReading.reading.join('\n')}`;
  assert.ok(
    /harvard|math 55|student|exam|course|mathocalypse|oral/i.test(deleuzeProse),
    'Deleuze essay must engage the actual Harvard Math 55 classroom/exam story'
  );
  assert.ok(
    !invertedPremiseRx.test(deleuzeProse),
    `Deleuze essay inverted the premise despite grounded brief: ${deleuzeProse.slice(0, 320)}`
  );
  const briefFirstLine = factBriefText.split('\n')[0] || enrichedCtx1.news.snippet || '';
  console.log(
    `   OK: Grounded via ${enrichedCtx1.groundingMode} (${briefFirstLine.slice(0, 120)}); Deleuze reading verified ("${deleuzeReading.headline}").`
  );

  console.log('4. Checking live Selection Agent, articleQuote & SQLite cache...');
  const selection1 = await selectThinkersForNews({ news: customStory, forceRefresh: true });
  assert.notEqual(selection1.provider, 'fallback', 'Expected live LLM provider, got fallback');
  assert.ok(selection1.newsSummary.length > 20, 'Expected substantive newsSummary');
  assert.ok(selection1.articleQuote?.text && selection1.articleQuote?.source && selection1.articleQuote?.thinkerName, 'Expected verified articleQuote');
  const aqThinker = THINKER_MAP[selection1.articleQuote.thinkerId];
  assert.ok(
    aqThinker?.quotes?.some(
      (q) => q.text === selection1.articleQuote.text && q.source === selection1.articleQuote.source
    ),
    'articleQuote must match a verified quote verbatim from THINKER_MAP'
  );
  assert.equal(
    selection1.recommended.length,
    2,
    `Expected exactly 2 recommended thinkers, got ${selection1.recommended.length}`
  );
  for (const r of selection1.recommended) {
    assert.ok(r.hook && r.hook.length > 5, `Expected plain-English hook for ${r.thinkerId}`);
  }
  const recIds = new Set(selection1.recommended.map((r) => r.thinkerId));
  assert.equal(recIds.size, selection1.recommended.length, 'Recommended thinkers must be distinct');
  assert.ok(selection1.blindsided?.thinkerId, 'Expected a blindsided thinker');
  assert.ok(selection1.blindsided.hook && selection1.blindsided.hook.length > 5, 'Expected plain-English hook for blindsided thinker');
  assert.ok(!recIds.has(selection1.blindsided.thinkerId), 'Blindsided thinker must be distinct from recommended');

  const selectionCached = await selectThinkersForNews({ news: customStory, forceRefresh: false });
  assert.equal(selectionCached.cached, true, 'Repeat selection call should hit SQLite cache');
  console.log(
    `   OK: Selection via ${selection1.provider}/${selection1.model}: [${[...recIds].join(', ')}], blindsided: ${selection1.blindsided.thinkerId}`
  );

  console.log('5. Checking live Reading Agent (third-person, textual mechanisms, quote, blindsided & stickyNote)...');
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
  assert.ok(recReading.quote?.text && recReading.quote?.source, 'Expected contextual essay quote');
  assert.ok(
    THINKER_MAP[recPick.thinkerId]?.quotes?.some(
      (q) => q.text === recReading.quote.text && q.source === recReading.quote.source
    ),
    'recReading.quote must match a verified quote verbatim from THINKER_MAP'
  );
  assert.ok(Array.isArray(recReading.reading) && recReading.reading.length === 3, 'Expected 3-paragraph prose');
  const joinedEssay = recReading.reading.join('\n');
  assert.ok(
    !/^(I |In my view,|As [A-Z][a-z]+, I )/i.test(joinedEssay.trim()),
    'Essay must be third-person analytical prose, not first-person roleplay'
  );
  assert.ok(recReading.blindsidedNote?.text?.length > 20, 'Expected blind spot note');
  assert.ok(recReading.modernTwist?.title && recReading.modernTwist?.text?.length > 20, 'Expected modernTwist');
  assert.ok(recReading.stickyNote && recReading.stickyNote.length > 10, 'Expected stickyNote');
  assert.equal(typeof recReading.advice?.isProbant, 'boolean', 'Expected boolean advice.isProbant');

  const blindReading = await generateThinkerReading({
    news: customStory,
    thinkerId: selection1.blindsided.thinkerId,
    role: 'blindsided',
    selectionReason: selection1.blindsided.whyBlindsided,
    forceRefresh: true,
  });
  assert.notEqual(blindReading.provider, 'fallback', 'Expected live LLM reading for blindsided thinker');
  assert.ok(
    THINKER_MAP[selection1.blindsided.thinkerId]?.quotes?.some(
      (q) => q.text === blindReading.quote?.text && q.source === blindReading.quote?.source
    ),
    'blindReading.quote must match a verified quote verbatim from THINKER_MAP'
  );
  assert.ok(blindReading.blindsidedNote.heading?.trim().length > 5, 'Expected blindsided heading');
  assert.ok(blindReading.modernTwist?.title && blindReading.modernTwist?.text?.length > 20, 'Expected modernTwist for blindsided reading');
  assert.ok(blindReading.stickyNote && blindReading.stickyNote.length > 10, 'Expected stickyNote for blindsided reading');
  assert.equal(blindReading.reading.length, 3, 'Expected 3-paragraph blindsided reading');

  const recReadingCached = await generateThinkerReading({
    news: customStory,
    thinkerId: recPick.thinkerId,
    role: 'recommended',
    forceRefresh: false,
  });
  assert.equal(recReadingCached.cached, true, 'Repeat reading call should hit SQLite cache');
  console.log(
    `   OK: Readings via ${recReading.provider}/${recReading.model} (quote=${recReading.quote.source}; advice.isProbant=${recReading.advice.isProbant}).`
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
