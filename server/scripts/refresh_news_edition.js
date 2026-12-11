import 'dotenv/config';
import { fetchKalshiMarkets } from '../connectors/kalshi.js';
import { fetchPolymarketMarkets } from '../connectors/polymarket.js';
import { fetchMetaculusMarkets } from '../connectors/metaculus.js';
import { fetchMacroAssets } from '../connectors/macro.js';
import { runSynthesisPipeline } from '../pipeline/index.js';
import { refreshDailyNewsEdition } from '../services/news_lens_agent.js';

async function main() {
  const [kalshi, polymarket, metaculus, macro] = await Promise.all([
    fetchKalshiMarkets(),
    fetchPolymarketMarkets(),
    fetchMetaculusMarkets(process.env.METACULUS_API_TOKEN),
    fetchMacroAssets(),
  ]);

  const pipeline = await runSynthesisPipeline({
    rawMarkets: [...kalshi.markets, ...polymarket.markets, ...metaculus.markets],
    macro,
  });

  const overview = {
    updatedAt: pipeline.asOf,
    markets: pipeline.markets,
    pipeline,
    _evidenceMap: pipeline.evidenceMap,
  };

  const result = await refreshDailyNewsEdition({ overview, force: true });
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('Failed to refresh News Lens edition:', err);
  process.exit(1);
});
