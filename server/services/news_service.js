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

// Separate intake desks keep specialist feeds from replacing the existing
// culture or science shortlist. Only the established public categories escape.
const FEED_BUCKETS = [
  ...[
    ['Discovery','MIT Technology Review','https://www.technologyreview.com/feed/'],
    ['Discovery','WIRED','https://www.wired.com/feed/category/science/latest/rss'],
    ['Discovery','IEEE Spectrum','https://spectrum.ieee.org/feeds/feed.rss'],
    ['Discovery','Ars Technica','https://feeds.arstechnica.com/arstechnica/index'],
    ['Discovery','Popular Mechanics','https://www.popularmechanics.com/rss/science.xml/'],
    ['Discovery','Knowable Magazine','https://knowablemagazine.org/rss'],
    ['Discovery','Nautilus','https://nautil.us/feed/'],
    ['Ideas','Aeon','https://aeon.co/feed.rss'],
    ['Ideas','Works in Progress','https://worksinprogress.co/rss.xml'],
    ['Ideas','Noema','https://www.noemamag.com/feed/'],
    ['Ideas','The Conversation','https://theconversation.com/us/articles.atom'],
  ].map(([category,defaultSource,url])=>({category,defaultSource,url})),
  ...[
    ...['Arts','ArtandDesign','Books','FashionandStyle','Travel','Magazine'].map(section=>
      ['Culture','New York Times','https://rss.nytimes.com/services/xml/rss/nyt/'+section+'.xml']),
    ['Culture','BBC News','https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'],
    ['Culture','The Guardian','https://www.theguardian.com/culture/rss'],
    ['Culture','The Guardian','https://www.theguardian.com/lifeandstyle/rss'],
    ['Culture','Smithsonian Magazine','https://www.smithsonianmag.com/rss/latest_articles/'],
    ...['culture','societe'].map(section=>['Culture','Courrier International','https://www.courrierinternational.com/feed/rubrique/'+section+'/rss.xml']),
    ['International','Courrier International','https://www.courrierinternational.com/feed/all/rss.xml'],
    ['International','Le Monde','https://www.lemonde.fr/international/rss_full.xml'],
    ['International','Rappler','https://www.rappler.com/feed/'],
    ['International','Premium Times','https://www.premiumtimesng.com/feed'],
    ['International','Agência Pública','https://apublica.org/feed/'],
    ['International','Global Voices','https://globalvoices.org/feed/'],
    ['International','Rest of World','https://restofworld.org/feed/'],
    ['International','Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml'],
    ...['africa','asia','latin_america','middle_east'].map(region=>['International','BBC News','https://feeds.bbci.co.uk/news/world/'+region+'/rss.xml']),
  ].map(([category,defaultSource,url])=>({category,defaultSource,url})),
  {
    category: 'World',
    defaultSource: 'Financial Times',
    url: 'https://www.ft.com/world?format=rss',
  },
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
    category: 'World',
    defaultSource: 'Wall Street Journal',
    url: 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews',
  },
  {
    category: 'World',
    defaultSource: 'The Economist',
    url: 'https://www.economist.com/international/rss.xml',
  },
  {
    category: 'Economy',
    defaultSource: 'Financial Times',
    url: 'https://www.ft.com/global-economy?format=rss',
  },
  {
    category: 'Economy',
    defaultSource: 'Financial Times',
    url: 'https://www.ft.com/markets?format=rss',
  },
  {
    category: 'Economy',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml',
  },
  {
    category: 'Economy',
    defaultSource: 'Wall Street Journal',
    url: 'https://feeds.content.dowjones.io/public/rss/socialeconomyfeed',
  },
  {
    category: 'Economy',
    defaultSource: 'Wall Street Journal',
    url: 'https://feeds.content.dowjones.io/public/rss/WSJcomUSBusiness',
  },
  {
    category: 'Economy',
    defaultSource: 'The Economist',
    url: 'https://www.economist.com/finance-and-economics/rss.xml',
  },
  {
    category: 'Economy',
    defaultSource: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  },
  {
    category: 'Society',
    defaultSource: 'Financial Times',
    url: 'https://www.ft.com/opinion?format=rss',
  },
  {
    category: 'Society',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Education.xml',
  },
  {
    category: 'Society',
    defaultSource: 'NPR',
    url: 'https://feeds.npr.org/1013/rss.xml',
  },
  {
    category: 'Society',
    defaultSource: 'The New Yorker',
    url: 'https://www.newyorker.com/feed/news',
  },
  {
    category: 'Society',
    defaultSource: 'The Atlantic',
    url: 'https://www.theatlantic.com/feed/all/',
  },
  {
    category: 'Tech',
    defaultSource: 'Quanta Magazine',
    url: 'https://api.quantamagazine.org/feed/',
  },
  {
    category: 'Tech',
    defaultSource: 'Quanta Magazine',
    url: 'https://api.quantamagazine.org/mathematics/feed/',
  },
  {
    category: 'Tech',
    defaultSource: 'Quanta Magazine',
    url: 'https://api.quantamagazine.org/computer-science/feed/',
  },
  {
    category: 'Tech',
    defaultSource: 'Quanta Magazine',
    url: 'https://api.quantamagazine.org/physics/feed/',
  },
  {
    category: 'Tech',
    defaultSource: 'Financial Times',
    url: 'https://www.ft.com/technology?format=rss',
  },
  {
    category: 'Tech',
    defaultSource: 'Wall Street Journal',
    url: 'https://feeds.content.dowjones.io/public/rss/RSSWSJD',
  },
  {
    category: 'Tech',
    defaultSource: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml',
  },
  {
    category: 'Tech',
    defaultSource: 'Nature',
    url: 'https://www.nature.com/nature.rss',
  },
  {
    category: 'Tech',
    defaultSource: 'The Economist',
    url: 'https://www.economist.com/science-and-technology/rss.xml',
  },
  {
    category: 'Tech',
    defaultSource: 'NPR',
    url: 'https://feeds.npr.org/1007/rss.xml',
  },
];

