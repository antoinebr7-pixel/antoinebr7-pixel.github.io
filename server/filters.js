/**
 * Strict Non-Sports & Non-Entertainment Filter + Domain Classifier.
 * Ensures zero sports/pop-culture noise leaks into Meridian's Geopolitics, Macro, and AI lenses.
 */

const BLOCKED_CATEGORY_PATTERNS = [
  /\bsports?\b/i,
  /\bentertainment\b/i,
  /\bpop\s*culture\b/i,
  /\bcelebrity\b/i,
  /\bmusic\b/i,
  /\bmovies?\b/i,
  /\btelevision\b/i,
  /\bgaming\b/i,
  /\besports?\b/i,
  /\bweather\b/i,
];

const BLOCKED_CONTENT_REGEX = new RegExp(
  [
    // Major leagues & tournaments
    '\\b(nfl|nba|wnba|mlb|nhl|mls|ncaa|ufc|mma|pga|lpga|atp|wta|fifa|uefa|epl|la liga|serie a|bundesliga|ligue 1|champions league|europa league|premier league|world cup|super bowl|stanley cup|world series|march madness|olympics|paralympics|nascar|formula 1|f1 grand prix|indycar|motogp|wwe|aew|ipl|cricket|rugby|afl|cfl|xfl|pwhl)\\b',
    // Sports betting / gameplay phrasing
    '\\b(touchdown|quarterback|home run|batting average|rushing yards|passing yards|rebounds|assists|three-pointers|points scored|goals scored|clean sheet|red card|yellow card|knockout|submission|heavyweight|welterweight|lightweight|playoffs|postseason|wild card|mvp award|heisman|cy young|ballon d.?or|golden boot|draft pick|free agency|spread|over\\/under|moneyline|parlay|halftime|inning|checkmate|grandmaster|chess championship)\\b',
    // Common sports team / match patterns
    '\\b(vs\\.?\\s+[A-Z][a-z]+.*(win|beat|score|match|game)|fc\\s+[a-z]+|[a-z]+\\s+fc\\b|lakers|celtics|warriors|knicks|yankees|dodgers|chiefs|eagles|cowboys|49ers|ravens|bills|arsenal|chelsea|liverpool|manchester (city|united)|real madrid|barcelona|bayern munich|psg|juventus|inter milan|ac milan|atletico madrid|tottenham|aston villa|newcastle united)\\b',
    // Esports & entertainment
    '\\b(league of legends|dota 2|counter-strike|cs2|valorant|overwatch|fortnite|esports|oscar|academy award|grammy|emmy|golden globe|bafta|box office|rotten tomatoes|billboard hot 100|spotify streams|taylor swift|beyonce|drake|kardashian|bachelor|bachelorette|survivor|big brother|love island|eurovision|gta vi|gta 6|video game sales)\\b',
    // Specific non-strategic personal/novelty markets
    '\\b(mrbeast|jake paul|logan paul|kanye west|kim kardashian|elon musk tweet|tweets? this week|posts? on x)\\b',
  ].join('|'),
  'i'
);

