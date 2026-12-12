/**
 * Meridian "Connect the Dots" Causal Engine & Hybrid Big-Picture Synthesizer.
 * Combines live Kalshi, Polymarket, and Metaculus odds with 6-month macro trajectories
 * to produce structured causal maps, scenario stress-tests, and executive briefings.
 */

const ANCHOR_FALLBACK_MARKETS = [
  {
    id: 'anchor:hormuz-jan27',
    source: 'kalshi',
    sourceLabel: 'Kalshi',
    ticker: 'KXHORMUZNORM-27JAN',
    title: 'Strait of Hormuz shipping traffic returns to normal before Jan 1, 2027?',
    subtitle: 'IMF PortWatch 7-day vessel transit benchmark (~4.4/day vs 60 normal)',
    description:
      'Resolves Yes if 7-day average vessel transit calls through the Strait of Hormuz return to pre-crisis baseline before January 1, 2027.',
    probability: 4.0,
    changePct: -3.2,
    volume: 1420000,
    volume24h: 81000,
    closeDate: '2027-01-01T00:00:00Z',
    url: 'https://kalshi.com/tag/strait-of-hormuz',
    domain: 'geopolitics',
    secondaryDomains: ['macro'],
    themes: ['hormuz-energy'],
    live: false,
    anchor: true,
  },
  {
    id: 'anchor:hormuz-apr27',
    source: 'kalshi',
    sourceLabel: 'Kalshi',
    ticker: 'KXHORMUZNORM-27APR',
    title: 'Strait of Hormuz shipping traffic returns to normal before Apr 1, 2027?',
    subtitle: 'Multi-horizon maritime chokepoint normalization odds',
    description:
      'Tracks odds of sustained diplomatic de-escalation or naval escort normalization restoring Hormuz tanker transit before Q2 2027.',
    probability: 16.0,
    changePct: -1.8,
    volume: 940000,
    volume24h: 54000,
    closeDate: '2027-04-01T00:00:00Z',
    url: 'https://kalshi.com/tag/strait-of-hormuz',
    domain: 'geopolitics',
    secondaryDomains: ['macro'],
    themes: ['hormuz-energy'],
    live: false,
    anchor: true,
  },
  {
    id: 'anchor:hormuz-poly-dec',
    source: 'polymarket',
    sourceLabel: 'Polymarket',
    ticker: 'strait-of-hormuz-normal-dec-31',
    title: 'Will Strait of Hormuz traffic return to normal by December 31?',
    subtitle: 'Polymarket maritime chokepoint benchmark',
    description: 'Resolves Yes if IMF PortWatch reports normalized tanker transits by year-end.',
    probability: 3.0,
    changePct: -2.5,
    volume: 5800000,
    volume24h: 124000,
    closeDate: '2026-12-31T23:59:00Z',
    url: 'https://polymarket.com/',
    domain: 'geopolitics',
    secondaryDomains: ['macro'],
    themes: ['hormuz-energy'],
    live: false,
    anchor: true,
  },
];

function findSignal(markets, regex, fallbackProb) {
  const match = markets.find((m) => m.probability !== null && regex.test(`${m.title} ${m.subtitle || ''}`));
  if (match) return { market: match, probability: match.probability };
  return { market: null, probability: fallbackProb };
}

/**
 * Ensures key chokepoint & structural anchor markets exist alongside live API markets
 * without duplicating markets already returned live.
 */
export function mergeWithAnchors(liveMarkets) {
  const merged = [...liveMarkets];
  for (const anchor of ANCHOR_FALLBACK_MARKETS) {
    const exists = merged.some(
      (m) =>
        m.source === anchor.source &&
        /hormuz/i.test(m.title) &&
        (/apr/i.test(anchor.title) ? /apr/i.test(m.title) : /dec|jan/i.test(m.title))
    );
    if (!exists) merged.push(anchor);
  }
  return merged;
}

