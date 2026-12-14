# Atlas — Reading the World Through 35 Thinkers

A minimalist web application that pairs **live, auto-refreshing world news** on the left with an **AI philosophical routing and essay agent** on the right—selecting which thinkers from philosophy, epistemology, political theory, and anthropology best illuminate each story, plus who would be **blindsided** by it, paired with authentic quotes on every article and reading.

No scores, no confidence percentages, no market odds, and no metrics.

## The 35 Thinkers

Each thinker sits cleanly in one primary discipline, with **The Giants (10)** serving as a curated starting canon in the explorer and **Polymath** applied as a cross-category tag, plus filtering by **Philosophical Tradition (8 schools)** and **Country (13 countries/regions)**:

- **Philosophy (12)**: Aristotle *(Giant · Polymath)*, Plato *(Giant)*, Confucius *(Giant)*, Immanuel Kant *(Giant)*, Friedrich Nietzsche *(Giant)*, John Stuart Mill, Simone de Beauvoir, Simone Weil, Marcus Aurelius, Laozi, Gilles Deleuze, Peter Sloterdijk
- **Epistemology (8)**: René Descartes, Baruch Spinoza, David Hume *(Giant)*, John Locke, Karl Popper, Ludwig Wittgenstein, Michel Foucault *(Giant · Polymath)*, Edgar Morin
- **Political Theory (9)**: Niccolò Machiavelli *(Giant)*, Thomas Hobbes, Karl Marx *(Giant)*, Jean-Jacques Rousseau, Hannah Arendt, Ibn Khaldun *(Giant · Polymath)*, John Rawls, Frantz Fanon, Max Weber
- **Anthropology (6)**: Franz Boas, Bronisław Malinowski, Claude Lévi-Strauss, Clifford Geertz, Margaret Mead, René Girard

## Features

1. **Curated Global News Sidebar**: Pulls live stories across *World*, *Economy*, *Society*, and *Tech* from 8 high-signal feeds (`BBC News`, `New York Times`, `Quanta Magazine`, and domain-scoped `WSJ`, `Financial Times`, `The Economist`, `Reuters`, `Bloomberg`, `The New Yorker`, `The Atlantic`, `NPR`, and `Nature`) on a quiet background schedule with a calm `Edition` header, plus custom headlines or URLs.
2. **Agent Selection & Article Quote**: For any headline, the agent picks **the 2 sharpest thinkers** whose textual mechanisms illuminate the event, **1 blindsided thinker**, and a resonant verified quote.
3. **Analytical Essays & Essay Quotes**: Clicking any thinker opens a third-person essay grounded in real textual mechanisms, an honest blind-spot critique, **practical advice only when genuinely probant**, a contextual blockquote, and follow-up Q&A.
4. **Top-Level Thinkers Explorer**: Click **Thinkers (35)** at the top to browse **All (35)**, **The Giants (10)**, **By Tradition**, **By Country**, or **Polymaths (3)**, each card featuring its portrait and signature quote.

## Quick Start

```bash
npm install
cp .env.example .env   # Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY
npm run dev            # Express API on :3001 + Vite frontend on :5173
```

## Build & Verify

```bash
npm run fetch:portraits # Downloads all 35 portraits into client/public/portraits/
npm test                # Verifies 35 thinkers, schools, countries, quotes, portraits, auto-refresh & agents
npm run build           # Builds client/dist
npm start               # Serves built frontend & API on :3001
```

Spinoza portrait from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:B._Spinoza.JPG), public domain.
