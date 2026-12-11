import React, { useState } from 'react';

export default function SettingsModal({ data, apiKeys, onSave, onClose }) {
  const [draft, setDraft] = useState({
    geminiApiKey: apiKeys.geminiApiKey || '',
    openaiApiKey: apiKeys.openaiApiKey || '',
    anthropicApiKey: apiKeys.anthropicApiKey || '',
    metaculusToken: apiKeys.metaculusToken || '',
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="panel-title" style={{ fontSize: 20 }}>Connectors &amp; Synthesis Keys</h2>
            <div className="panel-sub">
              Keys stay in your browser session (or set them in <code>.env</code> on the server). All optional.
            </div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </div>

        {/* Live Connector Status */}
        <div
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '10px 14px',
            marginBottom: 16,
          }}
        >
          <div className="status-row">
            <strong>Kalshi Trade API v2</strong>
            <span className="mono" style={{ color: data.connectors.kalshi.status === 'live' ? 'var(--up)' : 'var(--amber)' }}>
              {data.connectors.kalshi.status.toUpperCase()} ({data.connectors.kalshi.count} kept · {data.connectors.kalshi.excludedSports} sports cut)
            </span>
          </div>
          <div className="status-row">
            <strong>Polymarket Gamma API</strong>
            <span className="mono" style={{ color: data.connectors.polymarket.status === 'live' ? 'var(--up)' : 'var(--amber)' }}>
              {data.connectors.polymarket.status.toUpperCase()} ({data.connectors.polymarket.count} kept · {data.connectors.polymarket.excludedSports} sports cut)
            </span>
          </div>
          <div className="status-row">
            <strong>Metaculus Posts API</strong>
            <span className="mono" style={{ color: data.connectors.metaculus.hasLiveCp ? 'var(--up)' : 'var(--ai)' }}>
              {data.connectors.metaculus.hasLiveCp ? 'LIVE CP' : 'PUBLIC + BENCHMARKS'} ({data.connectors.metaculus.count})
            </span>
          </div>
          <div className="status-row">
            <strong>6M Macro Feeds (CoinGecko)</strong>
            <span className="mono" style={{ color: 'var(--up)' }}>
              {data.connectors.macro.liveFeeds.join(', ') || 'Baseline'}
            </span>
          </div>
          <div className="status-row">
            <strong>Live News Lens Web Agent</strong>
            <span
              className="mono"
              style={{
                color:
                  data.newsLensEdition?.publicReadOnly !== false
                    ? 'var(--up)'
                    : data.llmConfigured || draft.geminiApiKey || draft.openaiApiKey || draft.anthropicApiKey
                    ? 'var(--up)'
                    : 'var(--ai)',
              }}
            >
              {data.newsLensEdition?.publicReadOnly !== false
                ? 'SCHEDULED 2x/DAY EDITION (READ-ONLY)'
                : data.llmConfigured || draft.geminiApiKey || draft.openaiApiKey || draft.anthropicApiKey
                ? 'NATIVE LLM WEB SEARCH + RSS'
                : 'FREE GOOGLE NEWS RSS'}
            </span>
          </div>
        </div>

        <div className="field">
          <label htmlFor="key-metaculus">Metaculus API Token (Optional — unlocks live community medians)</label>
          <input
            id="key-metaculus"
            type="password"
            placeholder="Token from metaculus.com -> Settings -> API"
            value={draft.metaculusToken}
            onChange={(e) => setDraft({ ...draft, metaculusToken: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor="key-gemini">Gemini API Key (Optional — Native Google Search Grounding + Gemini 2.5 Flash)</label>
          <input
            id="key-gemini"
            type="password"
            placeholder="AIza..."
            value={draft.geminiApiKey}
            onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor="key-openai">OpenAI API Key (Optional — Responses API Native Web Search + GPT-4.1/4o-mini)</label>
          <input
            id="key-openai"
            type="password"
            placeholder="sk-..."
            value={draft.openaiApiKey}
            onChange={(e) => setDraft({ ...draft, openaiApiKey: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor="key-anthropic">Anthropic API Key (Optional — Claude Native Web Search + Sonnet)</label>
          <input
            id="key-anthropic"
            type="password"
            placeholder="sk-ant-..."
            value={draft.anthropicApiKey}
            onChange={(e) => setDraft({ ...draft, anthropicApiKey: e.target.value })}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Save &amp; Refresh
          </button>
        </div>
      </div>
    </div>
  );
}