const DOMAIN_RULES = {
  ai: [
    /\b(artificial intelligence|agi|asi|superintelligence|frontier model|foundation model|large language model|llm|openai|gpt-?5|gpt-?6|o3|o4|anthropic|claude|deepmind|gemini|xai|grok|deepseek|llama|mistral|meta ai|midjourney|sora)\b/i,
    /\b(nvidia|tsmc|asml|semiconductor|gpu cluster|ai chips?|h100|h200|b200|blackwell|rubin|foundry|lithography|data center|ai power|nuclear.*ai|compute|flops|training run|model weights|benchmark|arc-agi|swe-bench|turing test|autonomous agent|humanoid robot|ai regulation|ai safety|eu ai act|export controls.*chip)\b/i,
  ],
  geopolitics: [
    /\b(strait of hormuz|hormuz|red sea|suez|bab el-mandeb|panama canal|chokepoint|shipping|tanker)\b/i,
    /\b(iran|israel|gaza|hezbollah|houthi|middle east|saudi|opec|syria|lebanon|yemen|iraq|tehran)\b/i,
    /\b(taiwan|china|beijing|xi jinping|south china sea|pla|blockade|reunification|ccp|hong kong)\b/i,
    /\b(russia|ukraine|putin|zelensky|nato|kremlin|ceasefire|crimea|donbas|nuclear weapon|missile|sanctions)\b/i,
    /\b(tariff|trade war|geopolitic|military|invasion|conflict|war\b|treaty|embargo|regime|prime minister|president|parliament|election|eu\b|european union|g7|brics|greenland|venezuela|north korea|pyongyang|india.*pakistan|kashmir|sudan)\b/i,
  ],
  macro: [
    /\b(fed\b|federal reserve|fomc|interest rate|rate cut|rate hike|bps|basis points|jerome powell|central bank|ecb|bank of japan|boj|boe|quantitative tightening|yield curve)\b/i,
    /\b(inflation|cpi|pce|recession|gdp|unemployment|nonfarm payrolls|jobs report|stagflation|treasury|10-year|debt ceiling|fiscal deficit|us dollar|dxy|bond yield)\b/i,
    /\b(bitcoin|btc|ethereum|eth|crypto|solana|gold\b|xau|silver\b|crude oil|brent|wti|oil price|natural gas|copper|commodity|s&p 500|nasdaq|dow jones|stock market|vix|equities)\b/i,
  ],
};

/**
 * Returns true if the market should be strictly excluded (sports, entertainment, novelty).
 */
export function isExcludedMarket({ title = '', description = '', category = '', tags = [] }) {
  const catText = `${category} ${tags.join(' ')}`;
  if (BLOCKED_CATEGORY_PATTERNS.some((rx) => rx.test(catText))) {
    return true;
  }
  const combined = `${title} ${description.slice(0, 320)}`;
  return BLOCKED_CONTENT_REGEX.test(combined);
}

/**
 * Classifies a non-excluded market into 'geopolitics' | 'macro' | 'ai' | null.
 * Returns { domain, subtags, relevanceScore } or null if unrelated.
 */
export function classifyMarket({ title = '', description = '', category = '', tags = [] }) {
  if (isExcludedMarket({ title, description, category, tags })) {
    return null;
  }

  const titleText = `${title} ${category} ${tags.join(' ')}`;
  const fullText = `${titleText} ${description.slice(0, 300)}`;

  const scores = { ai: 0, geopolitics: 0, macro: 0 };

  for (const [domain, patterns] of Object.entries(DOMAIN_RULES)) {
    for (const rx of patterns) {
      if (rx.test(titleText)) scores[domain] += 3;
      else if (rx.test(fullText)) scores[domain] += 1;
    }
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [bestDomain, bestScore] = ranked[0];

  if (bestScore === 0) return null;

  // Assign strategic theme tags for "Connect the Dots" linking
  const themes = [];
  if (/hormuz|iran|oil|brent|wti|opec|middle east|red sea/i.test(fullText)) themes.push('hormuz-energy');
  if (/taiwan|china|tsmc|semiconductor|chip|export control|south china sea/i.test(fullText)) themes.push('taiwan-chips');
  if (/fed\b|fomc|rate|inflation|cpi|recession|payroll|gdp|yield|dollar/i.test(fullText)) themes.push('fed-liquidity');
  if (/bitcoin|btc|crypto|ethereum|gold|xau|silver/i.test(fullText)) themes.push('btc-gold');
  if (/agi|openai|anthropic|claude|gemini|deepseek|frontier|model weight|ai\b|compute|nvidia/i.test(fullText)) themes.push('ai-frontier');
  if (/russia|ukraine|nato|ceasefire|europe|tariff|trade war/i.test(fullText)) themes.push('geopolitical-order');

  return {
    domain: bestDomain,
    secondaryDomains: ranked.filter(([d, s]) => d !== bestDomain && s > 0).map(([d]) => d),
    themes: themes.length ? themes : [bestDomain],
    relevanceScore: bestScore,
  };
}
