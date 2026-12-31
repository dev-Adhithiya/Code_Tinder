export const LLM_PROTOCOLS = ['responses', 'chat_completions'] as const
export type LlmProtocol = (typeof LLM_PROTOCOLS)[number]

export const LLM_PROVIDER_IDS = ['xai', 'nvidia-nim', 'gemini', 'groq', 'openrouter', 'cloudflare', 'zai', 'custom'] as const
export type LlmProviderId = (typeof LLM_PROVIDER_IDS)[number]

export interface LlmPreset {
  id: LlmProviderId
  name: string
  description: string
  defaultBaseUrl: string
  defaultModel: string
  protocol: LlmProtocol
  suggestedModels: string[]
  baseUrlEditable: boolean
  keyHint: string
}

/** Existing Phase 3 default. xAI also documents https://api.x.ai/v1. */
export const XAI_COMPAT_BASE_URL = 'https://api.grok.com/v1'
export const XAI_OFFICIAL_BASE_URL = 'https://api.x.ai/v1'

export const LLM_PRESETS: Record<LlmProviderId, LlmPreset> = {
  xai: {
    id: 'xai',
    name: 'xAI Grok',
    description: 'Default Code Tinder provider. Uses the Responses API, with chat/completions also supported.',
    defaultBaseUrl: XAI_COMPAT_BASE_URL,
    defaultModel: 'grok-4.7',
    protocol: 'responses',
    suggestedModels: ['grok-4.7', 'grok-4.5', 'grok-4'],
    baseUrlEditable: true,
    keyHint: 'xAI API key',
  },
  'nvidia-nim': {
    id: 'nvidia-nim',
    name: 'NVIDIA NIM',
    description: 'build.nvidia.com OpenAI-compatible chat/completions.',
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
    defaultModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    protocol: 'chat_completions',
    suggestedModels: [
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'nvidia/nemotron-3.5-bolt-e4b',
      'nvidia/nemotron-3-ultra-550b-a55b',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      'moonshotai/kimi-k3.1-pro',
      'z-ai/glm-5.3-flash',
      'minimaxai/minimax-m3.1-flash',
      'qwen/qwen4-35b-a3b',
      'poolside/laguna-xs-2.1',
      'stepfun-ai/step-5-preview',
      'thinkingmachines/inkling-2-small',
      'google/gemma-3-12b-it',
      'bigcode/starcoder2-15b',
    ],
    baseUrlEditable: true,
    keyHint: 'NVIDIA API key (nvapi-…)',
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    description: 'Gemini AI Studio OpenAI-compatible endpoint.',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-4-neon',
    protocol: 'chat_completions',
    suggestedModels: [
      'gemini-4-neon',
      'gemini-4-carbon',
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.1-pro-preview',
    ],
    baseUrlEditable: true,
    keyHint: 'Google AI Studio API key',
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    description: 'Groq OpenAI-compatible chat/completions.',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    protocol: 'chat_completions',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b'],
    baseUrlEditable: true,
    keyHint: 'Groq API key',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    description: 'OpenRouter chat/completions, including :free models.',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/free',
    protocol: 'chat_completions',
    suggestedModels: ['openrouter/free', 'meta-llama/llama-3.3-70b-instruct:free', 'qwen/qwen3-coder:free'],
    baseUrlEditable: true,
    keyHint: 'OpenRouter API key',
  },
  cloudflare: {
    id: 'cloudflare',
    name: 'Cloudflare Workers AI',
    description: 'Replace <ACCOUNT_ID> in the base URL with your Cloudflare account id.',
    defaultBaseUrl: 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1',
    defaultModel: '@cf/meta/llama-3.1-8b-instruct',
    protocol: 'chat_completions',
    suggestedModels: ['@cf/meta/llama-3.1-8b-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/qwen/qwen2.5-coder-32b-instruct'],
    baseUrlEditable: true,
    keyHint: 'Cloudflare API token',
  },
  zai: {
    id: 'zai',
    name: 'Z.AI',
    description: 'Z.AI OpenAI-compatible chat/completions.',
    defaultBaseUrl: 'https://api.z.ai/api/paas/v4',
    defaultModel: 'glm-4.5-flash',
    protocol: 'chat_completions',
    suggestedModels: ['glm-4.5-flash', 'glm-4.5', 'glm-5.3-flash'],
    baseUrlEditable: true,
    keyHint: 'Z.AI API key',
  },
  custom: {
    id: 'custom',
    name: 'Custom OpenAI-compatible',
    description: 'Any OpenAI-compatible endpoint. Edit the base URL, model, and API key.',
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: '',
    protocol: 'chat_completions',
    suggestedModels: [],
    baseUrlEditable: true,
    keyHint: 'API key, if the endpoint requires one',
  },
}

export function isLlmProviderId(value: string): value is LlmProviderId {
  return (LLM_PROVIDER_IDS as readonly string[]).includes(value)
}

export function isLlmProtocol(value: string): value is LlmProtocol {
  return (LLM_PROTOCOLS as readonly string[]).includes(value)
}

export function listLlmPresets() {
  return LLM_PROVIDER_IDS.map((id) => LLM_PRESETS[id])
}

export function getLlmPreset(id: LlmProviderId) {
  return LLM_PRESETS[id]
}
