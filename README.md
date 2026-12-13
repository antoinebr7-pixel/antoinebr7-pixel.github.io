# Atlas — Reading the World Through 23 Thinkers

A minimalist web application that pairs **live world news** on the left with an **AI philosophical routing and essay agent** on the right—selecting which thinkers from philosophy, epistemology, political theory, anthropology, and cross-disciplinary polymaths best illuminate each story, plus who would be **blindsided** by it.

No scores, no confidence percentages, no market odds, and no metrics.

## The 23 Thinkers

- **Philosophy**: Aristotle *(Polymath)*, Plato, Confucius, Immanuel Kant, Friedrich Nietzsche
- **Epistemology**: René Descartes, David Hume, John Locke, Karl Popper, Ludwig Wittgenstein
- **Political Theory**: Niccolò Machiavelli, Thomas Hobbes, Karl Marx, Jean-Jacques Rousseau, Hannah Arendt
- **Anthropology**: Franz Boas, Bronisław Malinowski, Claude Lévi-Strauss, Clifford Geertz, Margaret Mead, René Girard
- **Cross-Disciplinary Polymaths**: Aristotle, Ibn Khaldun, Michel Foucault

## How It Works

1. **Live News Sidebar (Left)**: Pulls current stories across *World*, *Economy*, *Society*, and *Tech* via Google News RSS, or accepts any custom headline, topic, or public article URL.
2. **Agent Selection (Right — Step 1)**: For the selected story, the agent chooses **3–4 thinkers** whose concepts sharpen what is actually happening, plus **1 thinker who would be blindsided** or challenged by the event.
3. **Agent Essay & Probant Advice (Right — Step 2)**: Clicking any thinker (or choosing from all 23) opens an agent-written reading grounded in their actual concepts, an honest note on their blind spot or why they are blindsided, **practical advice only when genuinely probant**, and a follow-up question prompt.

## Quick Start

```bash
npm install
cp .env.example .env   # Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY
npm run dev            # Express API on :3001 + Vite frontend on :5173
```

## Build & Verify

```bash
npm run fetch:portraits # Downloads all 23 portraits into client/public/portraits/
npm test                # Verifies 23 thinkers, portrait files, live news & Gemini agents
npm run build           # Builds client/dist
npm start               # Serves built frontend & API on :3001
```