const EXCLUDED_NEWS_PATTERNS = [
  /\b(stock picks?|top stocks|stocks? to (?:buy|sell|watch)|buy these (?:stocks|shares)|multibagger|price targets?|next 10x|crypto picks?|best (?:investments|etfs|cryptos)|dividend picks?)\b/i,
  /\b(buying guide|gift guide|best deals|coupon codes?|promo codes?|black friday deals|cyber monday deals|deals of the day)\b/i,
  /\b(nba|nfl|mlb|nhl|wnba|ncaa|ufc|pga|nascar|f1|formula 1|premier league|champions league|la liga|serie a|bundesliga|fifa|uefa)\b/i,
  /\b(touchdown|quarterback|playoffs|super bowl|world series|stanley cup|grand slam|hat trick|box score|batting average|free agency|draft pick|injury report)\b/i,
  /\b(kardashian|red carpet|box office|grammys|oscars|emmys|bachelor|love island|billboard hot 100)\b/i,
  /\b(internship|job opening|hiring now|apply now|paid .* opportunity|webinar|press release|sponsored|podcast episode)\b/i,
  /\b(side hustle|passive income|millionaire by|how to make \$|price outlook|price prediction|stocks to buy|best stocks)\b/i,
  /\b(team up for .* coverage|parish voters|tax renewal|school board runoff|climbs national rankings|social media channels rank|watch live:|live updates?:)\b/i,
  /\b(facebook|instagram|tiktok|reddit|youtube)\b/i,
  /^firstft\b/i,
  /\bfirstft:/i,
  /\balso in today[’']s newsletter:/i,
];

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from',
  'as', 'is', 'are', 'was', 'were', 'be', 'will', 'has', 'have', 'that', 'this', 'its', 'it',
  'over', 'after', 'into', 'amid', 'new', 'says', 'say', 'how', 'why', 'what', 'could', 'would',
]);

const SEARCH_STOP_WORDS = new Set([
  ...STOP_WORDS,
  'can', 'cant', 'cannot', 'dont', 'doesnt', 'didnt', 'wont', 'isnt', 'arent', 'wasnt', 'werent',
  'shouldnt', 'couldnt', 'wouldnt', 'hasnt', 'havent', 'not', 'no', 'had', 'their', 'they',
  'his', 'her', 'she', 'he', 'more', 'most', 'now', 'still', 'just', 'yet', 'but', 'than',
  'then', 'when', 'where', 'who', 'whom', 'which', 'about', 'there', 'here', 'been', 'being',
  'out', 'off', 'up', 'down', 'all', 'some', 'many', 'much', 'even', 'only', 'also', 'may',
  'might', 'must', 'like', 'make', 'makes', 'made', 'get', 'gets', 'got', 'one', 'two',
  'notoriously', 'never', 'ever', 'left', 'world',
]);

const PAYWALLED_DOMAINS = [
  'wsj.com',
  'ft.com',
  'economist.com',
  'nytimes.com',
  'newyorker.com',
  'bloomberg.com',
  'barrons.com',
  'theatlantic.com',
  'washingtonpost.com',
  'bostonglobe.com',
];

const LOW_SIGNAL_AGGREGATOR_DOMAINS = [
  'hyper.ai',
  'newsbytesapp.com',
  'tradingview.com',
];

const JS_SHELL_DOMAINS = [
  'msn.com',
  'news.google.com',
  'bing.com',
];

const PAYWALL_OR_BLOCKED_RX =
  /(enable javascript|please verify you are a human|subscribe to continue|already a subscriber|log in to read|sign in to read|create a free account|access denied|403 forbidden|attention required|robot or human|unusual activity from your computer|to read the full story|subscription required|continue reading your article|you have reached your article limit)/i;

