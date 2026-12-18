import { BudgetStop, flash, lite } from './editorial_budget.js';
import { AsyncLocalStorage } from 'node:async_hooks';
export const usageContext = new AsyncLocalStorage();
function countCall(model,body,maxTokens,search=false) {
  const stats = usageContext.getStore();
  const settle=stats?.budget?.reserve(model,body,maxTokens,search,stats);
  if (stats) stats.calls++;
  return settle;
}
function recordUsage({usage,usageMetadata}) {
  const stats = usageContext.getStore();
  if (!stats) return;
  stats.input += usage?.prompt_tokens ?? usage?.input_tokens ?? usageMetadata?.promptTokenCount ?? 0;
  stats.output += usage?.completion_tokens ?? usage?.output_tokens ?? (usageMetadata?.candidatesTokenCount ?? 0)+(usageMetadata?.thoughtsTokenCount ?? 0);
}
/**
 * Unified LLM Client for Royalhare Thinkers.
 *
 * Uses Gemini OpenAI-compatible endpoint with Authorization: Bearer $GEMINI_API_KEY
 * (and supports OpenAI or Anthropic if configured).
 */

const GEMINI_OPENAI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

const GEMINI_MODELS = [
  ...new Set([
    process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
  ]),
];

const GEMINI_NATIVE_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let groundedSearchCooldownUntil = 0;
const modelCooldownUntil = new Map();

export function resolveKeys(runtimeKeys = {}) {
  return {
    gemini: String(runtimeKeys.geminiApiKey || process.env.GEMINI_API_KEY || '').trim(),
    openai: String(runtimeKeys.openaiApiKey || process.env.OPENAI_API_KEY || '').trim(),
    anthropic: String(runtimeKeys.anthropicApiKey || process.env.ANTHROPIC_API_KEY || '').trim(),
  };
}

export function hasLlmConfigured(runtimeKeys = {}) {
  const keys = resolveKeys(runtimeKeys);
  return Boolean(keys.gemini || keys.openai || keys.anthropic);
}

export function extractJsonObject(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const unfenced = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(unfenced.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOpenAiCompat({
  url,
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  temperature = 0.5,
  maxTokens = 4096,
  jsonMode = true,
  timeoutMs = 20000,
}) {
  const body = {
    model,
    ...(url===GEMINI_OPENAI_URL && model==='gemini-4-carbon' ? {reasoning_effort:'low'} : {temperature}),
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };
  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const settle=countCall(model,body,maxTokens);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  settle?.(data);
  recordUsage(data);
  const choice = data?.choices?.[0];
  if(choice?.finish_reason==='length') {
    const error=new Error('Model output reached token limit');
    error.code='output_truncated';
    throw error;
  }
  const content = choice?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error(`Empty response from model ${model}`);
  }
  return content;
}

async function callAnthropic({
  apiKey,
  model = 'claude-sonnet-4-5-20250929',
  systemPrompt,
  userPrompt,
  temperature = 0.5,
  maxTokens = 1600,
  timeoutMs = 25000,
}) {
  countCall();
  const res = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      temperature,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Anthropic HTTP ${res.status}: ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  recordUsage(data);
  const textBlocks = (data?.content || []).filter((b) => b.type === 'text').map((b) => b.text);
  const content = textBlocks.join('\n').trim();
  if (!content) {
    throw new Error('Empty response from Anthropic');
  }
  return content;
}

/**
 * Calls Gemini's native generateContent endpoint with Google Search grounding enabled.
 * Fast-breaks on 400 API_KEY_INVALID / 401 / 403 (e.g., Bearer-only proxy environments)
 * and cools down when all search models hit 429 quota limits so callers can fall back cleanly.
 * Returns { text, sources, provider, model } or null.
 */
export async function callGeminiGroundedSearch({
  systemPrompt = '',
  userPrompt,
  temperature = 0.15,
  maxTokens = 900,
  timeoutMs = 15000,
  runtimeKeys = {},
}) {
  const keys = resolveKeys(runtimeKeys);
  if (!keys.gemini || !userPrompt) return null;
  if (Date.now() < groundedSearchCooldownUntil) {
    return null;
  }

  const errors = [];
  let sawQuotaOrAuthBlock = false;
  for (const model of (usageContext.getStore()?.budget ? [flash,lite] : GEMINI_MODELS)) {
    const endpoint = `${GEMINI_NATIVE_BASE}/${encodeURIComponent(model)}:generateContent`;
    const payload = {
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    };
    if (systemPrompt) {
      payload.systemInstruction = { parts: [{ text: systemPrompt }] };
    }

    try {
      const settle=countCall(model,payload,maxTokens,true);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keys.gemini,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        errors.push(`gemini-search/${model}: HTTP ${res.status}`);
        if (res.status === 429) {
          sawQuotaOrAuthBlock = true;
        }
        // Fast-break when the API key/auth header itself is rejected (e.g. Bearer-only proxy)
        if (
          res.status === 401 ||
          res.status === 403 ||
          (res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(errText))
        ) {
          sawQuotaOrAuthBlock = true;
          break;
        }
        continue;
      }

      const data = await res.json();
      settle?.(data);
      recordUsage(data);
      const candidate = data?.candidates?.[0];
      const text = (candidate?.content?.parts || [])
        .map((p) => p?.text || '')
        .filter(Boolean)
        .join('\n')
        .trim();

      if (!text) {
        errors.push(`gemini-search/${model}: empty text`);
        continue;
      }

      const seenUrls = new Set();
      const sources = [];
      for (const chunk of candidate?.groundingMetadata?.groundingChunks || []) {
        const uri = String(chunk?.web?.uri || '').trim();
        if (!uri || seenUrls.has(uri)) continue;
        seenUrls.add(uri);
        sources.push({
          title: String(chunk?.web?.title || '').trim(),
          url: uri,
        });
      }

      return {
        text,
        sources,
        provider: 'gemini-search',
        model,
      };
    } catch (err) {
      if(err instanceof BudgetStop) throw err;
      errors.push(`gemini-search/${model}: ${err.message}`);
    }
  }

  if (sawQuotaOrAuthBlock) {
    groundedSearchCooldownUntil = Date.now() + 10 * 60 * 1000;
  }

  if (errors.length > 0) {
    console.warn('[llm_client] Grounded search unavailable:', errors.join(' | '));
  }
  return null;
}

