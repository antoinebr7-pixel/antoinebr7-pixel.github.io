import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { parseRssXml, validatePublicHttpUrl } from './connectors/news_rss.js';
import {
  extractJsonObject,
  runBookNewsLens,
  runBookNewsComparison,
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

// 4. End-to-end single-book News Lens + 3h SQLite cache test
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
assert.equal(lens1.cached, false);

const lens2 = await runBookNewsLens({
  book: zeihan,
  topic: uniqueTopic,
  boundContracts: evZeihan,
  allMarkets: pipeline.markets,
  quantSummary: pipeline.quantSummary,
  asOf: pipeline.asOf,
  forceRefresh: false,
});
assert.equal(lens2.cached, true, 'Expected second identical News Lens call to hit SQLite cache');
console.log('✓ runBookNewsLens + SQLite caching tests passed');

// 5. End-to-end 2-book side-by-side comparison test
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
});
assert.ok(['bookA', 'bookB', 'split'].includes(cmp.headToHead.winner));
assert.ok(Array.isArray(cmp.headToHead.whereBothAgree) && cmp.headToHead.whereBothAgree.length >= 1);
assert.ok(cmp.headToHead.coreClash && cmp.headToHead.sharedBlindSpot);
assert.ok(cmp.bookA.id === zeihan.id && cmp.bookB.id === dalio.id);
assert.ok(Array.isArray(cmp.storyComparisons) && cmp.storyComparisons.length >= 3);
for (const sc of cmp.storyComparisons) {
  assert.ok(sc.headline && sc.bookA?.bookExplanation && sc.bookB?.bookExplanation);
}
console.log('✓ runBookNewsComparison tests passed');

// 6. Live HTTP + SSE Server endpoint verification
const TEST_PORT = 3199;
const serverProc = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: 'development' },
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

  const jsonRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic: uniqueTopic, forceRefresh: false }),
  });
  assert.equal(jsonRes.status, 200);
  const jsonPayload = await jsonRes.json();
  assert.equal(jsonPayload.bookId, 'book_end_of_world_beginning');
  assert.ok(jsonPayload.stories.length >= 3);

  const sseSingleRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens/stream`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ topic: `SSE live check ${Date.now()}`, forceRefresh: true }),
    }
  );
  assert.equal(sseSingleRes.status, 200);
  assert.ok(sseSingleRes.headers.get('content-type')?.includes('text/event-stream'));
  const singleEvents = await readSseResponse(sseSingleRes);
  assert.ok(singleEvents.some((e) => e.event === 'step'), 'Expected step SSE frames');
  const singleComplete = singleEvents.find((e) => e.event === 'complete');
  assert.ok(singleComplete && singleComplete.data.stories.length >= 3, 'Expected complete SSE frame with stories');

  const sseCmpRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/news-lens/compare/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({
      bookAId: 'book_end_of_world_beginning',
      bookBId: 'book_changing_world_order',
      topic: cmpTopic,
      forceRefresh: false,
    }),
  });
  assert.equal(sseCmpRes.status, 200);
  const cmpEvents = await readSseResponse(sseCmpRes);
  const cmpComplete = cmpEvents.find((e) => e.event === 'complete');
  assert.ok(
    cmpComplete && Array.isArray(cmpComplete.data.storyComparisons) && cmpComplete.data.storyComparisons.length >= 3,
    'Expected complete SSE frame with storyComparisons'
  );

  // Also verify standard GET SSE endpoints (used for keyless queries)
  const getSingleSseRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/books/book_end_of_world_beginning/news-lens/stream?topic=${encodeURIComponent(uniqueTopic)}`,
    { headers: { Accept: 'text/event-stream' } }
  );
  assert.equal(getSingleSseRes.status, 200);
  assert.ok(getSingleSseRes.headers.get('content-type')?.includes('text/event-stream'));
  const getSingleEvents = await readSseResponse(getSingleSseRes);
  assert.ok(getSingleEvents.some((e) => e.event === 'step'), 'Expected step SSE frame on GET single');
  const getSingleComplete = getSingleEvents.find((e) => e.event === 'complete');
  assert.ok(getSingleComplete && getSingleComplete.data.stories.length >= 3, 'Expected complete SSE frame on GET single');

  const getCmpSseRes = await fetch(
    `http://127.0.0.1:${TEST_PORT}/api/news-lens/compare/stream?bookAId=book_end_of_world_beginning&bookBId=book_changing_world_order&topic=${encodeURIComponent(cmpTopic)}`,
    { headers: { Accept: 'text/event-stream' } }
  );
  assert.equal(getCmpSseRes.status, 200);
  assert.ok(getCmpSseRes.headers.get('content-type')?.includes('text/event-stream'));
  const getCmpEvents = await readSseResponse(getCmpSseRes);
  assert.ok(getCmpEvents.some((e) => e.event === 'step'), 'Expected step SSE frame on GET compare');
  const getCmpComplete = getCmpEvents.find((e) => e.event === 'complete');
  assert.ok(
    getCmpComplete && Array.isArray(getCmpComplete.data.storyComparisons) && getCmpComplete.data.storyComparisons.length >= 3,
    'Expected complete SSE frame on GET compare'
  );

  console.log('✓ Live HTTP + SSE endpoints (GET & POST /news-lens/stream, /compare/stream) passed');
} finally {
  serverProc.kill('SIGTERM');
}
