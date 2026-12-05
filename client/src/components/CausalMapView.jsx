import React, { useMemo, useState } from 'react';

function domainColor(domain) {
  if (domain === 'geopolitics') return 'var(--geo)';
  if (domain === 'ai') return 'var(--ai)';
  return 'var(--macro)';
}

function domainBg(domain) {
  if (domain === 'geopolitics') return 'var(--geo-soft)';
  if (domain === 'ai') return 'var(--ai-soft)';
  return 'var(--macro-soft)';
}

export default function CausalMapView({ data }) {
  const { causalGraph, anchorOdds } = data.bigPicture;
  const assets = Object.fromEntries(data.macro.assets.map((a) => [a.id, a]));

  const [selectedId, setSelectedId] = useState('hormuz');
  const [lens, setLens] = useState('all'); // all | macro | ai

  // Interactive What-If Scenario Sliders
  const [hormuzSim, setHormuzSim] = useState(Math.round(anchorOdds.hormuzApr));
  const [taiwanSim, setTaiwanSim] = useState(Math.round(anchorOdds.taiwanRisk));
  const [aiCoderSim, setAiCoderSim] = useState(Math.round(anchorOdds.superCoder2027));

  const isSimulated =
    hormuzSim !== Math.round(anchorOdds.hormuzApr) ||
    taiwanSim !== Math.round(anchorOdds.taiwanRisk) ||
    aiCoderSim !== Math.round(anchorOdds.superCoder2027);

  // Compute simulated ripple effects relative to baseline live odds
  const sim = useMemo(() => {
    const dHormuz = hormuzSim - anchorOdds.hormuzApr; // positive = reopening more likely (bullish relief)
    const dTaiwan = taiwanSim - anchorOdds.taiwanRisk; // positive = more chip crisis risk
    const dAi = aiCoderSim - anchorOdds.superCoder2027; // positive = faster software AI takeoff

    const brentEst = Math.max(62, Math.min(148, Number((assets.brent.current - dHormuz * 0.34 + dTaiwan * 0.22).toFixed(1))));
    const us10yEst = Math.max(3.6, Math.min(5.6, Number((assets.us10y.current - dHormuz * 0.0085 - dTaiwan * 0.006).toFixed(2))));
    const btcShiftPct = Number((dHormuz * 0.38 - dTaiwan * 0.55 + dAi * 0.08).toFixed(1));
    const btcEst = Math.round(assets.btc.current * (1 + btcShiftPct / 100));
    const goldShiftPct = Number((-dHormuz * 0.14 + dTaiwan * 0.42).toFixed(1));
    const goldEst = Math.round(assets.gold.current * (1 + goldShiftPct / 100));

    let regimeSummary = 'Baseline live market pricing.';
    if (dHormuz >= 20 && dTaiwan <= 5) {
      regimeSummary =
        'Hormuz De-Escalation Relief: Crude sheds its chokepoint premium, 10Y yields cool, USD softens, unlocking sharp mean-reversion in BTC and lowering AI data-center power costs.';
    } else if (dTaiwan >= 15) {
      regimeSummary =
        'Semiconductor Shock Regime: Gold surges on sovereign safe-haven demand while BTC and AI hardware equities sell off sharply on advanced-node supply disruption.';
    } else if (dAi >= 18) {
      regimeSummary =
        'Software Takeoff Acceleration: Faster autonomous engineering compresses enterprise AI payback horizons, strengthening hyperscaler earnings resilience despite elevated rates.';
    } else if (dHormuz <= -8) {
      regimeSummary =
        'Deepening Energy Stagflation: Brent presses above $100/bbl, pinning central banks hawkish and widening the Gold-over-BTC divergence.';
    } else if (isSimulated) {
      regimeSummary =
        'Adjusted scenario recalculating cross-asset transmission through oil, 10Y discount rates, and semiconductor supply risk.';
    }

    return {
      brentEst,
      us10yEst,
      btcEst,
      btcShiftPct,
      goldEst,
      goldShiftPct,
      regimeSummary,
    };
  }, [hormuzSim, taiwanSim, aiCoderSim, anchorOdds, assets, isSimulated]);

  const visibleNodes = causalGraph.nodes.filter((n) => {
    if (lens === 'all') return true;
    if (lens === 'macro') return ['hormuz', 'brent', 'fed', 'btc', 'gold'].includes(n.id);
    return ['taiwan', 'brent', 'fed', 'compute', 'ai_milestones', 'ai_security'].includes(n.id);
  });
  const visibleSet = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = causalGraph.edges.filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to));

  const selectedNode = causalGraph.nodes.find((n) => n.id === selectedId) || causalGraph.nodes[0];
  const incoming = causalGraph.edges.filter((e) => e.to === selectedNode.id);
  const outgoing = causalGraph.edges.filter((e) => e.from === selectedNode.id);
  const nodeMap = Object.fromEntries(causalGraph.nodes.map((n) => [n.id, n]));

  function resetSim() {
    setHormuzSim(Math.round(anchorOdds.hormuzApr));
    setTaiwanSim(Math.round(anchorOdds.taiwanRisk));
    setAiCoderSim(Math.round(anchorOdds.superCoder2027));
  }

  function displayMetric(node) {
    if (!isSimulated) return node.metric;
    if (node.id === 'hormuz') return `Sim: ${hormuzSim}% (Apr '27)`;
    if (node.id === 'brent') return `Sim: $${sim.brentEst}/bbl`;
    if (node.id === 'fed') return `Sim: US10Y ${sim.us10yEst}%`;
    if (node.id === 'btc') return `Sim: $${sim.btcEst.toLocaleString()} (${sim.btcShiftPct >= 0 ? '+' : ''}${sim.btcShiftPct}%)`;
    if (node.id === 'gold') return `Sim: $${sim.goldEst.toLocaleString()} (${sim.goldShiftPct >= 0 ? '+' : ''}${sim.goldShiftPct}%)`;
    if (node.id === 'taiwan') return `Sim: ${taiwanSim}% Blockade`;
    if (node.id === 'ai_milestones') return `Sim: ${aiCoderSim}% Coder '27`;
    return node.metric;
  }

  return (
    <div>
      <section className="editorial-hero" style={{ paddingBottom: 16, marginBottom: 20 }}>
        <div className="kicker">Interactive Transmission Network</div>
        <h1 className="hero-headline" style={{ fontSize: 'clamp(24px, 2.8vw, 34px)' }}>
          Connect the Dots: Geopolitics → Liquidity → Assets &amp; AI
        </h1>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
            Click any node to inspect upstream drivers &amp; downstream ripple effects, or drag the scenario sliders to stress-test the system.
          </span>
          <div className="filter-pills">
            {[
              { id: 'all', label: 'Unified Web' },
              { id: 'macro', label: 'Hormuz × BTC & Gold' },
              { id: 'ai', label: 'Geopolitics × AI Stack' },
            ].map((tab) => (
              <button
                key={tab.id}
                className={`filter-pill ${lens === tab.id ? 'active' : ''}`}
                onClick={() => setLens(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="causal-layout">
        {/* Left: Interactive SVG Causal Graph */}
        <div className="causal-svg-wrap">
          <svg
            viewBox="0 0 960 420"
            width="100%"
            style={{ minWidth: 740, height: 'auto', display: 'block' }}
            role="img"
            aria-label="Causal transmission graph connecting geopolitical odds, macro assets, and AI trajectories"
          >
            <defs>
              <marker id="arrow-pos" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--macro)" />
              </marker>
              <marker id="arrow-inv" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--geo)" />
              </marker>
            </defs>

            {/* Subtle horizontal band labels */}
            <text x="16" y="24" fontSize="11" fontWeight="600" fill="var(--ink-muted)" letterSpacing="0.06em">
              MACRO &amp; GEOPOLITICAL TRANSMISSION LAYER
            </text>
            <line x1="16" y1="252" x2="944" y2="252" stroke="var(--border)" strokeDasharray="4 4" />
            <text x="16" y="274" fontSize="11" fontWeight="600" fill="var(--ink-muted)" letterSpacing="0.06em">
              AI CAPABILITY, CHIPS &amp; SECURITY LAYER
            </text>

            {/* Edges */}
            {visibleEdges.map((edge, idx) => {
              const from = nodeMap[edge.from];
              const to = nodeMap[edge.to];
              const isHighlighted = edge.from === selectedNode.id || edge.to === selectedNode.id;
              const x1 = from.x + 76;
              const y1 = from.y + 34;
              const x2 = to.x + 76;
              const y2 = to.y + 34;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2 - (Math.abs(y1 - y2) < 25 ? 24 : 0);
              const stroke = edge.polarity === 'inverse' ? 'var(--geo)' : 'var(--macro)';

              return (
                <g key={idx} opacity={isHighlighted ? 1 : 0.35}>
                  <path
                    d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 2.4 : 1.5}
                    strokeDasharray={edge.polarity === 'inverse' ? '5 4' : undefined}
                    markerEnd={edge.polarity === 'inverse' ? 'url(#arrow-inv)' : 'url(#arrow-pos)'}
                  />
                </g>
              );
            })}

            {/* Nodes */}
            {visibleNodes.map((node) => {
              const selected = node.id === selectedNode.id;
              const color = domainColor(node.domain);
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 16}, ${node.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(node.id)}
                >
                  <rect
                    width="184"
                    height="68"
                    rx="10"
                    fill="var(--bg-surface)"
                    stroke={selected ? color : 'var(--border-strong)'}
                    strokeWidth={selected ? 2.4 : 1.2}
                  />
                  <rect width="5" height="68" rx="2.5" fill={color} />
                  <text x="15" y="21" fontSize="11.5" fontWeight="600" fill="var(--ink-primary)">
                    {node.label.length > 23 ? `${node.label.slice(0, 22)}…` : node.label}
                  </text>
                  <text
                    x="15"
                    y="41"
                    fontSize="12"
                    fontWeight="600"
                    fill={color}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {displayMetric(node).slice(0, 24)}
                  </text>
                  <text x="15" y="57" fontSize="10.5" fill="var(--ink-muted)">
                    {node.source}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Legend + Selected Node Detail */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className={`tag tag-${selectedNode.domain}`}>{selectedNode.domain}</span>
                <strong style={{ fontSize: 15 }}>{selectedNode.label}</strong>
                <span className="mono" style={{ fontSize: 13, color: domainColor(selectedNode.domain) }}>
                  {displayMetric(selectedNode)}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'flex', gap: 14 }}>
                <span>━━ Direct amplifier</span>
                <span>╌╌ Inverse / headwind link</span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>{selectedNode.summary}</p>

            <div className="grid-2" style={{ gap: 12, marginTop: 4 }}>
              <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Upstream Drivers ({incoming.length})
                </div>
                {incoming.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Primary exogenous geopolitical / market catalyst.</div>
                ) : (
                  incoming.map((e, i) => (
                    <div key={i} style={{ fontSize: 12.5, marginBottom: 5 }}>
                      <strong>{nodeMap[e.from].label}:</strong>{' '}
                      <span style={{ color: 'var(--ink-secondary)' }}>{e.label}</span>
                    </div>
                  ))
                )}
              </div>

              <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Downstream Shockwaves ({outgoing.length})
                </div>
                {outgoing.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Terminal risk outcome tracked across forecasters.</div>
                ) : (
                  outgoing.map((e, i) => (
                    <div key={i} style={{ fontSize: 12.5, marginBottom: 5 }}>
                      <strong>→ {nodeMap[e.to].label}:</strong>{' '}
                      <span style={{ color: 'var(--ink-secondary)' }}>{e.label}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: What-If Scenario Stress-Test */}
        <aside className="panel">
          <div className="panel-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 className="panel-title" style={{ fontSize: 19 }}>What-If Stress Test</h2>
              <div className="panel-sub">Shift prediction-market odds to preview ripple effects</div>
            </div>
            {isSimulated && (
              <button className="btn" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={resetSim}>
                Reset
              </button>
            )}
          </div>

          <div className="slider-group">
            <div className="slider-label-row">
              <span>Hormuz Normal &lt;Apr &apos;27</span>
              <span className="mono" style={{ color: 'var(--geo)' }}>{hormuzSim}%</span>
            </div>
            <input
              id="slider-hormuz"
              className="slider-input"
              type="range"
              min="2"
              max="85"
              value={hormuzSim}
              onChange={(e) => setHormuzSim(Number(e.target.value))}
            />
            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              Live baseline: {anchorOdds.hormuzApr}% · Slide right for diplomatic reopening
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-label-row">
              <span>Taiwan Blockade Risk (&lt;2028)</span>
              <span className="mono" style={{ color: 'var(--amber)' }}>{taiwanSim}%</span>
            </div>
            <input
              id="slider-taiwan"
              className="slider-input"
              type="range"
              min="5"
              max="65"
              value={taiwanSim}
              onChange={(e) => setTaiwanSim(Number(e.target.value))}
            />
            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              Live baseline: {anchorOdds.taiwanRisk}% · TSMC advanced-node chokepoint
            </div>
          </div>

          <div className="slider-group">
            <div className="slider-label-row">
              <span>Superhuman AI Coder (&apos;27)</span>
              <span className="mono" style={{ color: 'var(--ai)' }}>{aiCoderSim}%</span>
            </div>
            <input
              id="slider-ai"
              className="slider-input"
              type="range"
              min="15"
              max="90"
              value={aiCoderSim}
              onChange={(e) => setAiCoderSim(Number(e.target.value))}
            />
            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
              Live baseline: {anchorOdds.superCoder2027}% · Metaculus AI 2027 benchmark
            </div>
          </div>

          <div className="sim-impact-grid">
            <div className="sim-metric">
              <div className="sim-metric-label">Implied Brent</div>
              <div className="sim-metric-val">${sim.brentEst}/bbl</div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Implied US10Y</div>
              <div className="sim-metric-val">{sim.us10yEst}%</div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Implied BTC</div>
              <div className={`sim-metric-val ${sim.btcShiftPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                ${sim.btcEst.toLocaleString()}
              </div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Implied Gold</div>
              <div className={`sim-metric-val ${sim.goldShiftPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                ${sim.goldEst.toLocaleString()}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              background: domainBg(isSimulated ? 'geopolitics' : 'macro'),
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <strong style={{ display: 'block', marginBottom: 4 }}>Scenario Readout:</strong>
            {sim.regimeSummary}
          </div>
        </aside>
      </div>
    </div>
  );
}
