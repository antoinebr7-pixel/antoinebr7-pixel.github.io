/**
 * Pipeline Step 2 — Per-Book Evidence Linker Agent (99 First-Edition Books)
 * Combines the 26 flagship books in `canon_config.json` with the 73-book expanded catalog
 * (`catalog_expanded_73.js`) and maps live Kalshi, Polymarket, and Metaculus contracts
 * (with 7d/30d RoC) to each individual first-edition book.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPANDED_BOOKS_73 } from '../config/catalog_expanded_73.js';
import { CIA_NIC_REPORTS } from '../config/cia_nic_reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '..', 'config', 'canon_config.json');

export const CANON_CONFIG = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

// Normalize pillar assignments on the original 26 books to align with the 7-theme 105-work taxonomy
const PILLAR_REMAP = {
  book_superforecasting: { pillar: 'psychology', pillarLabel: 'Psychology & Forecasting' },
  book_black_swan: { pillar: 'psychology', pillarLabel: 'Psychology & Forecasting' },
  book_how_world_really_works: { pillar: 'climate', pillarLabel: 'Climate, Energy & Food' },
  book_limits_to_growth: { pillar: 'climate', pillarLabel: 'Climate, Energy & Food' },
};

const CORE_26 = CANON_CONFIG.frameworks.map((b) => {
  const remap = PILLAR_REMAP[b.id];
  const pillar = remap ? remap.pillar : b.pillar;
  const pillarLabel =
    remap?.pillarLabel ||
    (pillar === 'macro'
      ? 'Economy & Investing'
      : pillar === 'cycles'
      ? 'Society, Risk & Cycles'
      : b.pillarLabel);
  return {
    ...b,
    pillar,
    pillarLabel,
    era: Number(b.year) >= 2024 ? '2024-2026' : 'pre-2024',
  };
});

export const THEORY_CANON = [...CORE_26, ...EXPANDED_BOOKS_73, ...CIA_NIC_REPORTS];

export const CANON_PILLARS = [
  { id: 'all', label: `All Works (${THEORY_CANON.length})` },
  { id: 'intelligence', label: 'CIA / NIC Reports' },
  { id: 'ai', label: 'AI & Technology' },
  { id: 'geopolitics', label: 'Geopolitics' },
  { id: 'macro', label: 'Economy & Investing' },
  { id: 'climate', label: 'Climate, Energy & Food' },
  { id: 'cycles', label: 'Society, Risk & Cycles' },
  { id: 'psychology', label: 'Psychology & Forecasting' },
];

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