/**
 * Calls the configured LLM provider(s) and parses JSON output.
 * Returns { data, provider, model } or null if no provider succeeds.
 */
export async function callLlmJson({
  philosophyWriter = false,
  models,
  reportFailure,
  systemPrompt,
  userPrompt,
  temperature = 0.45,
  maxTokens = 4096,
  runtimeKeys = {},
}) {
  const keys = resolveKeys(runtimeKeys);
  const errors = [];

  const metered=!!usageContext.getStore()?.budget;
  if (metered) models ??= [lite,flash];
  if (keys.gemini) {
    for (let pass = 0; pass < (metered ? 1 : 2); pass++) {
      let sawRetryable = false;
      const now = Date.now();
      const preferred = process.env.GEMINI_WRITER_MODEL?.trim() || 'gemini-4-carbon';
      const order = models ?? (philosophyWriter ? [...new Set([preferred,...GEMINI_MODELS])] : GEMINI_MODELS);
      const activeModels = order.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);

      for (const model of activeModels) {
        try {
          const raw = await callOpenAiCompat({
            url: GEMINI_OPENAI_URL,
            apiKey: keys.gemini,
            model,
            systemPrompt,
            userPrompt,
            temperature,
            ...(philosophyWriter ? {timeoutMs:model===preferred ? 90000 : 45000} : {}),
            maxTokens,
            jsonMode: true,
          });
          const parsed = extractJsonObject(raw);
          if (parsed && typeof parsed === 'object') {
            return { data: parsed, provider: 'gemini', model };
          }
          reportFailure?.({model,reason:'invalid_json'});
          errors.push(`gemini/${model}: invalid JSON output`);
        } catch (err) {
          if(err instanceof BudgetStop) throw err;
          const msg = String(err?.message || '');
          const status=msg.match(/^HTTP (\d+)/)?.[1];
          const reason=err.code==='output_truncated' ? err.code : status ? 'http_'+status : /timeout|timed out|abort/i.test(err.name+' '+msg) ?
            'timeout' : msg.startsWith('Empty response') ? 'empty_response' :
            err instanceof SyntaxError ? 'malformed_response' : 'transport_error';
          reportFailure?.({model,reason});
          errors.push(`gemini/${model}: ${msg}`);
          if (/HTTP 429/i.test(msg)) {
            if (/exceeded your current quota|PerDay|daily/i.test(msg)) {
              modelCooldownUntil.set(model, Date.now() + 10 * 60 * 1000);
            } else {
              modelCooldownUntil.set(model, Date.now() + 45 * 1000);
            }
          } else if (/HTTP 503|timed? out|TimeoutError|aborted/i.test(msg)) {
            sawRetryable = true;
          }
        }
      }

      if (!metered && pass === 0 && sawRetryable) {
        await sleep(4500);
        continue;
      }
      break;
    }
  }

  if (metered) return null; // No unpriced provider fallback in scheduled editions.
  if (keys.openai) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    try {
      const raw = await callOpenAiCompat({
        url: OPENAI_URL,
        apiKey: keys.openai,
        model,
        systemPrompt,
        userPrompt,
        temperature,
        maxTokens,
        jsonMode: true,
      });
      const parsed = extractJsonObject(raw);
      if (parsed && typeof parsed === 'object') {
        return { data: parsed, provider: 'openai', model };
      }
      errors.push(`openai/${model}: invalid JSON output`);
    } catch (err) {
      errors.push(`openai/${model}: ${err.message}`);
    }
  }

  if (keys.anthropic) {
    const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929';
    try {
      const raw = await callAnthropic({
        apiKey: keys.anthropic,
        model,
        systemPrompt,
        userPrompt: `${userPrompt}\n\nRespond ONLY with valid JSON.`,
        temperature,
        maxTokens,
      });
      const parsed = extractJsonObject(raw);
      if (parsed && typeof parsed === 'object') {
        return { data: parsed, provider: 'anthropic', model };
      }
      errors.push(`anthropic/${model}: invalid JSON output`);
    } catch (err) {
      errors.push(`anthropic/${model}: ${err.message}`);
    }
  }

  if (errors.length > 0) {
    console.warn('[llm_client] All LLM calls failed:', errors.join(' | '));
  }
  return null;
}
