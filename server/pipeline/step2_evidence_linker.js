/**
 * Pipeline Step 2 — Evidence & Theory Linker Agent (15-Framework Core Council)
 * Loads the 15 canonical frameworks and 5 pillars from `server/config/canon_config.json`
 * and maps live Kalshi, Polymarket, and Metaculus contracts (with 7d/30d RoC) to each framework.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '..', 'config', 'canon_config.json');

export const CANON_CONFIG = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
export const THEORY_CANON = CANON_CONFIG.frameworks;
export const CANON_PILLARS = CANON_CONFIG.pillars;

function formatContractEvidence(m) {
  return {
    id: m.id,
    source: m.sourceLabel,
    title: m.title,
    domain: m.domain,
    probability: m.probability,
    delta7dPp: m.quant?.delta7dPp ?? null,
    delta30dPp: m.quant?.delta30dPp ?? null,
    roc7dPct: m.quant?.roc7dPct ?? null,
    roc30dPct: m.quant?.roc30dPct ?? null,
    momentumRegime: m.quant?.momentumRegime ?? 'Unpriced',
    volume: m.volume || 0,
    url: m.url,
  };
}

function selectContractsForFramework(markets, patternStrings = [], limit = 8) {
  const regexes = patternStrings.map((p) => new RegExp(p, 'i'));
  const matched = [];
  for (const m of markets) {
    if (m.probability === null) continue;
    const text = `${m.title} ${m.subtitle || ''} ${m.description || ''}`;
    let hits = 0;
    for (const rx of regexes) {
      if (rx.test(text)) hits += 1;
    }
    if (hits > 0) {
      matched.push({
        m,
        score: hits * 10 + (m.anchor ? 8 : 0) + Math.log10(Math.max(10, m.volume || 10)),
      });
    }
  }
  matched.sort((a, b) => b.score - a.score);
  return matched.slice(0, limit).map((x) => formatContractEvidence(x.m));
}

export function runStep2EvidenceLinker({ markets, quantSummary }) {
  const startedAt = Date.now();

  const frameworkEvidence = THEORY_CANON.map((fw) => {
    const contracts = selectContractsForFramework(markets, fw.matchPatterns, 8);
    return {
      ...fw,
      matchedCount: contracts.length,
      contracts,
    };
  });

  return {
    step: 'step2_evidence_linker',
    durationMs: Date.now() - startedAt,
    pillars: CANON_PILLARS,
    frameworkEvidence,
    macroAnchorSnapshot: {
      btc: quantSummary.btc,
      gold: quantSummary.gold,
      brent: quantSummary.brent,
      us10y: quantSummary.us10y,
      btcGoldCross: quantSummary.btcGoldCross,
    },
  };
}
