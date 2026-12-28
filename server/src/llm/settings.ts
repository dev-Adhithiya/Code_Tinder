import type { Db } from '../db.ts'
import { grokApiKey, grokBaseUrl, grokModel } from '../config.ts'
import { badRequest } from '../errors.ts'
import { nowIso } from '../ids.ts'
import {
  getLlmPreset,
  isLlmProtocol,
  isLlmProviderId,
  listLlmPresets,
  type LlmProtocol,
  type LlmProviderId,
  XAI_COMPAT_BASE_URL,
} from './presets.ts'

export interface LlmSettings {
  provider: LlmProviderId
  baseUrl: string
  model: string
  protocol: LlmProtocol
  apiKey: string
  source: 'runtime' | 'env'
}

export interface PublicLlmSettings {
  provider: LlmProviderId
  providerName: string
  baseUrl: string
  model: string
  protocol: LlmProtocol
  hasApiKey: boolean
  apiKeyPreview: string | null
  source: 'runtime' | 'env'
  presets: ReturnType<typeof listLlmPresets>
}

export interface LlmSettingsUpdate {
  provider?: unknown
  baseUrl?: unknown
  model?: unknown
  protocol?: unknown
  apiKey?: unknown
  clearApiKey?: unknown
}

interface StoredRow {
  provider: string
  base_url: string
  model: string
  protocol: string
  api_key: string | null
}

let boundDb: Db | null = null
let stored: LlmSettings | null = null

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

export function resolveEnvLlmSettings(): LlmSettings {
  const providerRaw = envValue('LLM_PROVIDER') || 'xai'
  const provider = isLlmProviderId(providerRaw) ? providerRaw : 'xai'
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
    source: 'env',
  }
}

function readStored(db: Db): LlmSettings | null {
  const row = db.prepare('SELECT provider, base_url, model, protocol, api_key FROM llm_settings WHERE id = 1').get() as StoredRow | undefined
  if (!row) return null
  const provider = isLlmProviderId(row.provider) ? row.provider : 'xai'
  const protocol = isLlmProtocol(row.protocol) ? row.protocol : getLlmPreset(provider).protocol
  return {
    provider,
    baseUrl: row.base_url,
    model: row.model,
    protocol,
    apiKey: row.api_key || '',
    source: 'runtime',
  }
}

export function bindLlmSettings(db: Db) {
  boundDb = db
  stored = readStored(db)
}

export function getActiveLlmSettings(): LlmSettings {
  if (stored) {
    const env = resolveEnvLlmSettings()
    return {
      ...stored,
      apiKey: stored.apiKey || env.apiKey,
    }
  }
  return resolveEnvLlmSettings()
}

export function llmEnabled() {
  return Boolean(getActiveLlmSettings().apiKey)
}

export function publicLlmSettings(): PublicLlmSettings {
  const active = getActiveLlmSettings()
  const preset = getLlmPreset(active.provider)
  return {
    provider: active.provider,
    providerName: preset.name,
    baseUrl: active.baseUrl,
    model: active.model,
    protocol: active.protocol,
    hasApiKey: Boolean(active.apiKey),
    apiKeyPreview: maskApiKey(active.apiKey),
    source: active.source,
    presets: listLlmPresets(),
  }
}

export function updateLlmSettings(input: LlmSettingsUpdate): PublicLlmSettings {
  if (!boundDb) throw badRequest('LLM settings are not ready')
  const current = getActiveLlmSettings()
  const provider = parseProvider(input.provider, current.provider)
  const preset = getLlmPreset(provider)
  const switching = provider !== current.provider
  const baseUrl = normalizeBaseUrl(
    typeof input.baseUrl === 'string' && input.baseUrl.trim()
      ? input.baseUrl
      : switching
        ? preset.defaultBaseUrl
        : current.baseUrl,
  )
  const model = parseModel(input.model, switching && preset.defaultModel ? preset.defaultModel : current.model)
  const protocol = parseProtocol(input.protocol, switching ? preset.protocol : current.protocol)
  const incomingKey = parseApiKey(input.apiKey)
  const clear = input.clearApiKey === true
  const apiKey = clear ? '' : incomingKey || stored?.apiKey || ''

  boundDb
    .prepare(
      `INSERT INTO llm_settings (id, provider, base_url, model, protocol, api_key, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         provider = excluded.provider,
         base_url = excluded.base_url,
         model = excluded.model,
         protocol = excluded.protocol,
         api_key = excluded.api_key,
         updated_at = excluded.updated_at`,
    )
    .run(provider, baseUrl, model, protocol, apiKey || null, nowIso())

  stored = { provider, baseUrl, model, protocol, apiKey, source: 'runtime' }
  return publicLlmSettings()
}

export function resetLlmSettingsForTests() {
  boundDb = null
  stored = null
}
