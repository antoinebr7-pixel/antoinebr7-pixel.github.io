import React, { useCallback, useEffect, useState } from 'react';
import BookScoreboardView from './components/BookScoreboardView.jsx';
import TimelineCiaAuditView from './components/TimelineCiaAuditView.jsx';
import LiveDivergenceView from './components/LiveDivergenceView.jsx';
import AccountabilityLabView from './components/AccountabilityLabView.jsx';
import GoodhartFeedsView from './components/GoodhartFeedsView.jsx';
import NewsLensView from './components/NewsLensView.jsx';
import BookDossierDrawer from './components/BookDossierDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const TABS = [
  { id: 'scoreboard', label: 'Book Scoreboard' },
  { id: 'newslens', label: 'News Lens' },
  { id: 'timeline', label: 'Years, Decay & CIA/NIC' },
  { id: 'accountability', label: 'Falsifiability vs. Accuracy' },
  { id: 'divergences', label: 'Live Divergences' },
  { id: 'goodhart', label: 'Goodhart & Feeds' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('scoreboard');
  const [theme, setTheme] = useState(() => localStorage.getItem('meridian-theme') || 'light');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [apiKeys, setApiKeys] = useState({});
  const [newsLensSeed, setNewsLensSeed] = useState({
    mode: 'compare',
    bookAId: 'book_end_of_world_beginning',
    bookBId: 'book_changing_world_order',
    topic: "Today's Top News",
    key: 0,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('meridian-theme', theme);
  }, [theme]);

  const fetchOverview = useCallback(
    async (force = false, keys = apiKeys) => {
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
    },
    [apiKeys]
  );

  useEffect(() => {
    fetchOverview(false, apiKeys);
  }, []);

  const assets = data ? Object.fromEntries(data.macro.assets.map((a) => [a.id, a])) : null;

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand">
            <span className="brand-mark">
              <span className="brand-rule" aria-hidden="true" />
              <span className="brand-title">Meridian</span>
            </span>
            <span className="brand-sub">Live Book Scoreboard</span>
          </div>

          <nav className="nav-tabs" aria-label="Primary sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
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
              type="button"
              className="btn"
              onClick={() => fetchOverview(true, apiKeys)}
              disabled={refreshing || loading}
            >
              {refreshing ? 'Syncing…' : '↻ Sync'}
            </button>
            <button
              id="btn-theme"
              type="button"
              className="btn"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button
              id="btn-settings"
              type="button"
              className="btn"
              onClick={() => setSettingsOpen(true)}
            >
              Feeds
            </button>
          </div>
        </div>
      </header>

      {/* Restrained Live Ground-Truth Pulse Strip */}
      {data && assets && (
        <div className="pulse-strip">
          <div className="pulse-strip-inner">
            <div className="pulse-items">
              <span className="pulse-item">
                <span className="pulse-label">BTC</span>
                <span className="pulse-val">${Math.round(assets.btc.current).toLocaleString()}</span>
                <span className={`mono ${assets.btc.change6mPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {assets.btc.change6mPct}% 6M
                </span>
              </span>
              <span className="pulse-item">
                <span className="pulse-label">GOLD</span>
                <span className="pulse-val">${Math.round(assets.gold.current).toLocaleString()}</span>
                <span className={`mono ${assets.gold.change6mPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                  {assets.gold.change6mPct}% 6M
                </span>
              </span>
              <span className="pulse-item">
                <span className="pulse-label">BRENT</span>
                <span className="pulse-val">${assets.brent.current}</span>
                <span className="mono delta-up">+{assets.brent.change6mPct}% 6M</span>
              </span>
              <span className="pulse-item">
                <span className="pulse-label">US 10Y</span>
                <span className="pulse-val">{assets.us10y.current}%</span>
              </span>
            </div>

            <span className="pulse-audit">
              Zero Sports · {data.filterAudit.excludedCount.toLocaleString()} filtered ·{' '}
              {data.pipeline?.theoryReferee?.frameworks?.length || 105} Audited Works (incl. 6 CIA/NIC)
            </span>
          </div>
        </div>
      )}

      <main className="main-wrap">
        {loading && !data && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="panel" style={{ padding: '32px 24px' }}>
              <div className="skeleton" style={{ height: 14, width: 220, marginBottom: 14 }} />
              <div className="skeleton" style={{ height: 34, width: '62%', marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 16, width: '80%' }} />
            </div>
            <div className="book-grid">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="panel" style={{ height: 190 }}>
                  <div className="skeleton" style={{ height: 22, width: '70%', marginBottom: 12 }} />
                  <div className="skeleton" style={{ height: 14, width: '45%', marginBottom: 18 }} />
                  <div className="skeleton" style={{ height: 48, width: '100%' }} />
                </div>
              ))}
            </div>
          </div>
        )}

        {error && !data && (
          <div className="panel" style={{ borderColor: 'var(--challenged)' }}>
            <strong style={{ color: 'var(--challenged)' }}>Unable to reach Meridian API:</strong> {error}
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-primary" onClick={() => fetchOverview(false, apiKeys)}>
                Retry Connection
              </button>
            </div>
          </div>
        )}

        {data && activeTab === 'scoreboard' && (
          <BookScoreboardView
            data={data}
            apiKeys={apiKeys}
            onSelectBook={setSelectedBook}
            onNavigate={setActiveTab}
          />
        )}
        {data && activeTab === 'newslens' && (
          <NewsLensView
            data={data}
            apiKeys={apiKeys}
            seed={newsLensSeed}
            onSelectBook={setSelectedBook}
          />
        )}
        {data && activeTab === 'timeline' && (
          <TimelineCiaAuditView data={data} onSelectBook={setSelectedBook} />
        )}
        {data && activeTab === 'divergences' && (
          <LiveDivergenceView data={data} onSelectBook={setSelectedBook} />
        )}
        {data && activeTab === 'accountability' && (
          <AccountabilityLabView data={data} onSelectBook={setSelectedBook} />
        )}
        {data && activeTab === 'goodhart' && <GoodhartFeedsView data={data} />}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>
            Meridian · Free Per-Book &amp; CIA/NIC Accountability Scoreboard · Horizon-Adjusted · Not financial advice.
          </span>
          {data && (
            <span className="mono">
              Synced {new Date(data.updatedAt).toLocaleTimeString()} · Kalshi ({data.connectors.kalshi.count}) · Polymarket (
              {data.connectors.polymarket.count}) · Metaculus ({data.connectors.metaculus.count})
            </span>
          )}
        </div>
      </footer>

      {selectedBook && (
        <BookDossierDrawer
          book={selectedBook}
          apiKeys={apiKeys}
          onCompareBook={(book) => {
            const list = data?.pipeline?.theoryReferee?.frameworks || [];
            const opponent =
              list.find((f) => f.id !== book.id && f.pillar === book.pillar && f.verdict !== book.verdict) ||
              list.find((f) => f.id !== book.id && f.pillar === book.pillar) ||
              list.find((f) => f.id !== book.id);
            setNewsLensSeed({
              mode: 'compare',
              bookAId: book.id,
              bookBId: opponent?.id || 'book_changing_world_order',
              topic: "Today's Top News",
              key: Date.now(),
            });
            setSelectedBook(null);
            setActiveTab('newslens');
          }}
          onClose={() => setSelectedBook(null)}
        />
      )}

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
