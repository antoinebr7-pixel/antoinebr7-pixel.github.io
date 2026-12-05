# Meridian — 20-Framework Canon Referee & Signal Atlas

A full-stack cross-market intelligence web app that puts **20 major books, essays, and worldviews across 6 pillars** on live empirical trial against real-time prediction-market odds (**Kalshi**, **Polymarket**, **Metaculus** — strictly **zero sports / zero entertainment**) and **6-month / 1-year macro trajectories** (**Bitcoin**, **Gold**, **Brent Crude**, **US 10Y Yields**).

## What’s Inside

### 1. 20-Framework Strict Anti-Sycophancy Council (`server/config/canon_config.json`)
- **Pillar 1 — Intelligence Baseline (2)**: NIC/CIA Global Trends (2040/2045), RAND/CSIS Wargames
- **Pillar 2 — Geopolitics (3)**: Peter Zeihan (*The End of the World Is Just the Beginning*), John Mearsheimer (*Tragedy of Great Power Politics*), Graham Allison (*Destined for War*)
- **Pillar 3 — Macro & Energy (3)**: Vaclav Smil (*How the World Really Works*), Ray Dalio (*Changing World Order*), Lyn Alden (*Broken Money*)
- **Pillar 4 — AI & Tech Power (3)**: Mustafa Suleyman (*The Coming Wave*), Leopold Aschenbrenner (*Situational Awareness*), Chris Miller (*Chip War*)
- **Pillar 5 — Cycles & Classics (4)**: Philip Tetlock (*Superforecasting*), Strauss & Howe (*The Fourth Turning*), George Orwell (*1984*), Aldous Huxley (*Brave New World*)
- **Pillar 6 — Doomers vs. Optimists / Falsified Extremes (5)**: Collapse / \$200 Oil Doomers (*Limits to Growth*), Eliezer Yudkowsky (AI FOOM Hard Takeoff), Balaji Srinivasan / Saifedean Ammous (*Network State / Bitcoin Standard*), Gary Marcus (AI Scaling Wall), Francis Fukuyama (*The End of History*)

**Strict Anti-Sycophancy Grading Policy (`server/pipeline/step3_theory_referee.js`)**:
- `VALIDATED` requires score `>= 85` **AND** `0` refuted flagship claims.
- Any single refuted flagship claim strictly caps a framework at `MIXED <= 82`.
- Score `< 55` or `>= 2` refuted flagship claims results in `CHALLENGED`.

### 2. On-Demand 5-Step Deep Trial Dossier (`server/services/deep_trial_service.js`)
- Endpoint: `POST /api/canon/:framework_id/deep-trial`
- Click any book card to open the slide-over **Deep Trial Dossier** (`client/src/components/DeepTrialDrawer.jsx`):
  1. **3 Falsifiable Claims** (`CONFIRMED` / `REFUTED` / `PENDING`)
  2. **Defense Brief** (proving market evidence)
  3. **Prosecution Brief** (counter-evidence & falsifiers)
  4. **Tetlock Crux Contract** (single market threshold that flips the verdict)
  5. **2030 World Projection** (Geopolitics, Money, AI if this framework wins)
- **24-Hour SQLite Cache** (`node:sqlite` `DatabaseSync` at `server/data/deep-trials.sqlite`) keeps repeat clicks instant and LLM API costs near zero. Works out of the box with bespoke empirical dossiers even without an LLM API key, and upgrades automatically when `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY` is provided.

### 3. Keyless 52-Week Backtest & 4-Month Market Accuracy Audit (`server/pipeline/backtest_engine.js`)
- Pulls live keyless daily histories from **CoinGecko 365D** (BTC & Gold/PAXG), **Kalshi Trade API v2 candlesticks**, and **Polymarket CLOB `prices-history`**.
- Scores all 20 frameworks across 13 monthly snapshots, audits 4 rolling 4-month windows (*"Was the market right or wrong 4 months later?"*), and scores which worldview is priced for **+4 months ahead**.

### 4. Frontend Views (`client/src/`)
- **Core Council (20 Books)** *(Default landing view)*: 6-pillar & verdict filters, 20 scored book cards with affiliate-ready Source Book links, 52-week calibration chart, 4-month forecast & accuracy audit, and slide-over 5-Step Deep Trial Drawer.
- **Big Picture**: Regime indices, Geopolitics × Macro & AI × Compute executive synthesis, cross-market divergences, and "Ask the Signal Desk".
- **Connect the Dots**: Interactive SVG causal transmission map + What-If stress-test sliders.
- **6M Macro & Forecasts**: 6-month actuals, forecast cones, annualized realized volatility, and max drawdown.
- **Live Odds Feed**: Non-sports prediction-market browser with 7D & 30D RoC badges and zero-sports filter audit.

## Quick Start

```bash
npm install
cp .env.example .env   # Optional: GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY / METACULUS_API_TOKEN
npm run dev            # Express API on :3001 + Vite frontend on :5173
```

## Production Build & Smoke Test

```bash
npm test               # Verifies zero-sports filter, 20 frameworks, strict grading, & SQLite 24h cache
npm run build          # Builds client/dist
npm start              # Serves API + built frontend on :3001
```

## Private Code / Public Website Deployment

Push this folder to a **private GitHub repository**, then deploy publicly on **Render** (using `render.yaml`), **Railway**, **Fly.io**, or **Google Cloud Run** (using `Dockerfile`). Source code remains private on GitHub while the compiled web app runs publicly over HTTPS.
