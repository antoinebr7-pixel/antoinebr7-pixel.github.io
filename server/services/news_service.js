/**
 * Live News Extraction Service (Google News RSS + SSRF-Guarded Custom Article Fetcher).
 *
 * Strictly zero numeric market metrics, prices, or odds.
 */

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { TTLCache } from '../cache.js';

const USER_AGENT =
  'Mozilla/5.0 (compatible; AtlasThinkers/1.0; +https://github.com/antoinebr7-pixel/Atlas)';

export const NEWS_CATEGORIES = ['All', 'World', 'Economy', 'Society', 'Tech'];

export const NEWS_REFRESH_MINUTES = Math.max(
  5,
  Number(process.env.NEWS_REFRESH_MINUTES || 15)
);
const NEWS_REFRESH_INTERVAL_MS = NEWS_REFRESH_MINUTES * 60 * 1000;
const NEWS_CACHE = new TTLCache(NEWS_REFRESH_INTERVAL_MS);
let inFlightRefreshPromise = null;
let schedulerStarted = false;

const FEED_BUCKETS = [
  {
    category: 'World',
    defaultSource: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  },
  {
    category: 'World',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
  },
  {
    category: 'Economy',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml',
  },
  {
    category: 'Economy',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      '(inflation OR "interest rates" OR tariffs OR "central bank" OR labor OR "artificial intelligence" OR productivity OR antitrust) (site:wsj.com OR site:ft.com OR site:economist.com OR site:reuters.com OR site:bloomberg.com) when:7d'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
  {
    category: 'Society',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Education.xml',
  },
  {
    category: 'Society',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      '(education OR university OR democracy OR culture OR tradition OR generation OR identity OR ethics OR Europe) (site:newyorker.com OR site:theatlantic.com OR site:economist.com OR site:npr.org OR site:wsj.com) when:7d'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
  {
    category: 'Tech',
    defaultSource: 'Quanta Magazine',
    url: 'https://api.quantamagazine.org/feed/',
  },
  {
    category: 'Tech',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      '("artificial intelligence" OR AI OR math OR science OR research OR university OR surveillance OR uncertainty) (site:wsj.com OR site:reuters.com OR site:nature.com OR site:theatlantic.com OR site:npr.org) when:7d'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
];

const EXCLUDED_NEWS_PATTERNS = [
  /\b(nba|nfl|mlb|nhl|wnba|ncaa|ufc|pga|nascar|f1|formula 1|premier league|champions league|la liga|serie a|bundesliga|fifa|uefa)\b/i,
  /\b(touchdown|quarterback|playoffs|super bowl|world series|stanley cup|grand slam|hat trick|box score|batting average|free agency|draft pick|injury report)\b/i,
  /\b(kardashian|red carpet|box office|grammys|oscars|emmys|bachelor|love island|billboard hot 100)\b/i,
  /\b(internship|job opening|hiring now|apply now|paid .* opportunity|webinar|press release|sponsored|podcast episode)\b/i,
  /\b(side hustle|passive income|millionaire by|how to make \$|price outlook|price prediction|stocks to buy|best stocks)\b/i,
  /\b(team up for .* coverage|parish voters|tax renewal|school board runoff|climbs national rankings|social media channels rank|watch live:|live updates?:)\b/i,
  /\b(facebook|instagram|tiktok|reddit|youtube)\b/i,
];

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from',
  'as', 'is', 'are', 'was', 'were', 'be', 'will', 'has', 'have', 'that', 'this', 'its', 'it',
  'over', 'after', 'into', 'amid', 'new', 'says', 'say', 'how', 'why', 'what', 'could', 'would',
]);

const OFFLINE_FALLBACK_STORIES = [
  {
    id: 'fallback_fed_rates',
    title: 'Central banks weigh holding interest rates higher for longer despite slowing hiring',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Policymakers debate whether persistent price pressures justify keeping borrowing costs elevated even as wage momentum cools.',
    category: 'Economy',
  },
  {
    id: 'fallback_french_canon',
    title: 'French election debate collides with nostalgic heritage banquets celebrating old provincial life',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Voters divided over European integration and rapid modernization rally around culinary tradition and national memory.',
    category: 'Society',
  },
  {
    id: 'fallback_ukraine_ceasefire',
    title: 'Russia-Ukraine diplomatic talks stall over territorial guarantees and European security architecture',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Negotiators clash over deterrence, sovereignty, and whether bilateral power realities outweigh international treaty commitments.',
    category: 'World',
  },
  {
    id: 'fallback_ai_math_education',
    title: 'Universities redesign math and humanities exams as AI forces oral assessments and deep uncertainty over human learning',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'With take-home proofs rendered untenable, faculty adopt chalkboard oral exams while questioning what rigorous study means when machines solve hardest problems.',
    category: 'Tech',
  },
  {
    id: 'fallback_ai_moderation',
    title: 'Governments and tech platforms clash over algorithmic age verification and AI speech rules',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Regulators propose mandatory identity and model audits while civil-liberties groups warn of quiet normalization and censorship.',
    category: 'Tech',
  },
  {
    id: 'fallback_china_tariffs',
    title: 'Industrial tariffs reshape global manufacturing supply chains as countries prioritize resilience',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Trade blocs reorient around strategic autonomy, altering labor politics and consumer costs across Western and Asian economies.',
    category: 'Economy',
  },
  {
    id: 'fallback_youth_screens',
    title: 'Schools move to restrict smartphones as generational rift over digital attention widens',
    source: 'Editorial Wire',
    url: '',
    publishedAt: '',
    snippet: 'Educators and parents debate whether adolescent anxiety reflects new media habits or deeper institutional shifts.',
    category: 'Society',
  },
];

export function decodeHtmlEntities(str = '') {
  if (!str) return '';
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#0*39;|&#x0*27;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function stripTagsAndNormalize(raw = '') {
  if (!raw) return '';
  const decoded = decodeHtmlEntities(raw);
  const withoutTags = decoded.replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function extractTagValue(block, tagName) {
  const rx = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

function splitTitleAndPublisher(rawTitle, explicitSource, defaultSource = 'News Wire') {
  const title = stripTagsAndNormalize(rawTitle);
  const sourceClean = stripTagsAndNormalize(explicitSource);
  if (!title) return { title: '', source: sourceClean || defaultSource };

  const lastDashIdx = title.lastIndexOf(' - ');
  if (lastDashIdx > 12) {
    const candidateHead = title.slice(0, lastDashIdx).trim();
    const candidatePub = title.slice(lastDashIdx + 3).trim();
    if (candidatePub && candidatePub.length <= 64) {
      if (!sourceClean || candidatePub.toLowerCase() === sourceClean.toLowerCase()) {
        return {
          title: candidateHead,
          source: sourceClean || candidatePub,
        };
      }
    }
  }

  return {
    title,
    source: sourceClean || defaultSource,
  };
}

function makeStoryId(title, url = '', category = '') {
  return `news_${crypto
    .createHash('sha1')
    .update(`${title}|${url}|${category}`)
    .digest('hex')
    .slice(0, 12)}`;
}

const SOCIAL_AGGREGATOR_SOURCE_RX = /^(facebook|instagram|tiktok|reddit|youtube|x|twitter)$/i;

export function isNonSubstantiveNews(title = '', snippet = '', source = '') {
  if (SOCIAL_AGGREGATOR_SOURCE_RX.test(String(source || '').trim())) {
    return true;
  }
  const hay = `${title} ${snippet} ${source}`;
  return EXCLUDED_NEWS_PATTERNS.some((rx) => rx.test(hay));
}

export function parseRssXml(xml, category = 'World', defaultSource = 'News Wire') {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const itemRx = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRx.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = extractTagValue(block, 'title');
    const rawLink = extractTagValue(block, 'link') || extractTagValue(block, 'guid');
    const rawPubDate =
      extractTagValue(block, 'pubDate') ||
      extractTagValue(block, 'dc:date') ||
      extractTagValue(block, 'published');
    const rawDescription = extractTagValue(block, 'description');
    const rawSource = extractTagValue(block, 'source');

    const { title, source } = splitTitleAndPublisher(rawTitle, rawSource, defaultSource);
    const url = decodeHtmlEntities(rawLink).trim();
    if (!title || !/^https?:\/\//i.test(url)) continue;

    let publishedAt = '';
    if (rawPubDate) {
      const parsedMs = Date.parse(stripTagsAndNormalize(rawPubDate));
      publishedAt = Number.isNaN(parsedMs)
        ? stripTagsAndNormalize(rawPubDate)
        : new Date(parsedMs).toISOString();
    }

    let snippet = stripTagsAndNormalize(rawDescription);
    if (snippet && snippet.toLowerCase().startsWith(title.toLowerCase())) {
      snippet = snippet.slice(title.length).replace(/^[\s\-–—·]+/, '').trim();
    }
    if (snippet && snippet.toLowerCase() === source.toLowerCase()) {
      snippet = '';
    }
    if (snippet.length > 220) {
      snippet = `${snippet.slice(0, 217).trimEnd()}…`;
    }

    if (isNonSubstantiveNews(title, snippet, source)) continue;

    items.push({
      id: makeStoryId(title, url, category),
      title,
      source,
      url,
      publishedAt,
      snippet,
      category,
    });
  }

  return items;
}

function titleTokens(title = '') {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : inter / union;
}

function dedupeStories(stories) {
  const kept = [];
  const tokenSets = [];
  const exactNorms = new Set();

  for (const s of stories) {
    const norm = s.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!norm || exactNorms.has(norm)) continue;

    const tokens = titleTokens(s.title);
    const isDuplicate = tokenSets.some((prev) => jaccardSimilarity(prev, tokens) >= 0.62);
    if (isDuplicate) continue;

    exactNorms.add(norm);
    tokenSets.push(tokens);
    kept.push(s);
  }
  return kept;
}

const EDITORIAL_SOURCE_PATTERN =
  /\b(wsj|wall street journal|new york times|new yorker|financial times|the economist|the atlantic|quanta magazine|reuters|ap news|associated press|bbc|npr|pbs|the guardian|washington post|bloomberg|politico|al jazeera|le monde|nature|science|aeon|rand|mit technology review|wired|boston globe|cbs news|abc news|cnn|knowledge at wharton|chalkbeat|the 74)\b/i;

const EDITORIAL_THEME_PATTERNS = [
  /\b(education|university|universities|harvard|school|schools|classroom|students|teachers|math|literacy|learning|campus|academic)\b/i,
  /\b(artificial intelligence|\bai\b|algorithm|algorithms|automation|surveillance|social media|smartphone|smartphones)\b/i,
  /\b(society|social change|generation|work|labor|democracy|culture|heritage|trust|institution|loneliness|human|children|youth)\b/i,
  /(\?|\b(future|uncertain|uncertainty|existential|crisis|dilemma|problem|question|debate|reshapes?|upend(?:s|ed)?|ban(?:s|ning)?|ethics|truth|meaning|can't solve|isn't ready)\b)/i,
];

function scoreEditorialDepth(story) {
  let weight = 0;

  const pubMs = Date.parse(story.publishedAt || '');
  if (!Number.isNaN(pubMs)) {
    const ageHours = Math.max(0, (Date.now() - pubMs) / (1000 * 60 * 60));
    if (ageHours <= 12) weight += 3;
    else if (ageHours <= 36) weight += 2;
    else if (ageHours <= 72) weight += 1;
    else if (ageHours > 168) weight -= 2;
  }

  if (EDITORIAL_SOURCE_PATTERN.test(story.source || '')) {
    weight += 3;
  }

  const hay = `${story.title || ''} ${story.snippet || ''}`;
  let themeHits = 0;
  for (const rx of EDITORIAL_THEME_PATTERNS) {
    if (rx.test(hay)) themeHits += 1;
  }
  weight += Math.min(5, themeHits);

  return weight;
}

function compareStoriesByDepthThenDate(a, b) {
  const diff = scoreEditorialDepth(b) - scoreEditorialDepth(a);
  if (diff !== 0) return diff;
  return (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
}

async function fetchBucket(bucket, timeoutMs = 8000) {
  const res = await fetch(bucket.url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`RSS HTTP ${res.status} for ${bucket.category}`);
  }
  const xml = await res.text();
  const parsed = parseRssXml(xml, bucket.category, bucket.defaultSource);
  parsed.sort(compareStoriesByDepthThenDate);
  return parsed.slice(0, 16);
}

function interleaveBuckets(bucketArrays) {
  const out = [];
  const maxLen = Math.max(0, ...bucketArrays.map((arr) => arr.length));
  for (let i = 0; i < maxLen; i++) {
    for (const arr of bucketArrays) {
      if (arr[i]) out.push(arr[i]);
    }
  }
  return out;
}

async function fetchAndCacheAllNews() {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    const settled = await Promise.allSettled(FEED_BUCKETS.map((b) => fetchBucket(b)));
    const byCategory = new Map([
      ['World', []],
      ['Tech', []],
      ['Society', []],
      ['Economy', []],
    ]);
    const errors = [];

    for (let i = 0; i < settled.length; i++) {
      const cat = FEED_BUCKETS[i].category;
      if (settled[i].status === 'fulfilled') {
        const list = byCategory.get(cat) || [];
        list.push(...settled[i].value);
        byCategory.set(cat, list);
      } else {
        errors.push(settled[i].reason?.message || `${cat} failed`);
      }
    }

    const orderedCategories = ['World', 'Tech', 'Society', 'Economy'];
    const balancedBuckets = orderedCategories.map((cat) => {
      const merged = byCategory.get(cat) || [];
      merged.sort(compareStoriesByDepthThenDate);
      return dedupeStories(merged).slice(0, 8);
    });

    const interleaved = interleaveBuckets(balancedBuckets);
    const deduped = dedupeStories(interleaved).slice(0, 28);

    const status = deduped.length > 0 ? 'live' : 'fallback';
    const stories = deduped.length > 0 ? deduped : OFFLINE_FALLBACK_STORIES;
    const nowMs = Date.now();

    const payload = {
      updatedAt: new Date(nowMs).toISOString(),
      nextRefreshAt: new Date(nowMs + NEWS_REFRESH_INTERVAL_MS).toISOString(),
      refreshIntervalMinutes: NEWS_REFRESH_MINUTES,
      status,
      errors,
      stories,
    };
    NEWS_CACHE.set('live_news_all', payload);
    return payload;
  })();

  try {
    return await inFlightRefreshPromise;
  } finally {
    inFlightRefreshPromise = null;
  }
}

