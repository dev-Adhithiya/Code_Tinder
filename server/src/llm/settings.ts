import type { Db } from '../db.ts'
import { grokApiKey, grokBaseUrl, grokModel } from '../config.ts'
import { badRequest } from '../errors.ts'
import { nowIso } from '../ids.ts'
import { currentUserId } from '../request-user.ts'
import {
  getLlmPreset,
  isLlmProtocol,
  isLlmProviderId,
  listLlmPresets,
  type LlmProtocol,
  type LlmProviderId,
  XAI_COMPAT_BASE_URL,
} from './presets.ts'
import { DEFAULT_LLM_FALLBACK_MODEL, DEFAULT_LLM_MODELS, isDefaultLlmModel } from './defaults.ts'
import { DEFAULT_SAMPLE_COUNT, parseSampleCountSetting, type SampleCountSetting } from '../deck.ts'

export type LlmMode = 'default' | 'own'

export interface LlmSettings {
  provider: LlmProviderId
  baseUrl: string
  model: string
  protocol: LlmProtocol
  apiKey: string
  sampleCount: SampleCountSetting
  source: 'runtime' | 'env' | 'default'
  mode: LlmMode
}

export interface PublicLlmSettings {
  mode: LlmMode
  usingDefault: boolean
  defaultAvailable: boolean
  defaultModels: typeof DEFAULT_LLM_MODELS
  provider: LlmProviderId | 'default'
  providerName: string
  baseUrl: string
  model: string
  protocol: LlmProtocol
  hasApiKey: boolean
  apiKeyPreview: string | null
  sampleCount: SampleCountSetting
  source: 'runtime' | 'env' | 'default'
  presets: ReturnType<typeof listLlmPresets>
}

export interface LlmSettingsUpdate {
  mode?: unknown
  provider?: unknown
  baseUrl?: unknown
  model?: unknown
  protocol?: unknown
  apiKey?: unknown
  clearApiKey?: unknown
  sampleCount?: unknown
}

interface OperatorRow {
  provider: string
  base_url: string
  model: string
  protocol: string
  api_key: string | null
  sample_count: string | null
}

interface UserRow {
  mode: string
  provider: string
  base_url: string
  model: string
  protocol: string
  api_key: string | null
  sample_count: string | null
}

let boundDb: Db | null = null

function envValue(name: string) {
  return (process.env[name] || '').trim()
}

export function maskApiKey(apiKey: string) {
  const key = apiKey.trim()
  if (!key) return null
  if (key.length <= 8) return `${key.slice(0, 2)}…`
  const prefix = key.includes('-') ? `${key.slice(0, key.indexOf('-') + 1)}` : key.slice(0, 4)
  return `${prefix}...${key.slice(-4)}`
}

export function normalizeBaseUrl(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, '').replace(/\/(chat\/completions|responses)$/i, '')
  if (!trimmed) throw badRequest('baseUrl is required')
  if (trimmed.length > 500) throw badRequest('baseUrl is too long')
  if (trimmed.includes('<ACCOUNT_ID>')) throw badRequest('Replace <ACCOUNT_ID> in the Cloudflare base URL')
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw badRequest('baseUrl is invalid')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw badRequest('baseUrl must be http or https')
  if (url.username || url.password) throw badRequest('baseUrl must not include credentials')
  return trimmed
}

function parseProvider(value: unknown, fallback: LlmProviderId): LlmProviderId {
  if (value == null || value === '') return fallback
  if (typeof value !== 'string' || !isLlmProviderId(value)) throw badRequest('provider is invalid')
  return value
}

function parseProtocol(value: unknown, fallback: LlmProtocol): LlmProtocol {
  if (value == null || value === '') return fallback
  if (typeof value !== 'string' || !isLlmProtocol(value)) throw badRequest('protocol is invalid')
  return value
}

function parseModel(value: unknown, fallback: string) {
  if (value == null) return fallback
  if (typeof value !== 'string') throw badRequest('model must be text')
  const model = value.trim()
  if (!model) throw badRequest('model is required')
  if (model.length > 200) throw badRequest('model is too long')
  return model
}

function parseApiKey(value: unknown) {
  if (value == null) return ''
  if (typeof value !== 'string') throw badRequest('apiKey must be text')
  const key = value.trim()
  if (key.length > 2048) throw badRequest('apiKey is too long')
  return key
}

function readSampleCount(value: unknown, fallback: SampleCountSetting = DEFAULT_SAMPLE_COUNT): SampleCountSetting {
  try {
    return parseSampleCountSetting(value, fallback)
  } catch {
    throw badRequest('sampleCount must be 2, 3, 4, 5, 6, or dynamic')
  }
}

