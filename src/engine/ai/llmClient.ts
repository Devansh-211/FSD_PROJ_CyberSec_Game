// src/engine/ai/llmClient.ts
// Multi-Provider Direct Client for Groq, Gemini, ChatGPT (OpenAI), and Claude (Anthropic)
// All calls occur directly in the browser using the user's provided API key.

export type LLMProvider = 'groq' | 'gemini' | 'openai' | 'anthropic';

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ProviderConfig {
  id: LLMProvider;
  name: string;
  defaultModel: string;
  endpoint: string;
  keyPlaceholder: string;
  keyDocUrl: string;
}

export const PROVIDER_CONFIGS: Record<LLMProvider, ProviderConfig> = {
  groq: {
    id: 'groq',
    name: 'Groq (Llama 3 / Mixtral)',
    defaultModel: 'llama-3.3-70b-versatile',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    keyPlaceholder: 'gsk_...',
    keyDocUrl: 'https://console.groq.com/keys',
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
    keyPlaceholder: 'AIzaSy...',
    keyDocUrl: 'https://aistudio.google.com/app/apikey',
  },
  openai: {
    id: 'openai',
    name: 'ChatGPT / OpenAI',
    defaultModel: 'gpt-4o-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    keyPlaceholder: 'sk-proj-...',
    keyDocUrl: 'https://platform.openai.com/api-keys',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-3-5-sonnet-20241022',
    endpoint: 'https://api.anthropic.com/v1/messages',
    keyPlaceholder: 'sk-ant-...',
    keyDocUrl: 'https://console.anthropic.com/settings/keys',
  },
};

const STORAGE_KEYS: Record<LLMProvider, string> = {
  groq: 'phantom_llm_key_groq',
  gemini: 'phantom_llm_key_gemini',
  openai: 'phantom_llm_key_openai',
  anthropic: 'phantom_llm_key_anthropic',
};

const STORAGE_ACTIVE_PROVIDER = 'phantom_llm_active_provider';

export function getStoredKey(provider: LLMProvider): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(STORAGE_KEYS[provider]) || '';
}

export function setStoredKey(provider: LLMProvider, key: string): void {
  if (typeof window === 'undefined') return;
  const clean = key.trim();
  if (!clean) {
    localStorage.removeItem(STORAGE_KEYS[provider]);
  } else {
    localStorage.setItem(STORAGE_KEYS[provider], clean);
  }
}

export function getActiveProvider(): LLMProvider {
  if (typeof window === 'undefined') return 'groq';
  const saved = localStorage.getItem(STORAGE_ACTIVE_PROVIDER) as LLMProvider;
  if (saved && PROVIDER_CONFIGS[saved]) {
    return saved;
  }
  return 'groq';
}

export function setActiveProvider(provider: LLMProvider): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_ACTIVE_PROVIDER, provider);
}

/**
 * Dispatch chat completion request to the chosen LLM provider
 */
export async function sendChatMessage(
  messages: LLMMessage[],
  systemPrompt: string,
  providerOverride?: LLMProvider,
  keyOverride?: string
): Promise<{ text: string; error?: string }> {
  const provider = providerOverride || getActiveProvider();
  const apiKey = keyOverride || getStoredKey(provider);

  if (!apiKey) {
    return {
      text: '',
      error: `No API key configured for ${PROVIDER_CONFIGS[provider].name}. Please enter your key in settings or use the Offline Assistant.`,
    };
  }

  try {
    switch (provider) {
      case 'groq':
      case 'openai': {
        const conf = PROVIDER_CONFIGS[provider];
        const res = await fetch(conf.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: conf.defaultModel,
            messages: [{ role: 'system', content: systemPrompt }, ...messages],
            temperature: 0.4,
            max_tokens: 600,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { text: '', error: data.error?.message || `API error from ${conf.name} (${res.status})` };
        }
        const text = data.choices?.[0]?.message?.content || 'No response generated.';
        return { text };
      }

      case 'gemini': {
        const conf = PROVIDER_CONFIGS.gemini;
        const url = `${conf.endpoint}/${conf.defaultModel}:generateContent?key=${apiKey}`;

        // Format history for Gemini generateContent API
        const contents = messages.map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 600,
            },
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { text: '', error: data.error?.message || `Gemini API error (${res.status})` };
        }
        const candidate = data.candidates?.[0]?.content?.parts?.[0]?.text;
        return { text: candidate || 'No response generated.' };
      }

      case 'anthropic': {
        const conf = PROVIDER_CONFIGS.anthropic;
        // Anthropic requires dangerous header if executed directly in browser
        const res = await fetch(conf.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({
            model: conf.defaultModel,
            system: systemPrompt,
            messages: messages.map(m => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content,
            })),
            max_tokens: 600,
            temperature: 0.4,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { text: '', error: data.error?.message || `Claude API error (${res.status})` };
        }
        const text = data.content?.[0]?.text || 'No response generated.';
        return { text };
      }

      default:
        return { text: '', error: 'Unsupported provider selected.' };
    }
  } catch (err: any) {
    return { text: '', error: err?.message || 'Network error while contacting LLM service.' };
  }
}
