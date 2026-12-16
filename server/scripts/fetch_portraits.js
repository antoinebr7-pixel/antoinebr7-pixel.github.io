/**
 * Downloads portrait thumbnails from Wikipedia's REST summary API (or explicit
 * portraitSourceUrl override) into client/public/portraits/ for all thinkers.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THINKERS } from '../config/thinkers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTRAITS_DIR = path.resolve(__dirname, '..', '..', 'client', 'public', 'portraits');
const USER_AGENT =
  'AtlasPhilosophyApp/1.0 (https://github.com/antoinebr7-pixel/Atlas; contact@atlas.local)';

async function fetchWithRetry(url, options = {}, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status} for ${url}`);
      if (res.status === 429 && i + 1 < attempts) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
    } catch (err) {
      lastErr = err;
    }
    if (i + 1 < attempts) {
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  throw lastErr;
}

async function downloadPortrait(thinker) {
  const fileName = path.basename(thinker.portrait);
  const destPath = path.join(PORTRAITS_DIR, fileName);

  let imgUrl = thinker.portraitSourceUrl || '';
  if (!imgUrl) {
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      thinker.wikiSlug
    )}`;

    const summaryRes = await fetchWithRetry(summaryUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    const summary = await summaryRes.json();
    imgUrl = summary?.thumbnail?.source || summary?.originalimage?.source;
    if (!imgUrl) {
      throw new Error(`No portrait thumbnail found on Wikipedia for ${thinker.name}`);
    }
  }

  const imgRes = await fetchWithRetry(imgUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'image/*',
    },
  });

  const contentType = String(imgRes.headers.get('content-type') || '').toLowerCase();
  if (!contentType.startsWith('image/')) {
    throw new Error(`Invalid content-type "${contentType}" for ${thinker.name}`);
  }

  const buf = Buffer.from(await imgRes.arrayBuffer());
  if (buf.byteLength < 2000) {
    throw new Error(`Downloaded image too small (${buf.byteLength} bytes) for ${thinker.name}`);
  }

  await fs.writeFile(destPath, buf);
  return { id: thinker.id, fileName, bytes: buf.byteLength, contentType };
}

async function main() {
  await fs.mkdir(PORTRAITS_DIR, { recursive: true });
  const missingOnly = process.argv.includes('--missing');
  const targets = [];
  for (const t of THINKERS) {
    const file = path.join(PORTRAITS_DIR, path.basename(t.portrait));
    if (!missingOnly || !(await fs.stat(file).catch(() => null))) targets.push(t);
  }
  const results = [];
  const batchSize = 4;

  for (let i = 0; i < targets.length; i += batchSize) {
    const batch = targets.slice(i, i + batchSize);
    const settled = await Promise.all(batch.map((t) => downloadPortrait(t).catch(error => {
      if (!missingOnly) throw error;
      console.warn(t.id, error.message);
      return null;
    })));
    results.push(...settled.filter(Boolean));
    if (i + batchSize < targets.length) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  for (const r of results) {
    console.log(`OK  ${r.fileName.padEnd(26)} ${String(r.bytes).padStart(7)} bytes  (${r.contentType})`);
  }
  console.log(`\nFetched ${results.length}/${targets.length} portraits into ${PORTRAITS_DIR}`);
}

main().catch((err) => {
  console.error('Portrait download failed:', err);
  process.exit(1);
});
