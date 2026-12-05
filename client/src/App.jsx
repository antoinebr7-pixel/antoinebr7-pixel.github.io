import React, { useCallback, useEffect, useState } from 'react';
import BigPictureView from './components/BigPictureView.jsx';
import TheoryRefereeView from './components/TheoryRefereeView.jsx';
import CausalMapView from './components/CausalMapView.jsx';
import MacroForecastView from './components/MacroForecastView.jsx';
import OddsFeedView from './components/OddsFeedView.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const TABS = [
  { id: 'referee', label: 'Core Council (20 Books)' },
  { id: 'briefing', label: 'Big Picture' },
  { id: 'causal', label: 'Connect the Dots' },
  { id: 'macro', label: '6M Macro & Forecasts' },
  { id: 'odds', label: 'Live Odds Feed' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('referee');
  const [theme, setTheme] = useState(() => localStorage.getItem('meridian-theme') || 'light');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeys, setApiKeys] = useState({});

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('meridian-theme', theme);
  }, [theme]);

  const fetchOverview = useCallback(async (force = false, keys = apiKeys) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const headers = {};
      if (keys?.metaculusToken) headers['x-metaculus-token'] = keys.metaculusToken;
      const res = await fetch(`/api/overview${force ? '?refresh=1' : ''}`, { headers });
      if (!res.ok) throw new Error(`API HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiKeys]);

  useEffect(() => {
    fetchOverview(false, apiKeys);
  }, []); // initial fetch

  const assets = data ? Object.fromEntries(data.macro.assets.map((a) => [a.id, a])) : null;
  const anchors = data?.bigPicture?.anchorOdds;

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand">
            <span className="brand-title">Meridian</span>
            <span className="brand-sub">Geopolitics · Macro · AI Signal Atlas</span>
          </div>

          <nav className="nav-tabs" aria-label="Primary views">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                className={`nav-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="masthead-actions">
            <button
              id="btn-refresh"
              className="btn"
              onClick={() => fetchOverview(true, apiKeys)}
              disabled={refreshing || loading}
            >
              {refreshing ? 'Syncing…' : '↻ Refresh'}
            </button>
            <button
              id="btn-theme"
              className="btn"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button id="btn-settings" className="btn" onClick={() => setSettingsOpen(true)}>
              Keys &amp; Feeds
            </button>
          </div>
        </div>
      </header>

      {/* Live Pulse Ribbon */}
      {data && assets && anchors && (
        <div className="signal-ribbon">
          <div className="signal-ribbon-inner">
            <div className="ribbon-metrics">
              <span className="ribbon-item">
                <span className="ribbon-label">BTC</span>
                <span className="ribbon-val">${Math.round(assets.btc.current).toLocaleString()}</span>
                <span className={`mono ${assets.btc.change6mPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {assets.btc.change6mPct}% 6M
                </span>
              </span>
              <span className="ribbon-item">
                <span className="ribbon-label">GOLD</span>
                <span className="ribbon-val">${Math.round(assets.gold.current).toLocaleString()}</span>
                <span className={`mono ${assets.gold.change6mPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {assets.gold.change6mPct}% 6M
                </span>
              </span>
              <span className="ribbon-item">
                <span className="ribbon-label">BRENT</span>
                <span className="ribbon-val">${assets.brent.current}</span>
                <span className="mono delta-up">+{assets.brent.change6mPct}% 6M</span>
              </span>
              <span className="ribbon-item">
                <span className="ribbon-label">HORMUZ NORM</span>
                <span className="ribbon-val" style={{ color: 'var(--geo)' }}>
                  {anchors.hormuzJan}% (Near) · {anchors.hormuzApr}% (Apr)
                </span>
              </span>
              <span className="ribbon-item">
                <span className="ribbon-label">AI CODER &apos;27</span>
                <span className="ribbon-val" style={{ color: 'var(--ai)' }}>{anchors.superCoder2027}%</span>
              </span>
            </div>

            <span className="sports-audit-badge">
              No Sports · {data.filterAudit.excludedCount.toLocaleString()} Filtered
            </span>
          </div>
        </div>
      )}

      <main className="main-wrap">
        {loading && !data && (
          <div className="panel" style={{ textAlign: 'center', padding: '56px 24px' }}>
            <div className="serif" style={{ fontSize: 22, marginBottom: 8 }}>
              Connecting Kalshi, Polymarket, Metaculus &amp; 6-Month Macro Feeds…
            </div>
            <div style={{ color: 'var(--ink-muted)', fontSize: 13 }}>
              Filtering out sports &amp; entertainment noise and mapping cross-market signals.
            </div>
          </div>
        )}

        {error && !data && (
          <div className="panel" style={{ borderColor: 'var(--down)' }}>
            <strong style={{ color: 'var(--down)' }}>Unable to reach Meridian API:</strong> {error}
          </div>
        )}

        {data && activeTab === 'briefing' && (
          <BigPictureView data={data} apiKeys={apiKeys} onNavigate={setActiveTab} />
        )}
        {data && activeTab === 'referee' && <TheoryRefereeView data={data} apiKeys={apiKeys} />}
        {data && activeTab === 'causal' && <CausalMapView data={data} />}
        {data && activeTab === 'macro' && <MacroForecastView data={data} />}
        {data && activeTab === 'odds' && <OddsFeedView data={data} />}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>
            Meridian Signal Atlas · Strictly Geopolitics, Macro &amp; AI (Zero Sports) · Not financial advice.
          </span>
          {data && (
            <span className="mono">
              Synced {new Date(data.updatedAt).toLocaleTimeString()} · Kalshi ({data.connectors.kalshi.count}) · Polymarket (
              {data.connectors.polymarket.count}) · Metaculus ({data.connectors.metaculus.count})
            </span>
          )}
        </div>
      </footer>

      {settingsOpen && data && (
        <SettingsModal
          data={data}
          apiKeys={apiKeys}
          onSave={(nextKeys) => {
            setApiKeys(nextKeys);
            fetchOverview(true, nextKeys);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