export function buildBigPicture({ markets, macro }) {
  const byId = Object.fromEntries(macro.assets.map((a) => [a.id, a]));
  const btc = byId.btc;
  const gold = byId.gold;
  const brent = byId.brent;
  const us10y = byId.us10y;

  // Locate core live signals from Kalshi / Polymarket / Metaculus
  const hormuzShort = findSignal(markets, /hormuz.*(dec|jan|feb|above 60)/i, 3.0);
  const hormuzQ1 = findSignal(markets, /hormuz.*(apr|march|q2)/i, 16.0);
  const fedSignal = findSignal(markets, /fed.*(hike|increase.*25|above 4\.00)/i, 98.0);
  const taiwanSignal = findSignal(markets, /taiwan.*(blockade|invad|china|quarantine|conflict)/i, 14.5);
  const agiWeakSignal = findSignal(markets, /weakly general ai|non-robotic|agi.*2027/i, 64.0);
  const weightLeakSignal = findSignal(markets, /model weights.*(stolen|leaked)|cyber.*frontier/i, 68.0);
  const superCoderSignal = findSignal(markets, /superhuman.*(cod|software)|ai.*autonomy/i, 51.0);

  // Regime indices (0-100)
  const chokepointStress = Math.min(
    98,
    Math.max(15, Math.round(100 - hormuzQ1.probability * 1.4 + (brent.current - 75) * 0.55))
  );
  const liquiditySqueeze = Math.min(
    96,
    Math.max(
      20,
      Math.round(52 + (us10y.current - 4.2) * 38 + (btc.change6mPct < 0 ? Math.abs(btc.change6mPct) * 0.65 : -10))
    )
  );
  const aiVelocity = Math.min(
    95,
    Math.max(25, Math.round(agiWeakSignal.probability * 0.6 + superCoderSignal.probability * 0.45 + 10))
  );

  // Build interactive Causal Graph ("Connect the Dots")
  const causalGraph = {
    nodes: [
      {
        id: 'hormuz',
        label: 'Strait of Hormuz Reopening',
        domain: 'geopolitics',
        metric: `${hormuzShort.probability}% (Jan) / ${hormuzQ1.probability}% (Apr)`,
        source: hormuzShort.market?.sourceLabel || 'Kalshi · Polymarket',
        x: 90,
        y: 115,
        status: 'critical',
        summary: `Shipping traffic sits near ~4–5 transits/day vs 60 normal. Markets price only ${hormuzShort.probability}% odds of normalization before Jan 2027 and ${hormuzQ1.probability}% before April.`,
      },
      {
        id: 'brent',
        label: 'Brent Crude Oil',
        domain: 'macro',
        metric: `$${brent.current}/bbl (${brent.change6mPct > 0 ? '+' : ''}${brent.change6mPct}% 6M)`,
        source: '6M Energy Benchmark',
        x: 315,
        y: 80,
        status: 'elevated',
        summary: `Energy war premium holds Brent near $${brent.current}/bbl (forecast cone $${brent.forecast.bear}–$${brent.forecast.bull}). Every sustained $10 oil shock feeds straight into headline CPI.`,
      },
      {
        id: 'fed',
        label: 'Fed Policy & Strong USD',
        domain: 'macro',
        metric: `US10Y ${us10y.current}% · Hawkish`,
        source: fedSignal.market?.sourceLabel || 'Polymarket · Kalshi',
        x: 545,
        y: 115,
        status: 'elevated',
        summary: `Energy-driven inflation traps central banks hawkish even as labor data softens — pushing the US Dollar toward multi-year highs and keeping the 10Y yield pinned near ${us10y.current}%.`,
      },
      {
        id: 'btc',
        label: 'Bitcoin (BTC)',
        domain: 'macro',
        metric: `$${Math.round(btc.current).toLocaleString()} (${btc.change6mPct > 0 ? '+' : ''}${btc.change6mPct}% 6M)`,
        source: btc.live ? 'Live 6M + Forecast' : '6M + Forecast',
        x: 785,
        y: 55,
        status: 'stressed',
        summary: `Down ${Math.abs(btc.change6mPct)}% over 6 months (forecast cone $${(btc.forecast.bear / 1000).toFixed(0)}k–$${(btc.forecast.bull / 1000).toFixed(0)}k). Acting as the purest real-time barometer of global dollar liquidity & rate tightening.`,
      },
      {
        id: 'gold',
        label: 'Gold (XAU)',
        domain: 'macro',
        metric: `$${Math.round(gold.current).toLocaleString()}/oz (${gold.change6mPct > 0 ? '+' : ''}${gold.change6mPct}% 6M)`,
        source: gold.live ? 'Live 6M + Forecast' : '6M + Forecast',
        x: 785,
        y: 190,
        status: 'balanced',
        summary: `Trading near $${Math.round(gold.current).toLocaleString()}/oz (forecast $${Math.round(gold.forecast.bear).toLocaleString()}–$${Math.round(gold.forecast.bull).toLocaleString()}). Caught in a tug-of-war: surging USD caps breakouts while Hormuz risk & BTC rotation build a structural floor.`,
      },
      {
        id: 'taiwan',
        label: 'Taiwan / Chip Supply Risk',
        domain: 'geopolitics',
        metric: `${taiwanSignal.probability}% Blockade (<2028)`,
        source: 'Metaculus · Polymarket',
        x: 90,
        y: 330,
        status: 'watch',
        summary: `Tail risk of Taiwan Strait quarantine or tighter semiconductor export controls remains the single largest physical bottleneck under frontier AI scaling.`,
      },
      {
        id: 'compute',
        label: 'AI Power & Compute Capex',
        domain: 'ai',
        metric: 'Power & Margin Pinch',
        source: 'Energy × Semis Cross-Link',
        x: 345,
        y: 330,
        status: 'elevated',
        summary: `Higher energy costs from Middle East disruption + ${us10y.current}% borrowing rates raise hyperscaler capex hurdles just as markets scrutinize frontier lab Q4 revenue conversion.`,
      },
      {
        id: 'ai_milestones',
        label: 'Frontier AI / AGI Timelines',
        domain: 'ai',
        metric: `Aug '27 (SW) · Jun '30 (Full)`,
        source: 'Metaculus AI 2027',
        x: 615,
        y: 330,
        status: 'accelerating',
        summary: `Metaculus puts non-robotic general AI median at Aug 2027 and superhuman coding by end-2027 at ${superCoderSignal.probability}%, while embodied robotics pushes full AGI out to Jun 2030.`,
      },
      {
        id: 'ai_security',
        label: 'Model Weight Proliferation',
        domain: 'ai',
        metric: `${weightLeakSignal.probability}% Leak/Theft (<2030)`,
        source: 'Metaculus AI Futures',
        x: 825,
        y: 330,
        status: 'critical',
        summary: `Forecasters assign ${weightLeakSignal.probability}% odds that closed frontier weights are stolen or leaked before 2030 — turning AI security into a sovereign national-security arena.`,
      },
    ],
    edges: [
      {
        from: 'hormuz',
        to: 'brent',
        strength: 'high',
        polarity: 'inverse',
        label: 'Low reopening odds sustain war premium',
      },
      {
        from: 'brent',
        to: 'fed',
        strength: 'high',
        polarity: 'positive',
        label: 'Oil floor keeps CPI sticky → hawkish Fed',
      },
      {
        from: 'fed',
        to: 'btc',
        strength: 'high',
        polarity: 'inverse',
        label: 'Tighter USD liquidity compresses BTC',
      },
      {
        from: 'fed',
        to: 'gold',
        strength: 'medium',
        polarity: 'inverse',
        label: 'Strong USD & real yields cap rallies',
      },
      {
        from: 'hormuz',
        to: 'gold',
        strength: 'medium',
        polarity: 'positive',
        label: 'Chokepoint fear fuels sovereign bullion bid',
      },
      {
        from: 'btc',
        to: 'gold',
        strength: 'medium',
        polarity: 'inverse',
        label: 'Crypto drawdown rotates capital to gold',
      },
      {
        from: 'brent',
        to: 'compute',
        strength: 'medium',
        polarity: 'positive',
        label: 'Energy shock raises data-center power costs',
      },
      {
        from: 'fed',
        to: 'compute',
        strength: 'medium',
        polarity: 'inverse',
        label: 'High 10Y yields lift AI capex hurdle rate',
      },
      {
        from: 'taiwan',
        to: 'compute',
        strength: 'high',
        polarity: 'inverse',
        label: 'Advanced-node foundry single point of failure',
      },
      {
        from: 'compute',
        to: 'ai_milestones',
        strength: 'high',
        polarity: 'positive',
        label: 'Scaling compute compresses software AGI timelines',
      },
      {
        from: 'ai_milestones',
        to: 'ai_security',
        strength: 'high',
        polarity: 'positive',
        label: 'Higher capability raises state-actor theft incentives',
      },
    ],
  };

  // Executive Big-Picture Synthesis
  const synthesis = {
    generatedAt: new Date().toISOString(),
    headline: 'Energy Chokepoint Meets Tight Liquidity — While Software AI Outpaces Physical Bottlenecks',
    regimeTag: 'Stagflation Friction · Bifurcated AI Acceleration',
    regimes: [
      {
        id: 'chokepoint',
        label: 'Chokepoint & Geopolitical Stress',
        score: chokepointStress,
        tone: 'amber',
        caption: `Hormuz normalization priced at only ${hormuzShort.probability}% (Jan) / ${hormuzQ1.probability}% (Apr)`,
      },
      {
        id: 'liquidity',
        label: 'Global Liquidity Squeeze',
        score: liquiditySqueeze,
        tone: 'terracotta',
        caption: `US10Y at ${us10y.current}% + BTC ${btc.change6mPct}% (6M) signal tight dollar conditions`,
      },
      {
        id: 'ai_velocity',
        label: 'AI Capability Velocity',
        score: aiVelocity,
        tone: 'cobalt',
        caption: `Non-robotic AGI median Aug '27 vs. Full embodied AGI Jun '30`,
      },
    ],
    macroGeopolitics: {
      title: 'Geopolitics & Macro — Connecting the Dots',
      tldr: `Prediction markets are pricing a prolonged Strait of Hormuz disruption (${hormuzShort.probability}% odds of normal traffic by Jan '27; ${hormuzQ1.probability}% by Apr '27), keeping Brent crude pinned near $${brent.current}/bbl. That energy floor is preventing clean disinflation, keeping the Fed hawkish and the US Dollar strong — which explains why Bitcoin has slid ${btc.change6mPct}% over 6 months to ~$${Math.round(btc.current).toLocaleString()} while Gold holds resiliently near $${Math.round(gold.current).toLocaleString()}/oz as a geopolitical and crypto-rotation hedge.`,
      dots: [
        {
          step: '01 · Chokepoint Reality',
          signal: `Hormuz Normal <Apr '27: ${hormuzQ1.probability}%`,
          meaning: `Markets no longer treat the Hormuz shutdown as a brief scare. Sustained low tanker transits lock a structural geopolitical floor under Brent (~$${brent.current}/bbl).`,
        },
        {
          step: '02 · The Policy Trap',
          signal: `US10Y ${us10y.current}% vs. Cooling Payrolls`,
          meaning: `Elevated oil collides with weakening labor data — classic stagflation friction. Central banks cannot easily ease while energy inflation risks re-accelerating.`,
        },
        {
          step: '03 · BTC vs. Gold Divergence',
          signal: `BTC $${Math.round(btc.current).toLocaleString()} (${btc.change6mPct}% 6M) · Gold $${Math.round(gold.current).toLocaleString()} (${gold.change6mPct}% 6M)`,
          meaning: `BTC is behaving like leveraged global liquidity (hurt by high real yields and ETF outflows; 6M forecast cone $${(btc.forecast.bear / 1000).toFixed(0)}k–$${(btc.forecast.bull / 1000).toFixed(0)}k). Gold is absorbing safe-haven flows from both geopolitics and crypto drawdown, creating an asymmetric floor near $3,600–$3,700 even against a surging dollar.`,
        },
        {
          step: '04 · What Breaks the Regime?',
          signal: 'Watch Hormuz Reopening Odds > 35%',
          meaning: `The single highest-leverage macro pivot is a diplomatic breakthrough in Hormuz. If reopening odds jump above 35–40%, oil rapidly sheds $15–20/bbl, 10Y yields roll over, USD softens, and BTC gets its cleanest macro relief catalyst while Gold briefly dips before resuming its secular trend.`,
        },
      ],
    },
    aiBigPicture: {
      title: 'AI & Compute — Connecting the Dots',
      tldr: `Forecasters on Metaculus see software intelligence accelerating faster than physical infrastructure can absorb it: non-robotic general AI sits at a median of Aug 2027 (${superCoderSignal.probability}% odds of superhuman software engineering autonomy by end-2027), yet embodied robotics pushes full AGI out to Jun 2030. Simultaneously, geopolitical energy shocks, ${us10y.current}% borrowing rates, Taiwan foundry tail risk (${taiwanSignal.probability}%), and a ${weightLeakSignal.probability}% probability of frontier weight theft before 2030 are turning AI from a pure software story into a capital-intensive, national-security race.`,
      dots: [
        {
          step: '01 · The 3-Year Definition Gap',
          signal: `Software AGI: Aug '27 vs. Full Embodied: Jun '30`,
          meaning: `The real near-term shock is purely digital: autonomous coding, cyber, and knowledge work hit inflection 3 years before physical robotics catches up.`,
        },
        {
          step: '02 · Macro Bites AI Capex',
          signal: `Energy Costs + ${us10y.current}% Rates vs. Lab Revenue`,
          meaning: `Expensive energy from Middle East tension and higher discount rates raise the bar for hyperscaler AI ROI. Any frontier lab revenue miss triggers sharper equity drawdowns when money isn't free.`,
        },
        {
          step: '03 · Physical Bottleneck',
          signal: `Taiwan Blockade Risk: ${taiwanSignal.probability}% (<2028)`,
          meaning: `Even a low-teens probability of Taiwan Strait disruption creates enormous expected-value fragility because leading-edge AI training silicon remains hyper-concentrated in TSMC.`,
        },
        {
          step: '04 · Sovereign Proliferation',
          signal: `Weight Leak / Theft <2030: ${weightLeakSignal.probability}%`,
          meaning: `With 2-in-3 odds of frontier weights leaking or being exfiltrated this decade, durable moats shift away from static model weights toward energy access, distribution, proprietary data loops, and inference efficiency.`,
        },
      ],
    },
    divergences: [
      {
        title: 'Oil Volatility vs. Diplomatic Complacency',
        left: `Brent ~$${brent.current}/bbl (off >$115 peak)`,
        right: `Hormuz Normal <Apr '27: only ${hormuzQ1.probability}%`,
        insight:
          'Crude has retraced from extreme spikes on demand-slowdown fears, yet prediction markets still price an 84% chance that Hormuz shipping stays abnormal through Q1 2027 — leaving energy upside underpriced if inventories draw down.',
      },
      {
        title: 'BTC Sentiment vs. Macro Pivot Sensitivity',
        left: `BTC ${btc.change6mPct}% over 6M (~$${Math.round(btc.current).toLocaleString()})`,
        right: `Gold holding ~$${Math.round(gold.current).toLocaleString()}/oz`,
        insight:
          'Capital is rotating from digital risk-beta (BTC) into physical sovereign safety (Gold). Historically, extreme BTC/Gold divergence near tightening peaks sets up violent mean-reversion once energy disinflation allows central banks to blink.',
      },
      {
        title: 'Lab Capability Timelines vs. Public-Market ROI Skepticism',
        left: `Metaculus Superhuman Coder '27: ${superCoderSignal.probability}%`,
        right: 'Tech equities repricing Q4 lab revenue misses',
        insight:
          'Forecasters keep pulling capability timelines closer even as public markets question near-term capex payback — signaling a classic timing mismatch between infrastructure spend (today) and autonomous enterprise productivity (2027–2028).',
      },
    ],
  };

  return {
    synthesis,
    causalGraph,
    anchorOdds: {
      hormuzJan: hormuzShort.probability,
      hormuzApr: hormuzQ1.probability,
      fedHawkish: fedSignal.probability,
      taiwanRisk: taiwanSignal.probability,
      superCoder2027: superCoderSignal.probability,
      weightLeak2030: weightLeakSignal.probability,
    },
  };
}