/**
 * Fetches live non-sports news across World, Economy, Society, and Tech.
 */
export async function getLiveNews({ category = 'All', forceRefresh = false } = {}) {
  const normalizedCategory = NEWS_CATEGORIES.includes(category) ? category : 'All';

  let payload = null;
  if (!forceRefresh) {
    const cached = NEWS_CACHE.get('live_news_all');
    if (cached && !cached.stale) {
      payload = cached.value;
    }
  }

  if (!payload) {
    payload = await fetchAndCacheAllNews();
  }

  const filteredStories =
    normalizedCategory === 'All'
      ? payload.stories
      : payload.stories.filter((s) => s.category === normalizedCategory);

  return {
    updatedAt: payload.updatedAt,
    nextRefreshAt: payload.nextRefreshAt,
    refreshIntervalMinutes: payload.refreshIntervalMinutes,
    status: payload.status,
    categories: NEWS_CATEGORIES,
    activeCategory: normalizedCategory,
    stories: filteredStories,
  };
}

/**
 * Starts a non-blocking background RSS refresh loop (unref'd so tests/CLI scripts exit cleanly).
 */
export function startNewsRefreshScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  getLiveNews({ forceRefresh: false }).catch((err) => {
    console.warn('[news_service] Initial background warm-up failed:', err.message);
  });

  const timer = setInterval(() => {
    getLiveNews({ forceRefresh: true }).catch((err) => {
      console.warn('[news_service] Scheduled news refresh failed:', err.message);
    });
  }, NEWS_REFRESH_INTERVAL_MS);

  timer.unref?.();
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback, link-local, or reserved range.
 */
