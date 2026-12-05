import React from 'react';

function formatPrice(asset, value) {
  const num = Number(value);
  const formatted = num >= 1000 ? Math.round(num).toLocaleString() : num.toFixed(num < 20 ? 2 : 1);
  return `${asset.unit || ''}${formatted}${asset.suffix || ''}`;
}

function AssetTrajectoryChart({ asset }) {
  const history = asset.history || [];
  const { bear, base, bull } = asset.forecast;
  const allValues = [...history.map((h) => h.price), bear, base, bull];
  const minVal = Math.min(...allValues) * 0.96;
  const maxVal = Math.max(...allValues) * 1.04;
  const range = Math.max(0.01, maxVal - minVal);

  const W = 520;
  const H = 175;
  const padL = 12;
  const padR = 64;
  const padT = 16;
  const padB = 26;
  const splitX = 355; // End of 6M actuals, start of 6M forecast cone

  const mapY = (v) => padT + ((maxVal - v) / range) * (H - padT - padB);
  const histPoints = history.map((pt, i) => {
    const x = padL + (i / Math.max(1, history.length - 1)) * (splitX - padL);
    const y = mapY(pt.price);
    return { x, y, ...pt };
  });

  const linePath = histPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${splitX} ${H - padB} L ${padL} ${H - padB} Z`;

  const lastPt = histPoints[histPoints.length - 1];
  const endX = W - padR;
  const yBull = mapY(bull);
  const yBase = mapY(base);
  const yBear = mapY(bear);

  const isDown = asset.change6mPct < 0;
  const strokeColor = asset.id === 'brent' ? 'var(--geo)' : asset.id === 'us10y' ? 'var(--amber)' : isDown ? 'var(--down)' : 'var(--macro)';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ height: 'auto', display: 'block' }}>
      {/* Horizontal gridlines */}
      {[0.2, 0.5, 0.8].map((t, i) => {
        const y = padT + t * (H - padT - padB);
        return <line key={i} x1={padL} y1={y} x2={endX} y2={y} stroke="var(--border)" strokeWidth="1" />;
      })}

      {/* Historical area + line */}
      <path d={areaPath} fill={strokeColor} opacity="0.09" />
      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />

      {/* Today divider */}
      <line x1={splitX} y1={padT} x2={splitX} y2={H - padB} stroke="var(--border-strong)" strokeDasharray="3 3" />

      {/* Forecast cone polygon */}
      <polygon
        points={`${lastPt.x},${lastPt.y} ${endX},${yBull} ${endX},${yBear}`}
        fill="var(--ai)"
        opacity="0.14"
      />
      {/* Base forecast dashed trajectory */}
      <line
        x1={lastPt.x}
        y1={lastPt.y}
        x2={endX}
        y2={yBase}
        stroke="var(--ai)"
        strokeWidth="2"
        strokeDasharray="5 4"
      />
      {/* Current spot dot */}
      <circle cx={lastPt.x} cy={lastPt.y} r="4" fill={strokeColor} />

      {/* Cone endpoint labels */}
      <text x={endX + 6} y={yBull + 4} fontSize="10.5" fill="var(--up)" style={{ fontFamily: 'var(--font-mono)' }}>
        {formatPrice(asset, bull)}
      </text>
      <text x={endX + 6} y={yBase + 4} fontSize="10.5" fontWeight="600" fill="var(--ai)" style={{ fontFamily: 'var(--font-mono)' }}>
        {formatPrice(asset, base)}
      </text>
      <text x={endX + 6} y={yBear + 4} fontSize="10.5" fill="var(--down)" style={{ fontFamily: 'var(--font-mono)' }}>
        {formatPrice(asset, bear)}
      </text>

      {/* X axis labels */}
      <text x={padL} y={H - 6} fontSize="10.5" fill="var(--ink-muted)">
        6M Ago ({history[0]?.date?.slice(5)})
      </text>
      <text x={splitX - 18} y={H - 6} fontSize="10.5" fontWeight="600" fill="var(--ink-primary)">
        Now
      </text>
      <text x={endX - 58} y={H - 6} fontSize="10.5" fill="var(--ai)">
        +6M Cone
      </text>
    </svg>
  );
}

export default function MacroForecastView({ data }) {
  const { assets } = data.macro;
  const markets = data.markets;

  function relatedOddsFor(assetId) {
    const matcher =
      assetId === 'btc'
        ? /bitcoin|btc|fed|rate/i
        : assetId === 'gold'
          ? /gold|hormuz|inflation|dollar|recession/i
          : assetId === 'brent'
            ? /hormuz|iran|oil|brent|opec|middle east/i
            : /fed|fomc|cpi|inflation|recession|rate/i;
    return markets.filter((m) => m.probability !== null && matcher.test(m.title)).slice(0, 2);
  }

  return (
    <div>
      <section className="editorial-hero" style={{ paddingBottom: 16, marginBottom: 22 }}>
        <div className="kicker">6-Month Actuals × Probability-Weighted Forecast Cones</div>
        <h1 className="hero-headline" style={{ fontSize: 'clamp(24px, 2.8vw, 34px)' }}>
          Macro Assets Through the Prediction-Market Lens
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 820, fontSize: 14 }}>
          Comparing where Bitcoin, Gold, Brent Crude, and US 10-Year Yields have traveled over the last 180 days
          against their forward 6-month forecast cones — anchored directly to the live Kalshi &amp; Polymarket odds moving them.
        </p>
      </section>

      <div className="grid-2">
        {assets.map((asset) => {
          const linked = relatedOddsFor(asset.id);
          return (
            <article key={asset.id} className="asset-card">
              <div className="panel-header" style={{ marginBottom: 0 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 className="panel-title" style={{ fontSize: 20 }}>{asset.name}</h2>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{asset.symbol}</span>
                  </div>
                  <div className="panel-sub">{asset.category} · {asset.source}</div>
                </div>
                <span className={`tag ${asset.live ? 'tag-macro' : 'tag-neutral'}`}>
                  {asset.live ? 'Live 180D' : 'Benchmark'}
                </span>
              </div>

              <div className="asset-price-row">
                <div>
                  <div className="asset-price">{formatPrice(asset, asset.current)}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 3 }}>
                    6M Range: <span className="mono">{formatPrice(asset, asset.low6m)}</span> –{' '}
                    <span className="mono">{formatPrice(asset, asset.high6m)}</span>
                    {asset.quant?.annualizedVolPct ? (
                      <>
                        {' '}· Ann. Vol: <strong className="mono" style={{ color: 'var(--ink-primary)' }}>{asset.quant.annualizedVolPct}%</strong>
                        {' '}· Max DD: <span className="mono delta-down">{asset.quant.maxDrawdown6mPct}%</span>
                      </>
                    ) : (
                      <> · Vol: {asset.volatility}</>
                    )}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div
                    className={`mono ${asset.change6mPct >= 0 ? 'delta-up' : 'delta-down'}`}
                    style={{ fontSize: 16, fontWeight: 600 }}
                  >
                    {asset.change6mPct >= 0 ? '+' : ''}
                    {asset.change6mPct}% <span style={{ fontSize: 11, fontWeight: 400 }}>6M</span>
                  </div>
                  <div
                    className={`mono ${asset.change1mPct >= 0 ? 'delta-up' : 'delta-down'}`}
                    style={{ fontSize: 12.5 }}
                  >
                    {asset.change1mPct >= 0 ? '+' : ''}
                    {asset.change1mPct}% <span style={{ fontSize: 11 }}>1M</span>
                  </div>
                </div>
              </div>

              <AssetTrajectoryChart asset={asset} />

              <div className="cone-pills">
                <div className="cone-pill">
                  <div className="cone-pill-label">Bear Case (6M)</div>
                  <div className="cone-pill-val delta-down">{formatPrice(asset, asset.forecast.bear)}</div>
                </div>
                <div className="cone-pill">
                  <div className="cone-pill-label">Base Forecast</div>
                  <div className="cone-pill-val" style={{ color: 'var(--ai)' }}>
                    {formatPrice(asset, asset.forecast.base)}
                  </div>
                </div>
                <div className="cone-pill">
                  <div className="cone-pill-label">Bull Case (6M)</div>
                  <div className="cone-pill-val delta-up">{formatPrice(asset, asset.forecast.bull)}</div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 13.2, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                <strong style={{ color: 'var(--ink-primary)' }}>{asset.forecast.bias}:</strong> {asset.forecast.summary}
              </p>

              {linked.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)', marginBottom: 6 }}>
                    Linked Prediction-Market Catalysts
                  </div>
                  {linked.map((m) => (
                    <a
                      key={m.id}
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        fontSize: 12.5,
                        padding: '5px 0',
                        borderBottom: '1px dashed var(--border)',
                      }}
                    >
                      <span style={{ color: 'var(--ink-primary)' }}>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginRight: 6 }}>
                          [{m.sourceLabel}]
                        </span>
                        {m.title}
                      </span>
                      <span className="mono" style={{ fontWeight: 600, flexShrink: 0 }}>
                        {m.probability}%
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
