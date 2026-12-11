/**
 * Free Google News RSS Connector + SSRF-Guarded Article Context Fetcher.
 * Zero external API keys or extra npm dependencies required.
 */

import dns from 'node:dns/promises';
import net from 'node:net';
import { isExcludedMarket } from '../filters.js';

const USER_AGENT =
  'Mozilla/5.0 (compatible; MeridianSignalAtlas/1.0; +https://github.com/antoinebr7-pixel/Atlas)';

const GOOGLE_NEWS_WORLD_RSS =
  'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from',
  'as', 'is', 'are', 'was', 'were', 'be', 'will', 'has', 'have', 'that', 'this', 'its', 'it',
  'over', 'after', 'into', 'amid', 'new', 'says', 'say', 'how', 'why', 'what', 'could', 'would',
]);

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
  // Decode once before stripping tags in case RSS escaped HTML inside <description>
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

/**
 * Parses RSS 2.0 / Google News XML into structured story items.
 */
export function parseRssXml(xml) {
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
      if (!Number.isNaN(parsedMs)) {
        publishedAt = new Date(parsedMs).toISOString();
      } else {
        publishedAt = stripTagsAndNormalize(rawPubDate);
      }
    }

    let snippet = stripTagsAndNormalize(rawDescription);
    // Google News descriptions often repeat the exact title + source; trim noisy duplication
    if (snippet && snippet.toLowerCase().startsWith(title.toLowerCase())) {
      snippet = snippet.slice(title.length).replace(/^[\s\-–—·]+/, '').trim();
    }
    if (snippet.length > 240) {
      snippet = `${snippet.slice(0, 237).trimEnd()}…`;
    }

    items.push({
      title,
      source,
      url,
      publishedAt,
      snippet,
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
    const isDuplicate = tokenSets.some((prev) => jaccardSimilarity(prev, tokens) >= 0.65);
    if (isDuplicate) continue;

    exactNorms.add(norm);
    tokenSets.push(tokens);
    kept.push(s);
  }
  return kept;
}

async function fetchSingleRssFeed(url, timeoutMs) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`RSS HTTP ${res.status}`);
  }
  const xml = await res.text();
  return parseRssXml(xml);
}

/**
 * Fetches live non-sports news from Google News RSS across one or more queries.
 */
export async function fetchGoogleNewsRss(
  queries = [],
  { maxPerQuery = 6, maxTotal = 10, timeoutMs = 8000 } = {}
) {
  const cleanQueries = [...new Set((queries || []).map((q) => String(q || '').trim()).filter(Boolean))].slice(0, 5);
  const queriesRun = [];
  const errors = [];
  const rawCollected = [];

  if (cleanQueries.length > 0) {
    const tasks = cleanQueries.map(async (q) => {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
      queriesRun.push(q);
      const parsed = await fetchSingleRssFeed(url, timeoutMs);
      return parsed.slice(0, maxPerQuery).map((item) => ({ ...item, queryMatched: q }));
    });

    const settled = await Promise.allSettled(tasks);
    for (let i = 0; i < settled.length; i++) {
      if (settled[i].status === 'fulfilled') {
        rawCollected.push(...settled[i].value);
      } else {
        errors.push(`${cleanQueries[i]}: ${settled[i].reason?.message || 'RSS fetch failed'}`);
      }
    }
  }

  // Also grab Google News World headlines if queries were empty or returned fewer than 3 clean items
  const preFiltered = rawCollected.filter(
    (item) => !isExcludedMarket({ title: item.title, description: item.snippet })
  );

  if (cleanQueries.length === 0 || preFiltered.length < 3) {
    try {
      queriesRun.push('WORLD_HEADLINES');
      const worldItems = await fetchSingleRssFeed(GOOGLE_NEWS_WORLD_RSS, timeoutMs);
      rawCollected.push(...worldItems.slice(0, 12).map((item) => ({ ...item, queryMatched: 'World Headlines' })));
    } catch (err) {
      errors.push(`WORLD_HEADLINES: ${err.message}`);
    }
  }

  const nonSports = rawCollected.filter(
    (item) => !isExcludedMarket({ title: item.title, description: item.snippet })
  );

  const nowMs = Date.now();
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

  nonSports.sort((a, b) => {
    const tA = Date.parse(a.publishedAt) || 0;
    const tB = Date.parse(b.publishedAt) || 0;
    const recentA = tA > 0 && nowMs - tA <= fourteenDaysMs ? 1 : 0;
    const recentB = tB > 0 && nowMs - tB <= fourteenDaysMs ? 1 : 0;
    if (recentA !== recentB) return recentB - recentA;
    return tB - tA;
  });

  const stories = dedupeStories(nonSports).slice(0, maxTotal);
  const status = stories.length > 0 ? 'live' : errors.length > 0 ? 'error' : 'empty';

  return {
    status,
    stories,
    queriesRun,
    errors,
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
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmark 198.18.0.0/15
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // multicast & reserved 240.0.0.0/4
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    // IPv4-mapped IPv6 dotted form ::ffff:127.0.0.1
    if (clean.startsWith('::ffff:')) {
      const tail = clean.slice('::ffff:'.length);
      if (net.isIPv4(tail)) return isPrivateIp(tail);
      // Hex form ::ffff:7f00:1
      const hexParts = tail.split(':');
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isPrivateIp(ipv4);
        }
      }
    }
    const firstHextet = Number.parseInt(clean.split(':')[0] || '0', 16);
    if (!Number.isNaN(firstHextet)) {
      if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
      if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
      if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 multicast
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
  const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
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

/**
 * Safely fetches & extracts readable article context from a user-supplied public URL.
 * Validates every redirect hop against SSRF rules.
 */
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
      return {
        ok: false,
        paywalled: false,
        url: currentUrl,
        note: `Unable to fetch article directly (${err.message}); agent will search web coverage of this URL.`,
      };
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) break;
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }
    break;
  }

  if (!res) {
    return { ok: false, url: rawUrl, note: 'No HTTP response received.' };
  }

  const parsedHost = new URL(currentUrl).hostname.replace(/^www\./i, '');

  if (res.status === 401 || res.status === 403 || res.status === 451) {
    return {
      ok: false,
      paywalled: true,
      url: currentUrl,
      source: parsedHost,
      title: '',
      note: `Paywalled or access-restricted (HTTP ${res.status}); agent will search web coverage of this story.`,
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      paywalled: false,
      url: currentUrl,
      source: parsedHost,
      title: '',
      note: `Target URL returned HTTP ${res.status}; agent will search web coverage of this URL.`,
    };
  }

  const html = await readStreamWithLimit(res, maxBytes);
  const { title, description, text } = extractArticleMetadataAndText(html);

  if (text.length < 200) {
    return {
      ok: false,
      paywalled: true,
      url: currentUrl,
      source: parsedHost,
      title,
      description,
      note: 'Paywalled or JS-rendered page (<200 chars extracted); agent will search web coverage of this story.',
    };
  }

  return {
    ok: true,
    url: currentUrl,
    source: parsedHost,
    title: title || parsedHost,
    description,
    excerpt: text.slice(0, 3500),
  };
}