export function isPrivateIp(ip = '') {
  const clean = String(ip).split('%')[0].trim().toLowerCase();
  if (!clean) return true;

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('::ffff:')) {
      const tail = clean.slice('::ffff:'.length);
      if (net.isIPv4(tail)) return isPrivateIp(tail);
      const hexParts = tail.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          return isPrivateIp(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
        }
      }
    }
    const firstHextet = Number.parseInt(clean.split(':')[0] || '0', 16);
    if (!Number.isNaN(firstHextet)) {
      if ((firstHextet & 0xfe00) === 0xfc00) return true;
      if ((firstHextet & 0xffc0) === 0xfe80) return true;
      if ((firstHextet & 0xff00) === 0xff00) return true;
    }
    return false;
  }

  return true;
}

/**
 * Validates that a user-supplied URL is a public http/https destination (SSRF defense).
 */
export async function validatePublicHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, reason: 'Empty URL' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Invalid URL syntax' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: `Unsupported protocol: ${parsed.protocol}` };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Credentials inside URL are not permitted' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.arpa')
  ) {
    return { ok: false, reason: `Blocked internal hostname: ${hostname}` };
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      return { ok: false, reason: `Blocked private/reserved IP: ${hostname}` };
    }
    return { ok: true, url: parsed.toString(), hostname };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, reason: `DNS lookup returned no addresses for ${hostname}` };
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        return { ok: false, reason: `Hostname ${hostname} resolved to private IP ${rec.address}` };
      }
    }
  } catch (err) {
    return { ok: false, reason: `DNS lookup failed for ${hostname}: ${err.message}` };
  }

  return { ok: true, url: parsed.toString(), hostname };
}