export function resolveEnvLlmSettings(): LlmSettings {
  const legacyXai = Boolean(envValue('XAI_API_KEY') || envValue('XAI_BASE_URL') || envValue('XAI_MODEL'))
  const providerRaw = envValue('LLM_PROVIDER') || (!envValue('LLM_API_KEY') && legacyXai ? 'xai' : 'nvidia-nim')
  const provider = isLlmProviderId(providerRaw) ? providerRaw : 'nvidia-nim'
  const preset = getLlmPreset(provider)
  const envBase = envValue('LLM_BASE_URL') || (provider === 'xai' ? envValue('XAI_BASE_URL') || grokBaseUrl() : '')
  const envModel = envValue('LLM_MODEL') || (provider === 'xai' ? envValue('XAI_MODEL') || grokModel() : '')
  const protocolRaw = envValue('LLM_PROTOCOL')
  return {
    provider,
    baseUrl: envBase || (provider === 'xai' ? XAI_COMPAT_BASE_URL : preset.defaultBaseUrl),
    model: envModel || preset.defaultModel || grokModel(),
    protocol: isLlmProtocol(protocolRaw) ? protocolRaw : preset.protocol,
    apiKey: envValue('LLM_API_KEY') || grokApiKey(),
    sampleCount: readSampleCount(envValue('LLM_SAMPLE_COUNT') || DEFAULT_SAMPLE_COUNT),
    source: 'env',
    mode: 'default',
  }
}

function readOperator(): LlmSettings {
  const env = resolveEnvLlmSettings()
  if (!boundDb) return env
  const row = boundDb.prepare('SELECT provider, base_url, model, protocol, api_key, sample_count FROM llm_settings WHERE id = 1').get() as OperatorRow | undefined
  if (!row) return env
  const provider = isLlmProviderId(row.provider) ? row.provider : env.provider
  const protocol = isLlmProtocol(row.protocol) ? row.protocol : getLlmPreset(provider).protocol
  return {
    provider,
    baseUrl: row.base_url || env.baseUrl,
    model: row.model || env.model,
    protocol,
    apiKey: env.apiKey || row.api_key || '',
    sampleCount: readSampleCount(row.sample_count || env.sampleCount),
    source: env.apiKey ? 'env' : 'runtime',
    mode: 'default',
  }
}

function defaultModelFor(requested?: string | null) {
  if (requested && isDefaultLlmModel(requested)) return requested
  return DEFAULT_LLM_FALLBACK_MODEL
}

export function operatorDefaultSettings(model?: string | null): LlmSettings {
  const operator = readOperator()
  return {
    ...operator,
    provider: 'nvidia-nim',
    baseUrl: operator.baseUrl || 'https://integrate.api.nvidia.com/v1',
    model: defaultModelFor(model),
    protocol: 'chat_completions',
    source: 'default',
    mode: 'default',
  }
}

function readUser(userId: string): UserRow | null {
  if (!boundDb) return null
  return (
    (boundDb
      .prepare('SELECT mode, provider, base_url, model, protocol, api_key, sample_count FROM user_llm_settings WHERE user_id = ?')
      .get(userId) as UserRow | undefined) || null
  )
}

export function bindLlmSettings(db: Db) {
  boundDb = db
}

export function getActiveLlmSettings(userId = currentUserId()): LlmSettings {
  if (!userId) return readOperator()
  const row = readUser(userId)
  if (!row || row.mode !== 'own') {
    const fallback = operatorDefaultSettings(row?.model)
    return { ...fallback, sampleCount: readSampleCount(row?.sample_count || fallback.sampleCount) }
  }
  const provider = isLlmProviderId(row.provider) ? row.provider : 'custom'
  const protocol = isLlmProtocol(row.protocol) ? row.protocol : getLlmPreset(provider).protocol
  return {
    provider,
    baseUrl: row.base_url,
    model: row.model,
    protocol,
    apiKey: row.api_key || '',
    sampleCount: readSampleCount(row.sample_count || DEFAULT_SAMPLE_COUNT),
    source: 'runtime',
    mode: 'own',
  }
}

export function llmEnabled(userId = currentUserId()) {
  return Boolean(getActiveLlmSettings(userId).apiKey)
}

