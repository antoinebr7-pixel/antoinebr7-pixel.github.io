# Atlas — Reading the World Through 52 Thinkers

A minimalist web application that pairs **live, auto-refreshing world news** on the left with an **AI philosophical routing and essay agent** on the right—selecting which thinkers from philosophy, epistemology, political theory, and anthropology best illuminate each story, plus who would be **blindsided** by it, with optional work-matched passages on essays.

No scores, no confidence percentages, no market odds, and no metrics.

## The 52 Thinkers

The directory groups 52 thinkers across seven disciplines and eleven traditions. See server/config/thinkers.js and server/config/additions.js for the roster.

## Features

1. **Curated Global News Sidebar**: Pulls live stories across *World*, *Economy*, *Society*, and *Tech* from 8 high-signal feeds (`BBC News`, `New York Times`, `Quanta Magazine`, and domain-scoped `WSJ`, `Financial Times`, `The Economist`, `Reuters`, `Bloomberg`, `The New Yorker`, `The Atlantic`, `NPR`, and `Nature`) on a quiet background schedule with a calm `Edition` header, plus custom headlines or URLs.
2. **Selection** pairs two perspectives with one thinker whose assumptions the story challenges.
3. **Essays** show a linked passage only when explicitly selected for a cited work.
4. **Thinkers** lists each contributor’s articles newest first. Select a headline to open the corresponding reading.

## Quick Start

```bash
npm install
cp .env.example .env   # Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY
npm run dev            # Express API on :3001 + Vite frontend on :5173
```

## Build & Verify

```bash
npm run fetch:portraits # Downloads all 52 portraits into client/public/portraits/
npm test                # Verifies 52 thinkers, schools, countries, quotes, portraits, auto-refresh & agents
npm run build           # Builds client/dist
npm start               # Serves built frontend & API on :3001
```

Spinoza portrait from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:B._Spinoza.JPG), public domain.
