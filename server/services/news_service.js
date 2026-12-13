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

const NEWS_CACHE = new TTLCache(15 * 60 * 1000);

const FEED_BUCKETS = [
  {
    category: 'World',
    url: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en',
  },
  {
    category: 'Economy',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      'central bank OR inflation OR interest rates OR tariffs OR economy OR labor'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
  {
    category: 'Society',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      'election OR culture OR democracy OR protest OR religion OR heritage OR Europe OR France'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
  {
    category: 'Tech',
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(
      'artificial intelligence OR surveillance OR social media OR science OR censorship'
    )}&hl=en-US&gl=US&ceid=US:en`,
  },
];

const EXCLUDED_NEWS_PATTERNS = [
  /\b(nba|nfl|mlb|nhl|wnba|ncaa|ufc|pga|nascar|f1|formula 1|premier league|champions league|la liga|serie a|bundesliga|fifa|uefa)\b/i,
  /\b(touchdown|quarterback|playoffs|super bowl|world series|stanley cup|grand slam|hat trick|box score|batting average|free agency|draft pick|injury report)\b/i,
  /\b(kardashian|red carpet|box office|grammys|oscars|emmys|bachelor|love island|billboard hot 100)\b/i,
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

function splitTitleAndPublisher(rawTitle, explicitSource) {
  const title = stripTagsAndNormalize(rawTitle);
  const sourceClean = stripTagsAndNormalize(explicitSource);
  if (!title) return { title: '', source: sourceClean || 'News Wire' };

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
    source: sourceClean || 'News Wire',
  };
}

function makeStoryId(title, url = '', category = '') {
  return `news_${crypto
    .createHash('sha1')
    .update(`${title}|${url}|${category}`)
    .digest('hex')
    .slice(0, 12)}`;
}

export function isNonSubstantiveNews(title = '', snippet = '') {
  const hay = `${title} ${snippet}`;
  return EXCLUDED_NEWS_PATTERNS.some((rx) => rx.test(hay));
}

export function parseRssXml(xml, category = 'World') {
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

    const { title, source } = splitTitleAndPublisher(rawTitle, rawSource);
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

    if (isNonSubstantiveNews(title, snippet)) continue;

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
  const parsed = parseRssXml(xml, bucket.category);
  parsed.sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  return parsed.slice(0, 9);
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
    const settled = await Promise.allSettled(FEED_BUCKETS.map((b) => fetchBucket(b)));
    const bucketStories = [];
    const errors = [];

    for (let i = 0; i < settled.length; i++) {
      if (settled[i].status === 'fulfilled') {
        bucketStories.push(settled[i].value);
      } else {
        bucketStories.push([]);
        errors.push(settled[i].reason?.message || `${FEED_BUCKETS[i].category} failed`);
      }
    }

    const interleaved = interleaveBuckets(bucketStories);
    const deduped = dedupeStories(interleaved).slice(0, 28);

    const status = deduped.length > 0 ? 'live' : 'fallback';
    const stories = deduped.length > 0 ? deduped : OFFLINE_FALLBACK_STORIES;

    payload = {
      updatedAt: new Date().toISOString(),
      status,
      errors,
      stories,
    };
    NEWS_CACHE.set('live_news_all', payload);
  }

  const filteredStories =
    normalizedCategory === 'All'
      ? payload.stories
      : payload.stories.filter((s) => s.category === normalizedCategory);

  return {
    updatedAt: payload.updatedAt,
    status: payload.status,
    categories: NEWS_CATEGORIES,
    activeCategory: normalizedCategory,
    stories: filteredStories,
  };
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
    const host = extracted.source || check.hostname.replace(/^www\./i, '');
    const title = extracted.title || `Article from ${host}`;
    const snippet =
      extracted.description ||
      (extracted.excerpt ? `${extracted.excerpt.slice(0, 210)}…` : `Submitted link from ${host}`);

    return {
      id: makeStoryId(title, check.url, 'Custom'),
      title,
      source: host,
      url: check.url,
      publishedAt: new Date().toISOString(),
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
