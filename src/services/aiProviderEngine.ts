import { GoogleGenAI } from '@google/genai';

export type AiProviderType = 'local_builtin' | 'gemini' | 'local_llm' | 'openai_compatible';

export interface AiProviderConfig {
  provider: AiProviderType;
  geminiApiKey: string;
  geminiModel: string;
  localEndpoint: string;
  localModel: string;
  customBaseUrl: string;
  customApiKey: string;
  customModel: string;
}

const PROVIDER_STORAGE_KEY = 'system_ai_provider_config_v1';
const LEGACY_GEMINI_KEY = 'system_gemini_api_key';

export const RECOMMENDED_LOCAL_MODEL = 'qwen2.5:3b';

export function getDefaultAiConfig(): AiProviderConfig {
  const envGemini = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  const legacyKey =
    typeof window !== 'undefined'
      ? (window.localStorage.getItem(LEGACY_GEMINI_KEY)?.trim() ?? '')
      : '';
  const geminiApiKey = envGemini || legacyKey;

  return {
    provider: geminiApiKey ? 'gemini' : 'local_llm',
    geminiApiKey,
    geminiModel: 'gemini-4-hydrogen',
    localEndpoint: '/api/ollama/v1',
    localModel: RECOMMENDED_LOCAL_MODEL,
    customBaseUrl: 'https://api.openai.com/v1',
    customApiKey: '',
    customModel: 'gpt-4o-mini',
  };
}

export function loadAiProviderConfig(): AiProviderConfig {
  const defaults = getDefaultAiConfig();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function saveAiProviderConfig(config: AiProviderConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(config));
}

export async function detectLocalOllamaStatus(): Promise<{
  online: boolean;
  models: string[];
  hasRecommended: boolean;
}> {
  if (typeof window === 'undefined') {
    return { online: false, models: [], hasRecommended: false };
  }
  const endpoints = ['/api/ollama/api/tags', 'http://127.0.0.1:11434/api/tags'];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2200) });
      if (!res.ok) continue;
      const data = (await res.json()) as { models?: { name: string }[] };
      const models = (data.models ?? []).map((m) => m.name);
      return {
        online: true,
        models,
        hasRecommended: models.some((m) => m.startsWith('qwen2.5:3b')),
      };
    } catch {
      // try next endpoint
    }
  }
  return { online: false, models: [], hasRecommended: false };
}

export interface ProviderCallResult {
  text: string;
  providerUsed: AiProviderType;
  providerLabel: string;
  latencyMs: number;
  error?: string;
}

export async function invokeConfiguredAiProvider(params: {
  systemInstruction: string;
  userPrompt: string;
  contextJson: unknown;
  config?: AiProviderConfig;
}): Promise<ProviderCallResult> {
  const cfg = params.config ?? loadAiProviderConfig();
  const t0 = performance.now();

  if (cfg.provider === 'local_builtin') {
    return {
      text: '',
      providerUsed: 'local_builtin',
      providerLabel: 'Max Built-in Engine',
      latencyMs: Math.round(performance.now() - t0),
    };
  }

  const fullInput = `LIVE SYSTEM STATE (AUTHORITATIVE FACTS ONLY):\n${JSON.stringify(
    params.contextJson,
  )}\n\nUSER REQUEST:\n${params.userPrompt}`;

  if (cfg.provider === 'gemini') {
    if (!cfg.geminiApiKey.trim()) {
      return {
        text: '',
        providerUsed: 'local_builtin',
        providerLabel: 'Max Built-in Engine (No Gemini Key)',
        latencyMs: Math.round(performance.now() - t0),
        error: 'Gemini API key is empty',
      };
    }
    try {
      const client = new GoogleGenAI({ apiKey: cfg.geminiApiKey.trim() });
      const interaction = await client.interactions.create({
        model: cfg.geminiModel || 'gemini-4-hydrogen',
        system_instruction: params.systemInstruction,
        input: fullInput,
      });
      const text = interaction.output_text?.trim() ?? '';
      return {
        text,
        providerUsed: text ? 'gemini' : 'local_builtin',
        providerLabel: text ? `Gemini (${cfg.geminiModel})` : 'Max Built-in Engine',
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        text: '',
        providerUsed: 'local_builtin',
        providerLabel: 'Max Built-in Engine (Gemini fallback)',
        latencyMs: Math.round(performance.now() - t0),
        error: err instanceof Error ? err.message : 'Gemini request failed',
      };
    }
  }

  // Local LLM (Ollama / LM Studio) or Custom OpenAI-compatible API
  const baseUrl =
    cfg.provider === 'local_llm'
      ? cfg.localEndpoint.replace(/\/$/, '')
      : cfg.customBaseUrl.replace(/\/$/, '');
  const model = cfg.provider === 'local_llm' ? cfg.localModel : cfg.customModel;
  const apiKey = cfg.provider === 'local_llm' ? 'ollama' : cfg.customApiKey.trim();

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: fullInput },
        ],
      }),
    });

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    return {
      text,
      providerUsed: text ? cfg.provider : 'local_builtin',
      providerLabel: text
        ? `${cfg.provider === 'local_llm' ? 'Local AI' : 'Custom API'} (${model})`
        : 'Max Built-in Engine',
      latencyMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    return {
      text: '',
      providerUsed: 'local_builtin',
      providerLabel: 'Max Built-in Engine (Fallback)',
      latencyMs: Math.round(performance.now() - t0),
      error: err instanceof Error ? err.message : 'Provider unreachable',
    };
  }
}
