export const DEFAULT_LLM_MODELS = [
  { id: 'moonshotai/kimi-k3.1-pro', label: 'Kimi K3.1 Pro' },
  { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning', label: 'Nemotron 3 Nano Omni Reasoning' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b', label: 'Nemotron 3 Ultra' },
  { id: 'z-ai/glm-5.3-flash', label: 'GLM 5.3 Flash' },
] as const

export const DEFAULT_LLM_FALLBACK_MODEL = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'

export const DEFAULT_LLM_MODEL_IDS = DEFAULT_LLM_MODELS.map((item) => item.id)

export function isDefaultLlmModel(value: string) {
  return (DEFAULT_LLM_MODEL_IDS as readonly string[]).includes(value)
}
