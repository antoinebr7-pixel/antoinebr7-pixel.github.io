/**
 * Streams Server-Sent Events (SSE) using the Fetch ReadableStream API.
 * Supports both GET (standard keyless queries) and POST (BYOK session keys in body).
 */

export function hasSessionApiKeys(apiKeys = {}) {
  return Boolean(
    apiKeys?.geminiApiKey?.trim() ||
      apiKeys?.openaiApiKey?.trim() ||
      apiKeys?.anthropicApiKey?.trim() ||
      apiKeys?.metaculusToken?.trim()
  );
}

async function consumeSseResponse(res, { onStep, onComplete, onError } = {}) {
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error) msg = errJson.error;
    } catch {
      // keep HTTP status
    }
    throw new Error(msg);
  }

  if (!res.body) {
    throw new Error('Streaming response body is unavailable');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let completedPayload = null;

  const processFrame = (frame) => {
    const lines = frame.split(/\r?\n/);
    let eventName = 'message';
    const dataLines = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = { raw: rawData };
    }

    if (eventName === 'step') {
      onStep?.(parsed);
    } else if (eventName === 'complete') {
      completedPayload = parsed;
      onComplete?.(parsed);
    } else if (eventName === 'error') {
      const err = new Error(parsed?.error || 'Stream error');
      onError?.(err);
      throw err;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx;
    while ((sepIdx = buffer.search(/\r?\n\r?\n/)) !== -1) {
      const frame = buffer.slice(0, sepIdx);
      const sepMatch = buffer.slice(sepIdx).match(/^\r?\n\r?\n/);
      buffer = buffer.slice(sepIdx + (sepMatch ? sepMatch[0].length : 2));
      if (frame.trim()) processFrame(frame);
    }
  }

  if (buffer.trim()) {
    processFrame(buffer);
  }

  return completedPayload;
}

export async function streamSseGet(
  url,
  { onStep, onComplete, onError, signal } = {}
) {
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'text/event-stream',
    },
    signal,
  });
  return consumeSseResponse(res, { onStep, onComplete, onError });
}

export async function streamSsePost(
  url,
  body,
  { onStep, onComplete, onError, signal } = {}
) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(body),
    signal,
  });
  return consumeSseResponse(res, { onStep, onComplete, onError });
}