function extractHostname(rawUrl = '') {
  try {
    return new URL(String(rawUrl).trim()).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

export function canonicalizeNewsUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const toDelete = [];
    for (const [key] of parsed.searchParams.entries()) {
      if (/^(utm_|syn-|fbclid$|gclid$|mc_cid$|mc_eid$)/i.test(key)) {
        toDelete.push(key);
      }
    }
    for (const key of toDelete) {
      parsed.searchParams.delete(key);
    }
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function isPaywalledDomain(rawUrl = '') {
  const host = extractHostname(rawUrl);
  if (!host) return false;
  return PAYWALLED_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

export function isPaywallOrBlockedExcerpt(text = '') {
  const sample = String(text || '').trim();
  if (!sample) return false;
  return PAYWALL_OR_BLOCKED_RX.test(sample);
}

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
  const rx = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

function extractItemLink(block) {
  const textLink = decodeHtmlEntities(extractTagValue(block, 'link')).trim();
  if (/^https?:\/\//i.test(textLink)) {
    return textLink;
  }

  const linkTagRx = /<link\b([^>]*)>/gi;
  let fallbackHref = '';
  let match;
  while ((match = linkTagRx.exec(block)) !== null) {
    const attrs = match[1] || '';
    const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const href = decodeHtmlEntities(hrefMatch?.[1] ?? hrefMatch?.[2] ?? '').trim();
    if (!/^https?:\/\//i.test(href)) continue;

    const relMatch = attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const rel = String(relMatch?.[1] ?? relMatch?.[2] ?? '').trim().toLowerCase();
    if (rel === 'self' || rel === 'enclosure' || rel === 'via' || rel === 'hub' || rel === 'replies' || rel === 'license') {
      continue;
    }
    if (!rel || rel === 'alternate') {
      return href;
    }
    if (!fallbackHref) fallbackHref = href;
  }
  if (fallbackHref) return fallbackHref;

  const guidRaw = extractTagValue(block, 'guid');
  const guidTagMatch = block.match(/<guid\b([^>]*)>/i);
  const isPermaFalse = /isPermaLink\s*=\s*["']false["']/i.test(guidTagMatch?.[1] || '');
  const guidUrl = decodeHtmlEntities(guidRaw).trim();
  if (/^https?:\/\//i.test(guidUrl) && !isPermaFalse) {
    return guidUrl;
  }
  if (/^https?:\/\//i.test(guidUrl)) {
    return guidUrl;
  }

  const atomId = decodeHtmlEntities(extractTagValue(block, 'id')).trim();
  if (/^https?:\/\//i.test(atomId)) {
    return atomId;
  }

  return '';
}

function extractCategories(block) {
  const parts = [];
  const catPairRx = /<category(?:\s([^>]*))?>([\s\S]*?)<\/category>/gi;
  let m;
  while ((m = catPairRx.exec(block)) !== null) {
    const attrs = m[1] || '';
    const termMatch = attrs.match(/\bterm\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const term = stripTagsAndNormalize(termMatch?.[1] ?? termMatch?.[2] ?? '');
    const inner = stripTagsAndNormalize(m[2] || '');
    if (term) parts.push(term);
    if (inner) parts.push(inner);
  }
  const catSelfRx = /<category\b([^>]*)\/>/gi;
  while ((m = catSelfRx.exec(block)) !== null) {
    const attrs = m[1] || '';
    const termMatch = attrs.match(/\bterm\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const term = stripTagsAndNormalize(termMatch?.[1] ?? termMatch?.[2] ?? '');
    if (term) parts.push(term);
  }
  return parts.join(' ').trim();
}

function cleanFeedText(raw = '', title = '', source = '') {
  let text = stripTagsAndNormalize(raw);
  if (!text) return '';

  text = text
    .replace(/\bThe post\b[\s\S]*?\bappeared first on\b[\s\S]*$/i, '')
    .replace(/^Nature,\s*Published online:\s*[^;]+;\s*doi:\S+\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (title && text.toLowerCase().startsWith(title.toLowerCase())) {
    text = text.slice(title.length).replace(/^[\s\-–—·:|]+/, '').trim();
  }
  if (!text) return '';
  if (source && text.toLowerCase() === source.toLowerCase()) return '';
  if (/^https?:\/\/\S+$/i.test(text)) return '';
  if (text.length < 8) return '';
  return text;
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
      if (candidatePub.toLowerCase() === (sourceClean || defaultSource).toLowerCase()) {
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

export function isNonSubstantiveNews(title = '', snippet = '', source = '', categoriesText = '') {
  if (SOCIAL_AGGREGATOR_SOURCE_RX.test(String(source || '').trim())) {
    return true;
  }
  const hay = `${title} ${snippet} ${source} ${categoriesText}`;
  return EXCLUDED_NEWS_PATTERNS.some((rx) => rx.test(hay));
}

export function parseRssXml(xml, category = 'World', defaultSource = 'News Wire') {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const itemRx = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;

  while ((match = itemRx.exec(xml)) !== null) {
    const block = match[2];
    const rawTitle = extractTagValue(block, 'title');
    const url = canonicalizeNewsUrl(extractItemLink(block));
    const rawPubDate =
      extractTagValue(block, 'pubDate') ||
      extractTagValue(block, 'dc:date') ||
      extractTagValue(block, 'published') ||
      extractTagValue(block, 'updated');
    const rawSummary = extractTagValue(block, 'description') || extractTagValue(block, 'summary');
    const rawContent = extractTagValue(block, 'content:encoded') || extractTagValue(block, 'content');
    const rawSource = extractTagValue(block, 'source') || extractTagValue(block, 'news:Source');
    const categoriesText = extractCategories(block);

    const { title, source } = splitTitleAndPublisher(rawTitle, rawSource, defaultSource);
    if (!title || !/^https?:\/\//i.test(url)) continue;

    let publishedAt = '';
    if (rawPubDate) {
      const parsedMs = Date.parse(stripTagsAndNormalize(rawPubDate));
      publishedAt = Number.isNaN(parsedMs)
        ? stripTagsAndNormalize(rawPubDate)
        : new Date(parsedMs).toISOString();
    }

    const summaryText = cleanFeedText(rawSummary, title, source);
    const contentText = cleanFeedText(rawContent, title, source);

    let snippet = summaryText || contentText || '';
    if (snippet.length > 360) {
      snippet = `${snippet.slice(0, 357).trimEnd()}…`;
    }

    const richerText = contentText.length >= summaryText.length ? contentText : summaryText;
    const articleExcerpt =
      richerText.length >= 260 && !isPaywallOrBlockedExcerpt(richerText)
        ? richerText.slice(0, 2400)
        : '';

    if (isNonSubstantiveNews(title, snippet, source, categoriesText)) continue;
    if (['Discovery','Ideas'].includes(category) &&
        (/\/(?:gear|deals|shopping|coupons|videos)\//i.test(url) ||
         /^(?:the download:|the best |\d+ best )/i.test(title))) continue;

    items.push({
      id: makeStoryId(title, url, category),
      title,
      source,
      url,
      publishedAt,
      snippet,
      articleExcerpt,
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

const LONGFORM_JOURNAL_PATTERN =
  /\b(quanta magazine|the new yorker|the atlantic|nature)\b/i;

function scoreEditorialDepth(story) {
  let weight = 0;

  const pubMs = Date.parse(story.publishedAt || '');
  if (!Number.isNaN(pubMs)) {
    const ageHours = Math.max(0, (Date.now() - pubMs) / (1000 * 60 * 60));
    if (LONGFORM_JOURNAL_PATTERN.test(story.source || '')) {
      if (ageHours <= 72) weight += 3;
      else if (ageHours <= 168) weight += 2;
      else if (ageHours <= 336) weight += 1;
      else if (ageHours > 504) weight -= 2;
    } else {
      if (ageHours <= 12) weight += 3;
      else if (ageHours <= 36) weight += 2;
      else if (ageHours <= 72) weight += 1;
      else if (ageHours > 168) weight -= 2;
    }
  }

  if (!['Discovery','Ideas'].includes(story.category) && EDITORIAL_SOURCE_PATTERN.test(story.source || '')) {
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
  if(process.env.GITHUB_ACTIONS) console.log('RSS',bucket.defaultSource,bucket.category,parsed.length);
  // Some journals return their entire back catalogue. Consider recent issues
  // before depth sorting so an old headline cannot displace fresh reporting.
  if (['Discovery','Ideas'].includes(bucket.category)) {
    parsed.sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0));
    parsed.splice(16);
  }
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

    const orderedCategories = ['Culture','International','World','Tech','Society','Economy','Discovery','Ideas'];
    const reserveBuckets=[];
    const balancedBuckets = orderedCategories.map((cat) => {
      const merged = byCategory.get(cat) || [];
      merged.sort(compareStoriesByDepthThenDate);
      const unique = dedupeStories(merged);
      const picked = [];
      const overflow = [];
      const perSourceCount = new Map();
      for (const story of unique) {
        const srcKey = String(story.source || '').toLowerCase();
        const count = perSourceCount.get(srcKey) || 0;
        if (count < 2) {
          picked.push(story);
          perSourceCount.set(srcKey, count + 1);
        } else {
          overflow.push(story);
        }
        if (picked.length >= 14) break;
      }
      for (const story of overflow) {
        if (picked.length >= 14) break;
        picked.push(story);
      }
      reserveBuckets.push(unique.filter(story=>!picked.includes(story)).slice(0,36));
      return picked;
    });

    const interleaved = interleaveBuckets(balancedBuckets);
    const deduped = dedupeStories(interleaved).map(s=>({
      ...s, desk:s.category, category:({Culture:'Society',International:'World',Discovery:'Tech',Ideas:'Society'})[s.category] || s.category
    }));

    // Keep the public feed unchanged. Manual one-story editions may exhaust
    // the front page and request other reports from these same feed responses.
    const reserve=interleaveBuckets(reserveBuckets);
    const status = deduped.length > 0 ? 'live' : 'fallback';
    const stories = deduped.length > 0 ? deduped : OFFLINE_FALLBACK_STORIES;
    const nowMs = Date.now();

    const payload = {
      updatedAt: new Date(nowMs).toISOString(),
      nextRefreshAt: new Date(nowMs + NEWS_REFRESH_INTERVAL_MS).toISOString(),
      refreshIntervalMinutes: NEWS_REFRESH_MINUTES,
      status,
      errors,
      reserve,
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
export async function getLiveNews({ category = 'All', forceRefresh = false, includeReserve = false } = {}) {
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
    ...(includeReserve && normalizedCategory==='All' ? {reserve:additionalReporting(payload.stories,payload.reserve||[])} : {}),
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

const BOILERPLATE_PARAGRAPH_RX =
  /(cookie|consent|privacy policy|terms of service|all rights reserved|copyright ©|sign up for|subscribe to|already a subscriber|editorially independent publication supported by|read more:|advertisement|sponsored content)/i;

function extractJsonLdArticle(html = '') {
  const ldRx = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let best = { headline: '', description: '', articleBody: '' };

  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (Array.isArray(node['@graph'])) {
      visit(node['@graph']);
    }
    const typeVal = Array.isArray(node['@type'])
      ? node['@type'].join(' ')
      : String(node['@type'] || '');
    if (
      !typeVal ||
      /article|newsarticle|reportagenewsarticle|blogposting|scholarlyarticle/i.test(typeVal)
    ) {
      const headline = stripTagsAndNormalize(node.headline || node.name || '');
      const description = stripTagsAndNormalize(node.description || '');
      const articleBody = stripTagsAndNormalize(node.articleBody || '');
      if (articleBody.length > best.articleBody.length) {
        best = {
          headline: headline || best.headline,
          description: description || best.description,
          articleBody,
        };
      } else {
        if (!best.headline && headline) best.headline = headline;
        if (!best.description && description) best.description = description;
      }
    }
  };

  let match;
  while ((match = ldRx.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      visit(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return best;
}

function extractMetaTag(html = '', attrNames = [], keyValues = []) {
  const metaRx = /<meta\b([^>]*?)>/gi;
  const keysLower = new Set(keyValues.map((k) => k.toLowerCase()));
  let match;
  while ((match = metaRx.exec(html)) !== null) {
    const attrs = match[1] || '';
    let matchedKey = false;
    for (const attrName of attrNames) {
      const keyMatch = attrs.match(
        new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
      );
      const keyVal = (keyMatch?.[1] ?? keyMatch?.[2] ?? keyMatch?.[3] ?? '').trim().toLowerCase();
      if (keysLower.has(keyVal)) {
        matchedKey = true;
        break;
      }
    }
    if (!matchedKey) continue;
    const contentMatch = attrs.match(/\bcontent\s*=\s*(?:"([\s\S]*?)"|'([\s\S]*?)')/i);
    const val = contentMatch?.[1] ?? contentMatch?.[2] ?? '';
    if (val) return stripTagsAndNormalize(val);
  }
  return '';
}

function extractArticleMetadataAndText(html = '') {
  const ld = extractJsonLdArticle(html);
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const metaTitle =
    extractMetaTag(html, ['property', 'name'], ['og:title']) ||
    extractMetaTag(html, ['name', 'property'], ['twitter:title']);
  const metaDesc =
    extractMetaTag(html, ['property', 'name'], ['og:description']) ||
    extractMetaTag(html, ['name'], ['description']) ||
    extractMetaTag(html, ['name', 'property'], ['twitter:description']);

  const title = stripTagsAndNormalize(metaTitle || ld.headline || titleMatch?.[1] || '');
  const description = stripTagsAndNormalize(metaDesc || ld.description || '');

  if (ld.articleBody.length >= 220 && !isPaywallOrBlockedExcerpt(ld.articleBody)) {
    return { title, description, text: ld.articleBody };
  }

  const cleanedHtml = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header\b[\s\S]*?<\/header>/gi, ' ')
    .replace(/<aside\b[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form\b[\s\S]*?<\/form>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');

  const articleMatch = cleanedHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = cleanedHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const scopedHtml =
    articleMatch?.[1] && articleMatch[1].length > 300
      ? articleMatch[1]
      : mainMatch?.[1] && mainMatch[1].length > 300
        ? mainMatch[1]
        : cleanedHtml;

  const paragraphs = [];
  const pRx = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let pMatch;
  while ((pMatch = pRx.exec(scopedHtml)) !== null) {
    const pText = stripTagsAndNormalize(pMatch[1]);
    if (pText.length < 45) continue;
    if (BOILERPLATE_PARAGRAPH_RX.test(pText) && pText.length < 240) continue;
    paragraphs.push(pText);
  }

  const joinedParagraphs = paragraphs.join('\n\n');
  const text =
    joinedParagraphs.length >= 200 ? joinedParagraphs : stripTagsAndNormalize(scopedHtml);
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
  const safeDescription = isPaywallOrBlockedExcerpt(description) ? '' : description;
  const blockedBody =
    isPaywallOrBlockedExcerpt(text) ||
    (isGenericBlockedTitle(title, parsedHost) && text.length < 350);
  return {
    ok: true,
    url: currentUrl,
    source: parsedHost,
    title,
    description: safeDescription,
    excerpt: blockedBody ? '' : text.slice(0, 2400),
  };
}

function extractQueryTokens(raw = '') {
  const cleaned = decodeHtmlEntities(String(raw || ''))
    .replace(/['’]s\b/gi, '')
    .replace(/['’]t\b/gi, 't')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .toLowerCase();
  const seen = new Set();
  const out = [];
  for (const tok of cleaned.split(/\s+/)) {
    if (!tok) continue;
    if (tok.length < 2 && !/^\d+$/.test(tok)) continue;
    if (SEARCH_STOP_WORDS.has(tok)) continue;
    if (seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
  }
  return out;
}

function decodeBingNewsUrl(rawLink = '') {
  const clean = decodeHtmlEntities(String(rawLink || '')).trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (parsed.hostname.endsWith('bing.com') && parsed.searchParams.has('url')) {
      return parsed.searchParams.get('url') || clean;
    }
    return clean;
  } catch {
    return clean;
  }
}

function isLowQualityCompanion(rawUrl = '', source = '') {
  const host = extractHostname(rawUrl);
  const srcLower = String(source || '').trim().toLowerCase();
  return (
    LOW_SIGNAL_AGGREGATOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)) ||
    /^(hyper\.?ai|newsbytes|newsbytesapp|tradingview)$/i.test(srcLower)
  );
}

function isJsShellUrl(rawUrl = '') {
  const host = extractHostname(rawUrl);
  if (!host) return true;
  return JS_SHELL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

async function fetchBingNewsRss(query, timeoutMs = 6000) {
  if (!query) return [];
  const rssUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss`;

  const parseItems = (xml) => {
    const out = [];
    const itemRx = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRx.exec(xml)) !== null) {
      const block = m[1];
      const title = stripTagsAndNormalize(extractTagValue(block, 'title'));
      const url = decodeBingNewsUrl(extractTagValue(block, 'link'));
      const description = cleanFeedText(extractTagValue(block, 'description'), title, '');
      const source =
        stripTagsAndNormalize(extractTagValue(block, 'news:Source')) ||
        extractHostname(url) ||
        'News Wire';
      const pubDate = stripTagsAndNormalize(extractTagValue(block, 'pubDate'));
      if (!title || !/^https?:\/\//i.test(url)) continue;
      if (isNonSubstantiveNews(title, description, source)) continue;
      out.push({
        title,
        description: isPaywallOrBlockedExcerpt(description) ? '' : description,
        url,
        source,
        publishedAt: pubDate,
        origin: 'bing',
      });
    }
    return out;
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(rssUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const parsed = parseItems(xml);
      if (parsed.length > 0 || attempt === 1) {
        return parsed;
      }
      await new Promise((r) => setTimeout(r, 250));
    } catch {
      if (attempt === 1) return [];
    }
  }
  return [];
}

async function fetchGoogleNewsRssSearch(query, timeoutMs = 6000) {
  if (!query) return [];
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(rssUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const out = [];
    const itemRx = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let m;
    while ((m = itemRx.exec(xml)) !== null) {
      const block = m[1];
      const rawTitle = extractTagValue(block, 'title');
      const url = extractItemLink(block);
      const rawSource = extractTagValue(block, 'source');
      const sourceTagMatch = block.match(/<source\b([^>]*)>/i);
      const srcUrlMatch = (sourceTagMatch?.[1] || '').match(/\burl\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const rawSourceUrl = decodeHtmlEntities(srcUrlMatch?.[1] ?? srcUrlMatch?.[2] ?? '').trim();
      const sourceUrl = /^https?:\/\//i.test(rawSourceUrl) ? rawSourceUrl : '';
      const rawPubDate = extractTagValue(block, 'pubDate');
      const rawDesc = extractTagValue(block, 'description');

      const { title, source } = splitTitleAndPublisher(rawTitle, rawSource, 'News Wire');
      if (!title || !/^https?:\/\//i.test(url)) continue;
      const description = cleanFeedText(rawDesc, title, source);
      if (isNonSubstantiveNews(title, description, source)) continue;

      out.push({
        title,
        description: isPaywallOrBlockedExcerpt(description) ? '' : description,
        url,
        source,
        sourceUrl,
        publishedAt: rawPubDate ? stripTagsAndNormalize(rawPubDate) : '',
        origin: 'google',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function resolveOpenCompanionArticle(item, { timeoutMs = 4500 } = {}) {
  if (!item?.sourceUrl) return null;
  const check = await validatePublicHttpUrl(item.sourceUrl).catch(() => ({ ok: false }));
  if (!check.ok) return null;
  if (isPaywalledDomain(check.url) || isLowQualityCompanion(check.url, item.source)) {
    return null;
  }

  let origin;
  try {
    origin = new URL(check.url).origin;
  } catch {
    return null;
  }
  const sourceHost = check.hostname.replace(/^www\./i, '');
  const targetTokens = titleTokens(item.title);

  // Path 1: Standard public RSS/Atom feeds on the publisher's origin
  const feedPaths = ['/feed', '/rss.xml', '/feed.xml'];
  const feedResults = await Promise.allSettled(
    feedPaths.map(async (p) => {
      const feedUrl = `${origin}${p}`;
      const res = await fetch(feedUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        },
        signal: AbortSignal.timeout(Math.min(3500, timeoutMs)),
      });
      if (!res.ok) return [];
      const xml = await res.text();
      if (!/<(?:rss|feed|rdf:RDF|item|entry)\b/i.test(xml.slice(0, 1200))) return [];
      return parseRssXml(xml, 'Custom', item.source);
    })
  );

  let matchedCand = null;
  let bestSim = 0;
  for (const r of feedResults) {
    if (r.status !== 'fulfilled') continue;
    for (const cand of r.value) {
      const sim = jaccardSimilarity(targetTokens, titleTokens(cand.title));
      if (sim >= 0.48 && sim > bestSim) {
        bestSim = sim;
        matchedCand = cand;
      }
    }
  }

  if (matchedCand) {
    if (matchedCand.articleExcerpt && matchedCand.articleExcerpt.length >= 260) {
      return {
        title: matchedCand.title,
        source: item.source || matchedCand.source,
        url: matchedCand.url,
        excerpt: matchedCand.articleExcerpt.slice(0, 1400),
      };
    }
    const ctx = await fetchArticleContext(matchedCand.url, { timeoutMs }).catch(() => null);
    if (ctx?.ok && ctx.excerpt && ctx.excerpt.length >= 160) {
      return {
        title: ctx.title || matchedCand.title,
        source: item.source || ctx.source,
        url: ctx.url || matchedCand.url,
        excerpt: ctx.excerpt.slice(0, 1400),
      };
    }
  }

  // Path 2: Standard site: Bing News RSS fallback
  const kwTokens = extractQueryTokens(item.title).slice(0, 5);
  if (sourceHost && kwTokens.length > 0) {
    const siteQuery = `site:${sourceHost} ${kwTokens.join(' ')}`;
    const bingHits = await fetchBingNewsRss(siteQuery, timeoutMs).catch(() => []);
    for (const b of bingHits) {
      if (isPaywalledDomain(b.url) || isJsShellUrl(b.url) || isLowQualityCompanion(b.url, b.source)) {
        continue;
      }
      const sim = jaccardSimilarity(targetTokens, titleTokens(b.title));
      if (sim < 0.45) continue;
      const ctx = await fetchArticleContext(b.url, { timeoutMs }).catch(() => null);
      if (ctx?.ok && ctx.excerpt && ctx.excerpt.length >= 160) {
        return {
          title: ctx.title || b.title,
          source: item.source || ctx.source,
          url: ctx.url || b.url,
          excerpt: ctx.excerpt.slice(0, 1400),
        };
      }
    }
  }

  return null;
}

function countSharedTokens(text = '', refTokens = new Set()) {
  if (!text || refTokens.size === 0) return 0;
  const itemToks = new Set(extractQueryTokens(text));
  let hits = 0;
  for (const t of itemToks) {
    if (refTokens.has(t)) hits += 1;
  }
  return hits;
}

/**
 * Searches companion news coverage across Bing News RSS and Google News RSS,
 * recovers editorial decks for paywalled/headline-only stories, and scrapes up to
 * 2 non-paywalled companion articles for substantive factual grounding.
 */
export async function searchCompanionCoverage(story = {}, { timeoutMs = 6000 } = {}) {
  const rawTitle = String(story.title || '').trim();
  if (!rawTitle) {
    return { deckFromSearch: '', companionItems: [], companionExcerpts: [] };
  }

  const titleTokList = extractQueryTokens(rawTitle);
  const q1 =
    titleTokList.length >= 2
      ? titleTokList.slice(0, 7).join(' ')
      : rawTitle.replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();

  const [bing1, google1] = await Promise.all([
    fetchBingNewsRss(q1, timeoutMs),
    fetchGoogleNewsRssSearch(q1, timeoutMs),
  ]);

  let deckFromSearch = '';
  const origTitleTokSet = titleTokens(rawTitle);
  for (const item of bing1) {
    if (!item.description || item.description.length < 35) continue;
    if (isLowQualityCompanion(item.url, item.source)) continue;
    const itemTokSet = titleTokens(item.title);
    const sim = jaccardSimilarity(origTitleTokSet, itemTokSet);
    let shared = 0;
    for (const t of itemTokSet) {
      if (origTitleTokSet.has(t)) shared += 1;
    }
    if (sim >= 0.45 || shared >= 3) {
      deckFromSearch = item.description;
      break;
    }
  }

  const combinedExtra = [story.snippet, deckFromSearch].filter(Boolean).join(' ');
  const titleTokSet = new Set(titleTokList);
  const newTokens = extractQueryTokens(combinedExtra).filter((t) => !titleTokSet.has(t));

  let bing2 = [];
  let google2 = [];
  if (newTokens.length >= 2) {
    const q2 = [...titleTokList.slice(0, 3), ...newTokens.slice(0, 4)].join(' ');
    [bing2, google2] = await Promise.all([
      fetchBingNewsRss(q2, timeoutMs),
      fetchGoogleNewsRssSearch(q2, timeoutMs),
    ]);
  }

  const refTokens = new Set([...titleTokList, ...extractQueryTokens(combinedExtra)]);
  const minOverlap = Math.min(2, Math.max(1, refTokens.size));

  const seenNorms = new Set();
  const relevantItems = [];
  for (const item of [...bing1, ...bing2, ...google1, ...google2]) {
    if (isLowQualityCompanion(item.url, item.source)) continue;
    const norm = item.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!norm || seenNorms.has(norm)) continue;
    const overlap = countSharedTokens(`${item.title} ${item.description}`, refTokens);
    if (overlap < minOverlap) continue;
    seenNorms.add(norm);
    relevantItems.push({ ...item, overlap });
  }

  // Also cross-check already-cached direct-feed stories for zero-cost overlapping context
  const cachedStories = NEWS_CACHE.get('live_news_all')?.value?.stories || [];
  const rawTitleNorm = rawTitle.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cachedBonusExcerpts = [];
  for (const cs of cachedStories) {
    const norm = String(cs.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!norm || norm === rawTitleNorm || seenNorms.has(norm)) continue;
    const overlap = countSharedTokens(`${cs.title} ${cs.snippet || ''}`, refTokens);
    if (overlap >= 3) {
      seenNorms.add(norm);
      relevantItems.push({
        title: cs.title,
        description: cs.snippet || '',
        url: cs.url,
        source: cs.source,
        publishedAt: cs.publishedAt || '',
        origin: 'cache',
        overlap,
      });
      if (cs.articleExcerpt && cs.articleExcerpt.length >= 260) {
        cachedBonusExcerpts.push({
          title: cs.title,
          source: cs.source,
          url: cs.url,
          excerpt: cs.articleExcerpt.slice(0, 1400),
        });
      }
    }
  }

  relevantItems.sort((a, b) => {
    const aEd = EDITORIAL_SOURCE_PATTERN.test(a.source || '') ? 2 : 0;
    const bEd = EDITORIAL_SOURCE_PATTERN.test(b.source || '') ? 2 : 0;
    const aDesc = a.description ? 2 : 0;
    const bDesc = b.description ? 2 : 0;
    const aScore = a.overlap + aEd + aDesc + (a.origin === 'bing' ? 1 : 0);
    const bScore = b.overlap + bEd + bDesc + (b.origin === 'bing' ? 1 : 0);
    return bScore - aScore;
  });

  const scrapeCandidates = [];
  const seenUrls = new Set();
  for (const item of relevantItems) {
    if (scrapeCandidates.length >= 4) break;
    if (seenUrls.has(item.url)) continue;
    if (isPaywalledDomain(item.url) || isJsShellUrl(item.url)) continue;
    seenUrls.add(item.url);
    scrapeCandidates.push(item);
  }

  const fetched = await Promise.all(
    scrapeCandidates.map(async (item) => {
      const ctx = await fetchArticleContext(item.url, { timeoutMs: Math.min(5000, timeoutMs) });
      if (!ctx.ok || !ctx.excerpt || ctx.excerpt.length < 160) return null;
      return {
        title: ctx.title || item.title,
        source: item.source || ctx.source,
        url: ctx.url || item.url,
        excerpt: ctx.excerpt.slice(0, 1400),
      };
    })
  );

  const companionExcerpts = [...fetched.filter(Boolean), ...cachedBonusExcerpts].slice(0, 2);

  if (companionExcerpts.length < 2) {
    const openGoogleItems = [];
    const seenSrcUrls = new Set();
    for (const item of relevantItems) {
      if (openGoogleItems.length >= 3) break;
      if (!isJsShellUrl(item.url) || !item.sourceUrl) continue;
      if (isPaywalledDomain(item.sourceUrl) || isLowQualityCompanion(item.sourceUrl, item.source)) {
        continue;
      }
      if (seenSrcUrls.has(item.sourceUrl)) continue;
      seenSrcUrls.add(item.sourceUrl);
      openGoogleItems.push(item);
    }

    if (openGoogleItems.length > 0) {
      const resolved = await Promise.all(
        openGoogleItems.map((item) =>
          resolveOpenCompanionArticle(item, { timeoutMs: Math.min(4500, timeoutMs) }).catch(
            () => null
          )
        )
      );
      const seenExUrls = new Set(companionExcerpts.map((e) => e.url));
      for (const ex of resolved) {
        if (!ex || seenExUrls.has(ex.url)) continue;
        seenExUrls.add(ex.url);
        companionExcerpts.push(ex);
        if (companionExcerpts.length >= 2) break;
      }
    }
  }

  return {
    deckFromSearch,
    companionItems: relevantItems.slice(0, 8).map(({ overlap: _o, ...rest }) => rest),
    companionExcerpts: companionExcerpts.slice(0, 2),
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
      (extracted.excerpt ? `${extracted.excerpt.slice(0, 260)}…` : '');
    let publishedAt = new Date().toISOString();

    const slugQuery = extractReadableSlugFromUrl(check.url);
    if (!extracted.ok || isGenericBlockedTitle(title, host)) {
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
      }
    }

    if ((!snippet || snippet.startsWith('Referenced article from ')) && (title || slugQuery)) {
      const queryTitle = !isGenericBlockedTitle(title, host) ? title : slugQuery;
      const companion = await searchCompanionCoverage(
        { title: queryTitle, snippet: '' },
        { timeoutMs: 4500 }
      ).catch(() => null);
      if (companion?.deckFromSearch) {
        snippet = companion.deckFromSearch;
      }
    }

    if (!snippet && slugQuery) {
      snippet = `Referenced article from ${host} (${formatReadableSlugTitle(slugQuery)}).`;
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
    articleExcerpt: '',
    category: 'Custom',
  };
}

export function additionalReporting(primary,reserve,now=Date.now()){
  const recent=reserve.filter(s=>Date.parse(s.publishedAt)>=now-14*86400000 && Date.parse(s.publishedAt)<=now);
  const ids=new Set(primary.map(s=>s.id));
  const urls=new Set(primary.map(s=>canonicalizeNewsUrl(s.url)));
  return dedupeStories([...primary,...recent]).filter(s=>{
    const url=canonicalizeNewsUrl(s.url);
    if(!url || ids.has(s.id) || urls.has(url)) return false;
    ids.add(s.id);
    urls.add(url);
    return true;
  }).map(s=>({...s,desk:s.category,category:({Culture:'Society',International:'World',Discovery:'Tech',Ideas:'Society'})[s.category] || s.category}));
}
