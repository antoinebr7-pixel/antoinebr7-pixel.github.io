/**
 * Unified LLM Client for Atlas Thinkers.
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
    'gemini-flash-latest',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
  ]),
];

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
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };
  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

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
  const content = data?.choices?.[0]?.message?.content;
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
  const textBlocks = (data?.content || []).filter((b) => b.type === 'text').map((b) => b.text);
  const content = textBlocks.join('\n').trim();
  if (!content) {
    throw new Error('Empty response from Anthropic');
  }
  return content;
}

/**
 * Calls the configured LLM provider(s) and parses JSON output.
 * Returns { data, provider, model } or null if no provider succeeds.
 */
export async function callLlmJson({
  systemPrompt,
  userPrompt,
  temperature = 0.45,
  maxTokens = 4096,
  runtimeKeys = {},
}) {
  const keys = resolveKeys(runtimeKeys);
  const errors = [];

  if (keys.gemini) {
    for (const model of GEMINI_MODELS) {
      try {
        const raw = await callOpenAiCompat({
          url: GEMINI_OPENAI_URL,
          apiKey: keys.gemini,
          model,
          systemPrompt,
          userPrompt,
          temperature,
          maxTokens,
          jsonMode: true,
        });
        const parsed = extractJsonObject(raw);
        if (parsed && typeof parsed === 'object') {
          return { data: parsed, provider: 'gemini', model };
        }
        errors.push(`gemini/${model}: invalid JSON output`);
      } catch (err) {
        errors.push(`gemini/${model}: ${err.message}`);
      }
    }
  }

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