/**
 * Synthesizes 5–6 live wire items from Meridian's prediction-market & 6M macro feeds
 * if outbound RSS is unavailable or returns empty.
 */
export function buildMarketWireFallback(markets = [], quantSummary = null, book = null) {
  const nowIso = new Date().toISOString();
  const items = [];

  const regexes = (book?.matchPatterns || []).map((p) => {
    try {
      return new RegExp(p, 'i');
    } catch {
      return null;
    }
  }).filter(Boolean);

  const priced = markets.filter((m) => m.probability !== null);
  const matched = [];
  const other = [];

  for (const m of priced) {
    const text = `${m.title} ${m.subtitle || ''} ${m.description || ''}`;
    if (regexes.some((rx) => rx.test(text))) matched.push(m);
    else other.push(m);
  }

  const selectedMarkets = [...matched.slice(0, 4), ...other.slice(0, 4)].slice(0, 4);

  for (const m of selectedMarkets) {
    const delta =
      m.quant?.delta7dPp !== null && m.quant?.delta7dPp !== undefined
        ? ` (${m.quant.delta7dPp >= 0 ? '+' : ''}${m.quant.delta7dPp}pp 7d)`
        : '';
    items.push({
      title: `${m.sourceLabel} contract prices "${m.title}" at ${m.probability}%${delta}`,
      source: `${m.sourceLabel} Wire`,
      url: m.url || 'https://polymarket.com/',
      publishedAt: nowIso,
      snippet: m.subtitle || m.description || `Live prediction market odds: ${m.probability}% across ${m.domain} domain.`,
      isFallbackWire: true,
    });
  }

  if (quantSummary?.brent && quantSummary?.us10y) {
    items.push({
      title: `Brent crude holds near $${quantSummary.brent.current}/bbl (${quantSummary.brent.return6mPct > 0 ? '+' : ''}${quantSummary.brent.return6mPct}% 6M) as US 10Y Treasury yields sit at ${quantSummary.us10y.current}%`,
      source: 'Meridian Macro Wire',
      url: 'https://fred.stlouisfed.org/',
      publishedAt: nowIso,
      snippet: `Energy friction and elevated ${quantSummary.us10y.current}% long-end Treasury yields keep global dollar liquidity tight.`,
      isFallbackWire: true,
    });
  }

  if (quantSummary?.btc && quantSummary?.gold) {
    items.push({
      title: `Bitcoin trades near $${Math.round(quantSummary.btc.current).toLocaleString()} (${quantSummary.btc.return6mPct}% 6M) while Gold holds $${Math.round(quantSummary.gold.current).toLocaleString()}/oz`,
      source: 'Meridian Macro Wire',
      url: 'https://www.coingecko.com/',
      publishedAt: nowIso,
      snippet: `Cross-asset divergence between liquidity-sensitive crypto beta and sovereign bullion safe-haven bids.`,
      isFallbackWire: true,
    });
  }

  return items.slice(0, 6);
}
