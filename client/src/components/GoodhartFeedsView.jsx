import React, { useMemo, useState } from 'react';

export default function GoodhartFeedsView({ data }) {
  const referee = data.pipeline?.theoryReferee;
  const blueprint = referee?.goodhartBlueprint || [];
  const markets = data.markets || [];
  const macroAssets = data.macro?.assets || [];

  // Interactive Brier Skill Score (BSS) Explorer
  const [bookProb, setBookProb] = useState(85);
  const [baseProb, setBaseProb] = useState(50);
  const [outcome, setOutcome] = useState(1); // 1 = Happened, 0 = Did Not Happen

  const pBook = bookProb / 100;
  const pBase = baseProb / 100;
  const bsBook = Math.pow(pBook - outcome, 2);
  const bsBase = Math.pow(pBase - outcome, 2);
  const bss = bsBase > 0.0001 ? 1 - bsBook / bsBase : 0;

  // Live Market Filter
  const [domainFilter, setDomainFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const filteredMarkets = useMemo(() => {
    return markets
      .filter((m) => m.probability !== null)
      .filter((m) => (domainFilter === 'all' ? true : m.domain === domainFilter))
      .filter((m) => (sourceFilter === 'all' ? true : m.source === sourceFilter))
      .slice(0, 36);
  }, [markets, domainFilter, sourceFilter]);

  return (
    <div className="stagger-in" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <section className="panel">
        <div className="editorial-kicker">Anti-Gaming Scoring Architecture &amp; Live Data Feeds</div>
        <h1 className="display" style={{ fontSize: 30, fontWeight: 500, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Goodhart-Proof Blueprint &amp; Live Ground-Truth Feeds
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 780, fontSize: 14.5 }}>
          Any single-number book rating will be gamed by authors and publishers. Meridian pairs every primary metric
          with a countervailing guardrail—anchored directly to liquid zero-sports prediction markets and spot macro feeds.
        </p>
      </section>

      {/* Goodhart Countermeasures Table */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Paired Architectural Countermeasures Against Goodhart&apos;s Law</h2>
            <p className="panel-sub">How the scoreboard neutralizes Regressional, Extremal, and Causal Goodhart gaming</p>
          </div>
          <span className="tag tag-info mono">Metric Tree Architecture</span>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 190 }}>Gaming Tactic</th>
                <th style={{ minWidth: 150 }}>Failure Mode</th>
                <th style={{ minWidth: 210 }}>Paired Countermeasure</th>
                <th style={{ minWidth: 260 }}>How It Works</th>
              </tr>
            </thead>
            <tbody>
              {blueprint.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong style={{ display: 'block', marginBottom: 4 }}>{row.gamingTactic}</strong>
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{row.howItGames}</span>
                  </td>
                  <td>
                    <span className="tag tag-challenged mono">{row.failureMode}</span>
                  </td>
                  <td>
                    <strong style={{ color: 'var(--valid)' }}>{row.countermeasure}</strong>
                  </td>
                  <td style={{ color: 'var(--ink-secondary)', fontSize: 12.8 }}>{row.mechanism}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Brier Skill Score (BSS) Sandbox */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Interactive Brier Skill Score (BSS) Sandbox</h2>
            <p className="panel-sub">
              Test why repeating a 95% consensus (&quot;The Kurzweil Trick&quot;) earns 0.00 skill credit—and why 100%-certain misses destroy your score.
            </p>
          </div>
          <span className="tag tag-neutral mono">0.00–1.00 Binary Brier Scale</span>
        </div>

        <div className="grid-2" style={{ gap: 22, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span>Book&apos;s Implied Forecast Probability</span>
                <strong className="mono">{bookProb}%</strong>
              </div>
              <input
                type="range"
                className="range-slider"
                min={1}
                max={99}
                value={bookProb}
                onChange={(e) => setBookProb(Number(e.target.value))}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span>Publication-Day Market / Base-Rate Consensus</span>
                <strong className="mono">{baseProb}%</strong>
              </div>
              <input
                type="range"
                className="range-slider"
                min={1}
                max={99}
                value={baseProb}
                onChange={(e) => setBaseProb(Number(e.target.value))}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Realized Outcome:</span>
              <button
                type="button"
                className={`pill-btn ${outcome === 1 ? 'active' : ''}`}
                onClick={() => setOutcome(1)}
              >
                Event Happened (y = 1)
              </button>
              <button
                type="button"
                className={`pill-btn ${outcome === 0 ? 'active' : ''}`}
                onClick={() => setOutcome(0)}
              >
                Did Not Happen (y = 0)
              </button>
            </div>
          </div>

          <div className="kpi-rail">
            <div className="kpi-cell">
              <div className="kpi-label">Book Brier Score</div>
              <div className="kpi-value">{bsBook.toFixed(3)}</div>
              <div className="kpi-sub">Lower is better (0.00 = perfect)</div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">Baseline Brier</div>
              <div className="kpi-value">{bsBase.toFixed(3)}</div>
              <div className="kpi-sub">Market / base-rate benchmark</div>
            </div>
            <div className="kpi-cell" style={{ gridColumn: 'span 2' }}>
              <div className="kpi-label">Brier Skill Score: BSS = 1 − (BS / Baseline)</div>
              <div className={`kpi-value ${bss > 0.05 ? 'delta-up' : bss < -0.05 ? 'delta-down' : ''}`}>
                {bss >= 0 ? '+' : ''}
                {bss.toFixed(2)}
              </div>
              <div className="kpi-sub">
                {bss > 0.15
                  ? 'Genuine non-consensus predictive skill.'
                  : bss >= -0.05
                  ? 'Near-zero skill over publication-day consensus (base-rate padding blocked).'
                  : 'Underperformed naive publication-day baseline.'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Month Macro Anchors Strip */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Deep Spot &amp; Futures Macro Benchmarks (Liquidity Floor)</h2>
            <p className="panel-sub">
              Where prediction-market order books are thin, Meridian defaults to deep spot/futures benchmarks.
            </p>
          </div>
          <span className="tag tag-valid mono">Liquidity Floor Active</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          {macroAssets.map((a) => (
            <div key={a.id} className="kpi-cell" style={{ background: 'var(--bg-elevated)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span className="kpi-label" style={{ marginBottom: 0 }}>{a.name}</span>
                <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>{a.symbol}</span>
              </div>
              <div className="kpi-value">
                {a.unit === '%' ? `${a.current}%` : `$${Number(a.current).toLocaleString()}`}
              </div>
              <div className="kpi-sub mono">
                <span className={a.change6mPct >= 0 ? 'delta-up' : 'delta-down'}>
                  {a.change6mPct >= 0 ? '+' : ''}{a.change6mPct}% 6M
                </span>
                {a.quant?.annualizedVolPct ? ` · σ ${a.quant.annualizedVolPct}%` : ''}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Non-Sports Odds Ledger */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Live Zero-Sports Prediction Market Contracts</h2>
            <p className="panel-sub">
              {data.filterAudit?.excludedCount?.toLocaleString() || 0} sports &amp; entertainment markets stripped out · Only Geopolitics, Macro &amp; AI retained.
            </p>
          </div>

          <div className="toolbar-group">
            <select className="select-field" value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)} aria-label="Filter markets by domain">
              <option value="all">All Domains</option>
              <option value="geopolitics">Geopolitics</option>
              <option value="macro">Macro &amp; Rates</option>
              <option value="ai">AI &amp; Compute</option>
            </select>
            <select className="select-field" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} aria-label="Filter markets by venue">
              <option value="all">All Venues</option>
              <option value="kalshi">Kalshi</option>
              <option value="polymarket">Polymarket</option>
              <option value="metaculus">Metaculus</option>
            </select>
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Venue</th>
                <th>Contract</th>
                <th>Domain</th>
                <th style={{ textAlign: 'right' }}>Live Odds</th>
                <th style={{ textAlign: 'right' }}>7D / 30D</th>
              </tr>
            </thead>
            <tbody>
              {filteredMarkets.map((m) => (
                <tr key={m.id}>
                  <td><span className="tag tag-neutral mono">{m.sourceLabel}</span></td>
                  <td>
                    <a href={m.url} target="_blank" rel="noreferrer" style={{ fontWeight: 500 }}>
                      {m.title}
                    </a>
                  </td>
                  <td><span className="tag tag-info">{m.domain}</span></td>
                  <td className="mono" style={{ textAlign: 'right', fontWeight: 700 }}>{m.probability}%</td>
                  <td className="mono" style={{ textAlign: 'right', fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    {m.quant?.delta7dPp !== null && m.quant?.delta7dPp !== undefined ? (
                      <span className={m.quant.delta7dPp >= 0 ? 'delta-up' : 'delta-down'}>
                        {m.quant.delta7dPp >= 0 ? '+' : ''}{m.quant.delta7dPp}pp
                      </span>
                    ) : '—'}
                    {' / '}
                    {m.quant?.delta30dPp !== null && m.quant?.delta30dPp !== undefined ? (
                      <span className={m.quant.delta30dPp >= 0 ? 'delta-up' : 'delta-down'}>
                        {m.quant.delta30dPp >= 0 ? '+' : ''}{m.quant.delta30dPp}pp
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
