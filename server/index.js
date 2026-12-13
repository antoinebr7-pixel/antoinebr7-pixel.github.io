import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DISCIPLINES,
  SCHOOLS,
  THINKERS,
  getCountryList,
  getPublicThinkerRoster,
} from './config/thinkers.js';
import {
  getLiveNews,
  buildCustomNewsItem,
  startNewsRefreshScheduler,
} from './services/news_service.js';
import { hasLlmConfigured } from './services/llm_client.js';
import {
  selectThinkersForNews,
  generateThinkerReading,
  askThinkerFollowUp,
} from './services/agent_service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3001);

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function initSse(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 10000);

  let closed = false;
  res.on('close', () => {
    closed = true;
    clearInterval(heartbeat);
  });

  const sendEvent = (eventName, payload) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const close = () => {
    clearInterval(heartbeat);
    if (!res.writableEnded) res.end();
  };

  return { sendEvent, close, isClosed: () => closed };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    thinkers: THINKERS.length,
    llmConfigured: hasLlmConfigured(),
  });
});

app.get('/api/thinkers', (_req, res) => {
  res.json({
    disciplines: DISCIPLINES,
    schools: SCHOOLS,
    countries: getCountryList(),
    thinkers: getPublicThinkerRoster(),
  });
});

app.get('/api/news', async (req, res) => {
  try {
    const category = String(req.query.category || 'All');
    const forceRefresh = req.query.refresh === '1';
    const data = await getLiveNews({ category, forceRefresh });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load live news.' });
  }
});

app.post('/api/news/custom', async (req, res) => {
  try {
    const input = req.body?.input;
    const story = await buildCustomNewsItem(input);
    res.json({ story });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid custom news input.' });
  }
});

app.post('/api/agent/select', async (req, res) => {
  try {
    const { news, forceRefresh } = req.body || {};
    const result = await selectThinkersForNews({
      news,
      forceRefresh: Boolean(forceRefresh),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to select thinkers.' });
  }
});

app.post('/api/agent/read', async (req, res) => {
  try {
    const { news, thinkerId, role, selectionReason, forceRefresh } = req.body || {};
    const result = await generateThinkerReading({
      news,
      thinkerId,
      role,
      selectionReason,
      forceRefresh: Boolean(forceRefresh),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to generate thinker reading.' });
  }
});

app.post('/api/agent/read/stream', async (req, res) => {
  const sse = initSse(res);
  try {
    const { news, thinkerId, role, selectionReason, forceRefresh } = req.body || {};
    const result = await generateThinkerReading({
      news,
      thinkerId,
      role,
      selectionReason,
      forceRefresh: Boolean(forceRefresh),
      onStep: (stepInfo) => {
        if (!sse.isClosed()) {
          sse.sendEvent('step', stepInfo);
        }
      },
    });
    if (!sse.isClosed()) {
      sse.sendEvent('done', result);
    }
  } catch (err) {
    if (!sse.isClosed()) {
      sse.sendEvent('error', { error: err.message || 'Failed to generate reading.' });
    }
  } finally {
    sse.close();
  }
});

app.post('/api/agent/ask', async (req, res) => {
  try {
    const { news, thinkerId, question, priorReading } = req.body || {};
    const result = await askThinkerFollowUp({
      news,
      thinkerId,
      question,
      priorReading,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to answer follow-up question.' });
  }
});

const distDir = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.use('/portraits', express.static(path.join(distDir, 'portraits'), { maxAge: '7d' }));
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  startNewsRefreshScheduler();
  console.log(`Atlas Thinkers server running on http://localhost:${PORT} (${THINKERS.length} thinkers)`);
});
