import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { parseRssXml, validatePublicHttpUrl } from './connectors/news_rss.js';
import {
  extractJsonObject,
  matchBestContractForHeadline,
  runBookNewsLens,
  runBookNewsComparison,
  refreshDailyNewsEdition,
  getEditionStatus,
} from './services/news_lens_agent.js';
import { fetchMacroAssets } from './connectors/macro.js';
import { runSynthesisPipeline } from './pipeline/index.js';

// 1. RSS XML parsing tests (CDATA, HTML entities, publisher suffix splitting, malformed XML)
const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title><![CDATA[Oil jumps &amp; Fed signals pause &#39;for now&#39; - Financial Times]]></title>
    <link>https://www.ft.com/content/sample-1</link>
    <pubDate>Fri, 11 Dec 2026 15:30:00 GMT</pubDate>
    <description><![CDATA[<a href="https://www.ft.com/content/sample-1">Read full story</a> Crude rises &mdash; yields steady.]]></description>
    <source url="https://www.ft.com">Financial Times</source>
  </item>
  <item>
    <title>Taiwan chip plants expand capacity - Reuters</title>
    <link>https://www.reuters.com/tech/sample-2</link>
    <pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate>
    <description>Semiconductor supply chains diversify across Pacific allies.</description>
  </item>
</channel></rss>`;

const parsedItems = parseRssXml(sampleXml);
assert.equal(parsedItems.length, 2, 'Expected 2 parsed RSS items');
assert.equal(parsedItems[0].title, "Oil jumps & Fed signals pause 'for now'");
assert.equal(parsedItems[0].source, 'Financial Times');
assert.ok(!parsedItems[0].snippet.includes('<a '), 'Expected HTML stripped from snippet');
assert.equal(parsedItems[1].title, 'Taiwan chip plants expand capacity');
assert.equal(parsedItems[1].source, 'Reuters');
assert.deepEqual(parseRssXml('not valid xml'), []);
assert.deepEqual(parseRssXml(''), []);
console.log('✓ parseRssXml tests passed');

// 2. SSRF URL validation tests
const blockedUrls = [
  'http://localhost:3001/api/overview',
  'http://127.0.0.1:8080/admin',
  'http://169.254.169.254/latest/meta-data',
  'file:///etc/passwd',
  'http://[::1]:3001/',
];
for (const u of blockedUrls) {
  const res = await validatePublicHttpUrl(u);
  assert.equal(res.ok, false, `Expected blocked URL: ${u}`);
}
const publicRes = await validatePublicHttpUrl('https://example.com/news');
assert.equal(publicRes.ok, true, `Expected public URL allowed: ${publicRes.reason || ''}`);
console.log('✓ SSRF validatePublicHttpUrl tests passed');

// 3. JSON extraction tests
const fenced = `Here is the analysis:\n\`\`\`json\n{"overallFitScore": 77, "note": "braces {inside} string"}\n\`\`\`\nDone.`;
const extracted = extractJsonObject(fenced);
assert.equal(extracted.overallFitScore, 77);
assert.equal(extracted.note, 'braces {inside} string');
assert.equal(extractJsonObject('no json here'), null);
console.log('✓ extractJsonObject tests passed');

// 4. End-to-end single-book News Lens (allowLiveFetch) + SQLite cache test
const macro = await fetchMacroAssets();
const pipeline = await runSynthesisPipeline({ rawMarkets: [], macro });
const books = pipeline.theoryReferee.frameworks;
const zeihan = books.find((b) => b.id === 'book_end_of_world_beginning');
const dalio = books.find((b) => b.id === 'book_changing_world_order');
assert.ok(zeihan && dalio, 'Expected Zeihan and Dalio books in 105-work catalog');

const capturedSteps = [];
const uniqueTopic = `Hormuz shipping test ${Date.now()}`;
const evZeihan = pipeline.evidenceMap.find((e) => e.id === zeihan.id)?.contracts || [];
const evDalio = pipeline.evidenceMap.find((e) => e.id === dalio.id)?.contracts || [];

const lens1 = await runBookNewsLens({
  book: zeihan,
  topic: uniqueTopic,
  boundContracts: evZeihan,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
  allowLiveFetch: true,
  onStep: (st) => capturedSteps.push(st),
});

assert.ok(capturedSteps.length >= 3, `Expected >=3 trace steps, got ${capturedSteps.length}`);
assert.ok(lens1.overallFitScore >= 0 && lens1.overallFitScore <= 100);
assert.ok(lens1.overallVerdict);
assert.ok(Array.isArray(lens1.stories) && lens1.stories.length >= 3);
for (const s of lens1.stories) {
  assert.ok(['EXPLAINS_WELL', 'PARTIAL_FIT', 'CONTRADICTS', 'BLIND_SPOT'].includes(s.fit));
  assert.ok(s.bookExplanation && s.whatWorks && s.whatDoesNotWork);
}
assert.ok(lens1.uniqueLensInsight && lens1.uniqueLensInsight.length > 20, 'Expected uniqueLensInsight on single report');
assert.equal(lens1.cached, false);

const lens2 = await runBookNewsLens({
  book: zeihan,
  topic: uniqueTopic,
  boundContracts: evZeihan,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: false,
  allowLiveFetch: true,
});
assert.equal(lens2.cached, true, 'Expected second identical News Lens call to hit SQLite cache');
console.log('✓ runBookNewsLens + SQLite caching tests passed');

// 5. End-to-end 2-book side-by-side comparison test (allowLiveFetch)
const cmpTopic = `Dollar debt and supply chains ${Date.now()}`;
const cmp = await runBookNewsComparison({
  bookA: zeihan,
  bookB: dalio,
  topic: cmpTopic,
  boundContractsA: evZeihan,
  boundContractsB: evDalio,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: true,
  allowLiveFetch: true,
});
assert.ok(['bookA', 'bookB', 'split'].includes(cmp.headToHead.winner));
assert.ok(Array.isArray(cmp.headToHead.whereBothAgree) && cmp.headToHead.whereBothAgree.length >= 1);
assert.ok(cmp.headToHead.coreClash && cmp.headToHead.sharedBlindSpot);
assert.ok(cmp.headToHead.uniqueLensInsight && cmp.headToHead.uniqueLensInsight.length > 20, 'Expected uniqueLensInsight on comparison headToHead');
assert.ok(cmp.bookA.id === zeihan.id && cmp.bookB.id === dalio.id);
assert.ok(Array.isArray(cmp.storyComparisons) && cmp.storyComparisons.length >= 3);
for (const sc of cmp.storyComparisons) {
  assert.ok(sc.headline && sc.bookA?.bookExplanation && sc.bookB?.bookExplanation);
}
console.log('✓ runBookNewsComparison tests passed');

// 5b. Regression tests for contract matching & China canon bindings
const chang = books.find((b) => b.id === 'book_coming_collapse_china');
assert.ok(chang, 'Expected book_coming_collapse_china in catalog');
const evChang = pipeline.evidenceMap.find((e) => e.id === chang.id)?.contracts || [];
assert.ok(
  !evChang.some((c) => /iran/i.test(c.title || '')),
  'Coming Collapse of China must not bind Iran regime contracts'
);

const trumpTradeCross = matchBestContractForHeadline(
  'Trump Says US Will Extend Its Trade Truce With China',
  [],
  [{ id: 'pm_trump_out', title: 'Trump out as President before 2027?', probability: 0.5, source: 'Polymarket' }, ...pipeline.markets],
  pipeline.quantSummary
);
assert.ok(
  !trumpTradeCross.includes('Trump out as President'),
  `Trade truce headline must not bind presidential removal market: ${trumpTradeCross}`
);

const xiMeetCross = matchBestContractForHeadline(
  'China says it will aim for more balanced trade, as another Trump-Xi meet looms',
  [],
  [{ id: 'pm_fed_jan', title: 'Will the Fed increase interest rates by 25 bps after the January 2027 meeting?', probability: 73.5, source: 'Polymarket' }],
  pipeline.quantSummary
);
assert.ok(
  !xiMeetCross.includes('January 2027 meeting'),
  `Subword meet/meeting must not match Fed contract: ${xiMeetCross}`
);

const taiwanCross = matchBestContractForHeadline(
  "Can hurting China’s economy save Taiwan?",
  evChang,
  [{ id: 'pm_iran_regime', title: 'Will the Iranian regime fall before 2027?', probability: 1.1, source: 'Polymarket' }],
  pipeline.quantSummary
);
assert.ok(
  !taiwanCross.includes('Iranian regime'),
  `Taiwan/China headline must not cross-check Iranian regime market: ${taiwanCross}`
);

const hormuzCross = matchBestContractForHeadline(
  'Strait of Hormuz shipping disruption deepens energy shock',
  [],
  [{ id: 'pm_hormuz', title: 'Will Strait of Hormuz traffic return to normal by December 31?', probability: 3, source: 'Polymarket' }],
  pipeline.quantSummary
);
assert.ok(hormuzCross.includes('Hormuz'), `Relevant Hormuz contract should match: ${hormuzCross}`);
console.log('✓ Contract matcher & China canon regression tests passed');

// 6. Twice-Daily Edition Snapshot Refresh test
const editionRefresh = await refreshDailyNewsEdition({
  overview: {
    updatedAt: pipeline.asOf,
    markets: pipeline.markets,
    pipeline: { ...pipeline, theoryReferee: { frameworks: [] } },
  },
  force: true,
});
assert.equal(editionRefresh.refreshed, true);
assert.equal(editionRefresh.edition.ready, true);
assert.equal(editionRefresh.edition.topicCount, 5);
assert.equal(getEditionStatus().publicReadOnly, true);
console.log('✓ refreshDailyNewsEdition (5-topic daily snapshot) tests passed');

// 7. Live HTTP JSON + Read-Only Lockdown + Admin Refresh + SSE Server verification
const TEST_PORT = 3199;
const TEST_ADMIN_SECRET = 'test-secret-123';
const serverProc = spawn(process.execPath, ['server/index.js'], {
  env: {
    ...process.env,
    PORT: String(TEST_PORT),
    NODE_ENV: 'development',
    DISABLE_NEWS_SCHEDULER: '1',
    ADMIN_REFRESH_SECRET: TEST_ADMIN_SECRET,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Test server failed to become ready in time');
}

async function readSseResponse(res) {
  const text = await res.text();
  const events = [];
  for (const frame of text.split(/\r?\n\r?\n/)) {
    if (!frame.trim() || frame.trim().startsWith(':')) continue;
    let eventName = 'message';
    const dataLines = [];
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    }
    if (dataLines.length) {
      events.push({ event: eventName, data: JSON.parse(dataLines.join('\n')) });
    }
  }
  return events;
}

try {
  await waitForServer(`http://127.0.0.1:${TEST_PORT}/api/health`);

  // Edition status endpoint
  const edRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/news-lens/edition`);
  assert.equal(edRes.status, 200);
  const edJson = await edRes.json();
  assert.equal(edJson.publicReadOnly, true);
  assert.equal(edJson.ready, true);

  // Plain GET JSON single book News Lens
  const getSingleJsonRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens?topic=${encodeURIComponent("Today's Top News")}`
  );
  assert.equal(getSingleJsonRes.status, 200);
  assert.ok(getSingleJsonRes.headers.get('content-type')?.includes('application/json'));
  const singleJson = await getSingleJsonRes.json();
  assert.equal(singleJson.bookId, 'book_end_of_world_beginning');
  assert.ok(singleJson.stories.length >= 3);
  assert.ok(Array.isArray(singleJson.agentTrace) && singleJson.agentTrace.length >= 1);
  assert.equal(singleJson.fromDailyEdition, true);
  assert.equal(singleJson.edition.publicReadOnly, true);

  // Plain GET JSON 2-book comparison
  const getCompareJsonRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/news-lens/compare?bookAId=book_end_of_world_beginning&bookBId=book_changing_world_order&topic=${encodeURIComponent("Today's Top News")}`
  );
  assert.equal(getCompareJsonRes.status, 200);
  assert.ok(getCompareJsonRes.headers.get('content-type')?.includes('application/json'));
  const cmpJson = await getCompareJsonRes.json();
  assert.ok(cmpJson.storyComparisons.length >= 3);
  assert.ok(Array.isArray(cmpJson.agentTrace) && cmpJson.agentTrace.length >= 1);
  assert.equal(cmpJson.fromDailyEdition, true);
  assert.equal(cmpJson.edition.publicReadOnly, true);

  // Public POST cannot bypass read-only mode
  const forcedPostRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'China & Tariffs',
        articleUrl: 'https://example.com/blocked-live-fetch',
        forceRefresh: true,
      }),
    }
  );
  assert.equal(forcedPostRes.status, 200);
  const forcedPostJson = await forcedPostRes.json();
  assert.equal(forcedPostJson.fromDailyEdition, true, 'Public POST must remain read-only');
  assert.equal(forcedPostJson.articleUrl, null, 'Public POST must ignore custom articleUrl in read-only mode');

  // Admin refresh endpoint enforces ADMIN_REFRESH_SECRET
  const unauthAdminRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/admin/news-lens/refresh`, {
    method: 'POST',
  });
  assert.equal(unauthAdminRes.status, 401);

  const wrongAdminRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/admin/news-lens/refresh`, {
    method: 'POST',
    headers: { Authorization: 'Bearer wrong-secret' },
  });
  assert.equal(wrongAdminRes.status, 401);

  const okAdminRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/admin/news-lens/refresh`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TEST_ADMIN_SECRET}` },
  });
  assert.equal(okAdminRes.status, 200);
  const okAdminJson = await okAdminRes.json();
  assert.equal(okAdminJson.ok, true);
  assert.equal(okAdminJson.refreshed, true);

  // Verify SSE endpoints still function cleanly in read-only mode
  const getSingleSseRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens/stream?topic=${encodeURIComponent("Today's Top News")}`,
    { headers: { Accept: 'text/event-stream' } }
  );
  assert.equal(getSingleSseRes.status, 200);
  const getSingleEvents = await readSseResponse(getSingleSseRes);
  assert.ok(getSingleEvents.some((e) => e.event === 'step'));
  const getSingleComplete = getSingleEvents.find((e) => e.event === 'complete');
  assert.ok(getSingleComplete && getSingleComplete.data.stories.length >= 3);

  console.log('✓ Live JSON endpoints, Read-Only lockdown, Admin refresh auth & SSE fallback passed');
} finally {
  serverProc.kill('SIGTERM');
}
