import React, { useMemo, useState } from 'react';

function formatVolume(market) {
  if (market.source === 'metaculus') {
    return `${(market.forecasters || market.volume || 0).toLocaleString()} forecasters`;
  }
  const v = market.volume || 0;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M vol`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K vol`;
  return `${v} contracts`;
}

function domainColor(domain) {
  if (domain === 'geopolitics') return 'var(--geo)';
  if (domain === 'ai') return 'var(--ai)';
  return 'var(--macro)';
}

export default function OddsFeedView({ data }) {
  const [domain, setDomain] = useState('all'); // all | geopolitics | macro | ai
  const [source, setSource] = useState('all'); // all | kalshi | polymarket | metaculus
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('activity'); // activity | prob_desc | prob_asc

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.markets
      .filter((m) => (domain === 'all' ? true : m.domain === domain || m.secondaryDomains?.includes(domain)))
      .filter((m) => (source === 'all' ? true : m.source === source))
      .filter((m) =>
        !q
          ? true
          : `${m.title} ${m.subtitle || ''} ${m.description || ''} ${m.sourceLabel}`.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'roc7') return Math.abs(b.quant?.delta7dPp ?? -1) - Math.abs(a.quant?.delta7dPp ?? -1);
        if (sortBy === 'roc30') return Math.abs(b.quant?.delta30dPp ?? -1) - Math.abs(a.quant?.delta30dPp ?? -1);
        if (sortBy === 'prob_desc') return (b.probability ?? -1) - (a.probability ?? -1);
        if (sortBy === 'prob_asc') return (a.probability ?? 101) - (b.probability ?? 101);
        const aHas = a.probability !== null ? 1 : 0;
        const bHas = b.probability !== null ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
        return (b.volume24h || 0) - (a.volume24h || 0) || (b.volume || 0) - (a.volume || 0);
      });
  }, [data.markets, domain, source, query, sortBy]);

  return (
    <div>
      <section className="editorial-hero" style={{ paddingBottom: 16, marginBottom: 20 }}>
        <div className="kicker">Multi-Platform Odds Aggregator · Zero Sports Enforced</div>
        <h1 className="hero-headline" style={{ fontSize: 'clamp(24px, 2.8vw, 34px)' }}>
          Live Geopolitics, Macro &amp; AI Markets
        </h1>
        <div className="hero-meta">
          <span>
            Showing <strong className="mono">{filtered.length}</strong> of{' '}
            <strong className="mono">{data.markets.length}</strong> strategic markets
          </span>
          <span>·</span>
          <span className="sports-audit-badge">
            ✓ Zero-Sports Filter Active ({data.filterAudit.excludedCount.toLocaleString()} sports/entertainment excluded)
          </span>
        </div>
      </section>

      <div className="filters-toolbar">
        <div className="filter-pills">
          {[
            { id: 'all', label: `All Strategic (${data.markets.length})` },
            { id: 'geopolitics', label: `Geopolitics (${data.filterAudit.domains.geopolitics})` },
            { id: 'macro', label: `Macro & Assets (${data.filterAudit.domains.macro})` },
            { id: 'ai', label: `AI & Compute (${data.filterAudit.domains.ai})` },
          ].map((d) => (
            <button
              key={d.id}
              className={`filter-pill ${domain === d.id ? 'active' : ''}`}
              onClick={() => setDomain(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            aria-label="Filter by platform"
            className="btn"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="all">All Platforms</option>
            <option value="kalshi">Kalshi ({data.connectors.kalshi.count})</option>
            <option value="polymarket">Polymarket ({data.connectors.polymarket.count})</option>
            <option value="metaculus">Metaculus ({data.connectors.metaculus.count})</option>
          </select>

          <select
            aria-label="Sort markets"
            className="btn"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="activity">Sort: Highest Activity</option>
            <option value="roc7">Sort: Biggest 7D RoC</option>
            <option value="roc30">Sort: Biggest 30D RoC</option>
            <option value="prob_desc">Sort: Highest Odds</option>
            <option value="prob_asc">Sort: Lowest Odds</option>
          </select>

          <input
            id="odds-search"
            className="ask-input"
            style={{ width: 220, padding: '6px 11px', fontSize: 12.5 }}
            placeholder="Search Hormuz, Fed, AGI, BTC…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          No strategic markets match that filter. Try clearing your search query or switching domains.
        </div>
      ) : (
        <div className="odds-list">
          {filtered.map((m) => {
            const d7 = m.quant?.delta7dPp ?? m.changePct;
            const d30 = m.quant?.delta30dPp ?? null;
            return (
              <a
                key={m.id}
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="odds-card"
              >
                <div className="odds-top">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                      <span className={`tag tag-${m.domain}`}>{m.domain}</span>
                      <span className="tag tag-neutral">{m.sourceLabel}</span>
                      {m.quant?.momentumRegime && m.quant.momentumRegime !== 'Stable' && m.quant.momentumRegime !== 'Unpriced' && (
                        <span className="tag tag-neutral">{m.quant.momentumRegime}</span>
                      )}
                    </div>
                    <h3 className="odds-title">{m.title}</h3>
                    {m.subtitle && (
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>{m.subtitle}</div>
                    )}
                  </div>

                  <div className="odds-prob-box">
                    <div className="odds-prob" style={{ color: domainColor(m.domain) }}>
                      {m.probability !== null ? `${m.probability}%` : '—'}
                    </div>
                    {m.medianLabel && (
                      <div className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {m.medianLabel}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                      {d7 !== null && (
                        <span className={`mono ${d7 >= 0 ? 'delta-up' : 'delta-down'}`} style={{ fontSize: 11 }}>
                          7D: {d7 >= 0 ? '+' : ''}
                          {d7}pp
                        </span>
                      )}
                      {d30 !== null && (
                        <span className={`mono ${d30 >= 0 ? 'delta-up' : 'delta-down'}`} style={{ fontSize: 11 }}>
                          30D: {d30 >= 0 ? '+' : ''}
                          {d30}pp
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {m.probability !== null && (
                  <div className="prob-bar-track">
                    <div
                      className="prob-bar-fill"
                      style={{
                        width: `${Math.min(100, Math.max(2, m.probability))}%`,
                        background: domainColor(m.domain),
                      }}
                    />
                  </div>
                )}

                <div className="odds-meta">
                  <span className="mono">{formatVolume(m)}</span>
                  <span>
                    {m.closeDate ? `Closes ${m.closeDate.slice(0, 10)}` : 'Open Horizon'} · View on {m.sourceLabel} ↗
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