export function publicLlmSettings(userId = currentUserId()): PublicLlmSettings {
  const operator = operatorDefaultSettings()
  if (!userId) {
    return {
      mode: 'default',
      usingDefault: Boolean(operator.apiKey),
      defaultAvailable: Boolean(operator.apiKey),
      defaultModels: DEFAULT_LLM_MODELS,
      provider: 'default',
      providerName: 'Default',
      baseUrl: '',
      model: '',
      protocol: 'chat_completions',
      hasApiKey: false,
      apiKeyPreview: null,
      sampleCount: DEFAULT_SAMPLE_COUNT,
      source: 'default',
      presets: listLlmPresets(),
    }
  }
  const active = getActiveLlmSettings(userId)
  if (active.mode === 'default') {
    return {
      mode: 'default',
      usingDefault: true,
      defaultAvailable: Boolean(operator.apiKey),
      defaultModels: DEFAULT_LLM_MODELS,
      provider: 'default',
      providerName: 'Default',
      baseUrl: '',
      model: active.model,
      protocol: 'chat_completions',
      hasApiKey: false,
      apiKeyPreview: null,
      sampleCount: active.sampleCount,
      source: 'default',
      presets: listLlmPresets(),
    }
  }
  const preset = getLlmPreset(active.provider)
  return {
    mode: 'own',
    usingDefault: false,
    defaultAvailable: Boolean(operator.apiKey),
    defaultModels: DEFAULT_LLM_MODELS,
    provider: active.provider,
    providerName: preset.name,
    baseUrl: active.baseUrl,
    model: active.model,
    protocol: active.protocol,
    hasApiKey: Boolean(active.apiKey),
    apiKeyPreview: maskApiKey(active.apiKey),
    sampleCount: active.sampleCount,
    source: active.source,
    presets: listLlmPresets(),
  }
}

export function updateLlmSettings(userId: string, input: LlmSettingsUpdate): PublicLlmSettings {
  if (!boundDb) throw badRequest('LLM settings are not ready')
  const current = getActiveLlmSettings(userId)
  const inferredOwn = Boolean(input.provider || input.baseUrl || input.apiKey || input.clearApiKey === true)
  const mode: LlmMode =
    input.mode === 'own' || input.mode === 'default' ? input.mode : inferredOwn ? 'own' : current.mode
  const sampleCount = input.sampleCount == null || input.sampleCount === '' ? current.sampleCount : readSampleCount(input.sampleCount)

  if (mode === 'default') {
    const model = defaultModelFor(typeof input.model === 'string' ? input.model : current.model)
    boundDb
      .prepare(
        `INSERT INTO user_llm_settings (user_id, mode, provider, base_url, model, protocol, api_key, sample_count, updated_at)
         VALUES (?, 'default', 'nvidia-nim', '', ?, 'chat_completions', NULL, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           mode = 'default',
           model = excluded.model,
           api_key = NULL,
           sample_count = excluded.sample_count,
           updated_at = excluded.updated_at`,
      )
      .run(userId, model, String(sampleCount), nowIso())
    return publicLlmSettings(userId)
  }

  const provider = parseProvider(input.provider, current.mode === 'own' ? current.provider : 'nvidia-nim')
  const preset = getLlmPreset(provider)
  const switching = current.mode !== 'own' || provider !== current.provider
  const baseUrl = normalizeBaseUrl(
    typeof input.baseUrl === 'string' && input.baseUrl.trim()
      ? input.baseUrl
      : switching
        ? preset.defaultBaseUrl
        : current.baseUrl,
  )
  const model = parseModel(input.model, switching && preset.defaultModel ? preset.defaultModel : current.model)
  if (input.protocol != null && input.protocol !== '') parseProtocol(input.protocol, preset.protocol)
  const protocol = provider === 'custom' ? parseProtocol(input.protocol, switching ? preset.protocol : current.protocol) : preset.protocol
  const incomingKey = parseApiKey(input.apiKey)
  const clear = input.clearApiKey === true
  const previous = readUser(userId)
  const apiKey = clear ? '' : incomingKey || previous?.api_key || ''

  boundDb
    .prepare(
      `INSERT INTO user_llm_settings (user_id, mode, provider, base_url, model, protocol, api_key, sample_count, updated_at)
       VALUES (?, 'own', ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         mode = 'own',
         provider = excluded.provider,
         base_url = excluded.base_url,
         model = excluded.model,
         protocol = excluded.protocol,
         api_key = excluded.api_key,
         sample_count = excluded.sample_count,
         updated_at = excluded.updated_at`,
    )
    .run(userId, provider, baseUrl, model, protocol, apiKey || null, String(sampleCount), nowIso())

  return publicLlmSettings(userId)
}

export function resetLlmSettingsForTests() {
  boundDb = null
}