/**
 * Optional LLM-powered deep briefing or custom "Ask the Signal Desk" answer.
 * Falls back cleanly to a smart deterministic analysis when no LLM key is provided.
 */
export async function generateBriefingAnswer({
  question = '',
  focus = 'all',
  overview,
  runtimeKeys = {},
}) {
  const geminiKey = runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY;
  const openaiKey = runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY;
  const anthropicKey = runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

  const compactContext = {
    asOf: overview.updatedAt,
    macro: overview.macro.assets.map((a) => ({
      name: a.name,
      current: `${a.unit}${a.current}${a.suffix || ''}`,
      change6mPct: `${a.change6mPct}%`,
      change1mPct: `${a.change1mPct}%`,
      forecast6m: `${a.unit}${a.forecast.bear} – ${a.unit}${a.forecast.base} – ${a.unit}${a.forecast.bull}`,
    })),
    anchorOdds: overview.bigPicture.anchorOdds,
    topLiveMarkets: overview.markets.slice(0, 18).map((m) => ({
      source: m.sourceLabel,
      domain: m.domain,
      title: m.title,
      probability: m.probability !== null ? `${m.probability}%` : 'n/a',
    })),
  };

  const systemPrompt =
    'You are Meridian, a senior geopolitical, macro, and frontier-AI intelligence strategist. ' +
    'Synthesize prediction-market odds (Kalshi, Polymarket, Metaculus) with 6-month macro asset moves (BTC, Gold, Brent Crude, US10Y). ' +
    'Connect the dots causally, highlight second-order consequences, stay strictly non-sports, be concise, concrete, and cite exact numbers from the data provided. ' +
    'Structure your answer in 3 crisp sections: (1) Direct Synthesis, (2) Causal Chain, (3) Key Triggers to Watch.';

  const userPrompt = question.trim()
    ? `User question: ${question.trim()}\nFocus lens: ${focus}\n\nLive market & macro snapshot:\n${JSON.stringify(compactContext, null, 2)}`
    : `Produce a fresh executive "Big Picture" intelligence memo for focus="${focus}" connecting geopolitics, macro assets (6M trajectories & forecasts), and AI.\n\nLive snapshot:\n${JSON.stringify(compactContext, null, 2)}`;

  // 1. Try Gemini if configured
  if (geminiKey) {
    const geminiModels = [
      ...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash', 'gemini-3.5-flash-lite']),
    ];
    for (const model of geminiModels) {
      try {
        const res = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${geminiKey}`,
            },
            body: JSON.stringify({
              model,
              reasoning_effort: 'low',
              temperature: 0.35,
              max_tokens: 1200,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
              ],
            }),
            signal: AbortSignal.timeout(25000),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) return { provider: `Gemini (${model})`, mode: 'llm', answer: text };
        }
      } catch {
        // try fallback model or provider
      }
    }
  }

  // 2. Try OpenAI if configured
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.35,
          max_tokens: 900,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) return { provider: 'OpenAI GPT-4o-mini', mode: 'llm', answer: text };
      }
    } catch {
      // fall through
    }
  }

  // 3. Try Anthropic if configured
  if (anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-latest',
          max_tokens: 900,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.content?.map((c) => c.text).join('\n');
        if (text) return { provider: 'Anthropic Claude', mode: 'llm', answer: text };
      }
    } catch {
      // fall through
    }
  }

  // 4. Built-in deterministic signal desk fallback (zero API keys needed!)
  const q = question.toLowerCase();
  const byId = Object.fromEntries(overview.macro.assets.map((a) => [a.id, a]));
  const a = overview.bigPicture.anchorOdds;

  let answer;
  if (/hormuz|oil|iran|energy|brent/.test(q)) {
    answer =
      `**1. Direct Synthesis (Chokepoint & Energy)**\n` +
      `Kalshi and Polymarket assign only **${a.hormuzJan}%** odds to Strait of Hormuz shipping normalizing before Jan 2027 (and **${a.hormuzApr}%** before Apr 2027). That keeps Brent Crude elevated near **$${byId.brent.current}/bbl** (${byId.brent.change6mPct > 0 ? '+' : ''}${byId.brent.change6mPct}% over 6M).\n\n` +
      `**2. Causal Chain Across Assets**\n` +
      `Prolonged Hormuz friction → sticky headline inflation → US 10Y pinned near **${byId.us10y.current}%** → strong USD → **Bitcoin** pressured at **$${Math.round(byId.btc.current).toLocaleString()}** (${byId.btc.change6mPct}% 6M) while **Gold** holds **$${Math.round(byId.gold.current).toLocaleString()}/oz** on sovereign safe-haven demand. Higher energy costs also raise hyperscaler AI data-center power expenses.\n\n` +
      `**3. Trigger to Watch**\n` +
      `If Hormuz April reopening odds break above **35–40%**, expect Brent to reprice toward **$${byId.brent.forecast.bear}/bbl**, relieving real-rate pressure on BTC and AI growth multiples.`;
  } else if (/ai|agi|chip|taiwan|nvidia|tsmc|openai|claude|compute/.test(q)) {
    answer =
      `**1. Direct Synthesis (AI & Compute)**\n` +
      `Metaculus forecasters place non-robotic general AI at **Aug 2027** (with **${a.superCoder2027}%** odds of superhuman coding autonomy by end-2027), yet full embodied AGI remains **Jun 2030** — a 3-year gap between digital capability and physical execution.\n\n` +
      `**2. Geopolitical & Macro Coupling**\n` +
      `AI scaling is now directly tied to geopolitics and rates: Taiwan blockade risk sits at **${a.taiwanRisk}%** (<2028), Hormuz keeps energy costs elevated (Brent **$${byId.brent.current}/bbl**), and **${byId.us10y.current}%** 10Y yields punish slow revenue conversion. Meanwhile, a **${a.weightLeak2030}%** chance of frontier weight theft before 2030 erodes pure weight-secrecy moats.\n\n` +
      `**3. Trigger to Watch**\n` +
      `Watch the spread between enterprise AI revenue growth and hyperscaler capex, alongside any uptick in Taiwan Strait quarantine odds above **20%**.`;
  } else if (/btc|bitcoin|gold|crypto|fed|rate/.test(q)) {
    answer =
      `**1. Direct Synthesis (BTC vs. Gold Regime)**\n` +
      `Over the last 6 months, **Bitcoin** moved **${byId.btc.change6mPct}%** to **$${Math.round(byId.btc.current).toLocaleString()}** (6M forecast cone: $${byId.btc.forecast.bear.toLocaleString()}–$${byId.btc.forecast.bull.toLocaleString()}), while **Gold** sits at **$${Math.round(byId.gold.current).toLocaleString()}/oz** (${byId.gold.change6mPct}% 6M; cone: $${byId.gold.forecast.bear.toLocaleString()}–$${byId.gold.forecast.bull.toLocaleString()}).\n\n` +
      `**2. Why They Are Diverging**\n` +
      `With Brent near **$${byId.brent.current}/bbl** (Hormuz normal <Apr '27 at just **${a.hormuzApr}%**) and US10Y at **${byId.us10y.current}%**, liquidity-sensitive BTC absorbs the brunt of dollar strength, while Gold captures both geopolitical hedging and rotation out of crypto.\n\n` +
      `**3. Trigger to Watch**\n` +
      `A dovish FOMC surprise or Hormuz de-escalation is the primary catalyst for BTC to close its drawdown gap relative to Gold.`;
  } else {
    answer =
      `**1. Direct Synthesis (Unified Big Picture)**\n` +
      `Two structural forces dominate right now: **(A) Geopolitical Stagflation Friction** — Strait of Hormuz normalization odds sit at just **${a.hormuzJan}%** (Jan) / **${a.hormuzApr}%** (Apr), keeping Brent at **$${byId.brent.current}/bbl** and US10Y at **${byId.us10y.current}%**, pressuring BTC (**$${Math.round(byId.btc.current).toLocaleString()}**, ${byId.btc.change6mPct}% 6M) while putting a geopolitical floor under Gold (**$${Math.round(byId.gold.current).toLocaleString()}/oz**). **(B) Bifurcated AI Acceleration** — software AGI timelines pull into **Aug 2027** (${a.superCoder2027}% superhuman coder by end-'27) even as Taiwan chip risk (**${a.taiwanRisk}%**), energy costs, and model weight theft risk (**${a.weightLeak2030}%**) intensify.\n\n` +
      `**2. Core Connection Most Investors Miss**\n` +
      `The same Middle East energy chokepoint tightening liquidity for Bitcoin and Gold is raising power and capital costs for AI infrastructure — making energy de-escalation a simultaneous macro and tech catalyst.\n\n` +
      `**3. Add an LLM Key for Custom Deep Dives**\n` +
      `This response used Meridian's built-in deterministic synthesis engine. Add a Gemini, OpenAI, or Anthropic key in Settings to unlock free-form LLM intelligence memos grounded in your live odds feed.`;
  }

  return {
    provider: 'Meridian Deterministic Signal Engine',
    mode: 'deterministic',
    answer,
  };
}