async function readStreamWithLimit(res, maxBytes) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const remaining = maxBytes - total;
      if (remaining <= 0) {
        await reader.cancel().catch(() => {});
        break;
      }
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

function extractArticleMetadataAndText(html = '') {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitleMatch = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
  );
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);

  const title = stripTagsAndNormalize(ogTitleMatch?.[1] || titleMatch?.[1] || '');
  const description = stripTagsAndNormalize(descMatch?.[1] || '');

  const cleanedHtml = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header\b[\s\S]*?<\/header>/gi, ' ');

  const text = stripTagsAndNormalize(cleanedHtml);
  return { title, description, text };
}

export async function fetchArticleContext(rawUrl, { timeoutMs = 8000, maxBytes = 1024 * 1024 } = {}) {
  let currentUrl = rawUrl;
  let res = null;

  for (let hop = 0; hop < 4; hop++) {
    const check = await validatePublicHttpUrl(currentUrl);
    if (!check.ok) {
      return { ok: false, blockedReason: check.reason, url: rawUrl };
    }
    currentUrl = check.url;

    try {
      res = await fetch(currentUrl, {
        redirect: 'manual',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      return { ok: false, url: currentUrl, note: err.message };
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) break;
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }
    break;
  }

  if (!res || !res.ok) {
    return {
      ok: false,
      url: currentUrl,
      source: new URL(currentUrl).hostname.replace(/^www\./i, ''),
      note: res ? `HTTP ${res.status}` : 'No response',
    };
  }

  const parsedHost = new URL(currentUrl).hostname.replace(/^www\./i, '');
  const contentType = String(res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
    return { ok: false, url: currentUrl, source: parsedHost, note: `Unsupported content type` };
  }

  const body = await readStreamWithLimit(res, maxBytes);
  const { title, description, text } = extractArticleMetadataAndText(body);
  return {
    ok: true,
    url: currentUrl,
    source: parsedHost,
    title,
    description,
    excerpt: text.slice(0, 2400),
  };
}

function extractReadableSlugFromUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return '';
    let last = decodeURIComponent(segments[segments.length - 1]);
    last = last.replace(/\.(html?|php|aspx?)$/i, '');
    last = last.replace(/-[a-f0-9]{6,}$/i, '').replace(/-\d{5,}$/i, '');
    return last.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

function isGenericBlockedTitle(title = '', host = '') {
  const trimmed = String(title || '').trim();
  if (!trimmed) return true;
  if (host && trimmed.toLowerCase() === host.toLowerCase()) return true;
  return /^(access denied|just a moment|attention required|403|401|subscribe|wsj\.com|nytimes\.com|ft\.com|robot or human|please verify)/i.test(
    trimmed
  );
}

const UPPERCASE_SLUG_TOKENS = new Set(['ai', 'us', 'uk', 'eu', 'un']);

function formatReadableSlugTitle(slug = '') {
  return String(slug || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (UPPERCASE_SLUG_TOKENS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

async function lookupPublicHeadlineViaRss(host, slugQuery, timeoutMs = 6000) {
  const fetchQuery = async (q) => {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(rssUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssXml(xml, 'Custom');
  };

  if (host && slugQuery) {
    const siteItems = await fetchQuery(`site:${host} ${slugQuery}`);
    if (siteItems.length > 0) return siteItems[0];
  }

  if (slugQuery && slugQuery.split(/\s+/).length >= 3) {
    const broadItems = await fetchQuery(slugQuery);
    if (broadItems.length > 0) return broadItems[0];
  }

  return null;
}

/**
 * Turns either a user-submitted headline/event description OR a public URL into a clean story object.
 */
export async function buildCustomNewsItem(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    throw new Error('Please enter a news headline, event, or URL.');
  }

  const isUrl = /^https?:\/\/\S+$/i.test(trimmed);
  if (isUrl) {
    const check = await validatePublicHttpUrl(trimmed);
    if (!check.ok) {
      throw new Error(`Invalid or restricted URL: ${check.reason}`);
    }
    const extracted = await fetchArticleContext(check.url);
    let host = extracted.source || check.hostname.replace(/^www\./i, '');
    let title = extracted.title || '';
    let snippet =
      extracted.description ||
      (extracted.excerpt ? `${extracted.excerpt.slice(0, 210)}…` : '');
    let publishedAt = new Date().toISOString();

    if (!extracted.ok || isGenericBlockedTitle(title, host)) {
      const slugQuery = extractReadableSlugFromUrl(check.url);
      if (slugQuery) {
        const rssMatch = await lookupPublicHeadlineViaRss(host, slugQuery).catch(() => null);
        if (rssMatch?.title) {
          title = rssMatch.title;
          if (rssMatch.source) host = rssMatch.source;
          if (rssMatch.snippet) snippet = rssMatch.snippet;
          if (rssMatch.publishedAt) publishedAt = rssMatch.publishedAt;
        } else if (isGenericBlockedTitle(title, host)) {
          title = formatReadableSlugTitle(slugQuery);
        }
        if (!snippet) {
          snippet = `Referenced article from ${host} (${formatReadableSlugTitle(slugQuery)}).`;
        }
      }
    }

    if (!title) title = `Article from ${host}`;
    if (!snippet) snippet = `Submitted link from ${host}`;

    return {
      id: makeStoryId(title, check.url, 'Custom'),
      title,
      source: host,
      url: check.url,
      publishedAt,
      snippet,
      articleExcerpt: extracted.excerpt || '',
      category: 'Custom',
    };
  }

  return {
    id: makeStoryId(trimmed, '', 'Custom'),
    title: trimmed,
    source: 'Custom Topic',
    url: '',
    publishedAt: new Date().toISOString(),
    snippet: '',
    category: 'Custom',
  };
}
