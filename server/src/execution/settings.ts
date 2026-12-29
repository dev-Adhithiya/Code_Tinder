import type { Db } from '../db.ts'
import { badRequest } from '../errors.ts'
import { nowIso } from '../ids.ts'
import { maskApiKey } from '../llm/settings.ts'

export interface SpriteSettings {
  apiUrl: string
  apiKey: string
  source: 'runtime' | 'env'
}

export interface PublicSpriteSettings {
  apiUrl: string
  hasApiKey: boolean
  apiKeyPreview: string | null
  source: 'runtime' | 'env'
  configured: boolean
  mode: 'sprite-remote' | 'local-sandbox'
}

export interface SpriteSettingsUpdate {
  apiUrl?: unknown
  apiKey?: unknown
  clearApiKey?: unknown
}

interface StoredRow {
  api_url: string | null
  api_key: string | null
}

let boundDb: Db | null = null
let stored: SpriteSettings | null = null

function envValue(name: string) {
  return (process.env[name] || '').trim()
}

export function normalizeSpriteUrl(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (trimmed.length > 500) throw badRequest('Sprite URL is too long')
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw badRequest('Sprite URL is invalid')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw badRequest('Sprite URL must be http or https')
  if (url.username || url.password) throw badRequest('Sprite URL must not include credentials')
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
}

function parseApiKey(value: unknown) {
  if (value == null) return ''
  if (typeof value !== 'string') throw badRequest('apiKey must be text')
  const key = value.trim()
  if (key.length > 2048) throw badRequest('apiKey is too long')
  return key
}

export function resolveEnvSpriteSettings(): SpriteSettings {
  const raw = envValue('SPRITE_API_URL')
  return {
    apiUrl: raw ? normalizeSpriteUrl(raw) : '',
    apiKey: envValue('SPRITE_API_KEY'),
    source: 'env',
  }
}

function readStored(db: Db): SpriteSettings | null {
  const row = db.prepare('SELECT api_url, api_key FROM sprite_settings WHERE id = 1').get() as StoredRow | undefined
  if (!row) return null
  return {
    apiUrl: row.api_url || '',
    apiKey: row.api_key || '',
    source: 'runtime',
  }
}

export function bindSpriteSettings(db: Db) {
  boundDb = db
  stored = readStored(db)
}

export function getActiveSpriteSettings(): SpriteSettings {
  const env = resolveEnvSpriteSettings()
  if (stored) {
    return {
      apiUrl: stored.apiUrl || env.apiUrl,
      apiKey: stored.apiKey || env.apiKey,
      source: stored.source,
    }
  }
  return env
}

export function publicSpriteSettings(): PublicSpriteSettings {
  const active = getActiveSpriteSettings()
  const configured = Boolean(active.apiUrl)
  return {
    apiUrl: active.apiUrl,
    hasApiKey: Boolean(active.apiKey),
    apiKeyPreview: maskApiKey(active.apiKey),
    source: active.source,
    configured,
    mode: configured ? 'sprite-remote' : 'local-sandbox',
  }
}

export function updateSpriteSettings(input: SpriteSettingsUpdate): PublicSpriteSettings {
  if (!boundDb) throw badRequest('Sprite settings are not ready')
  const current = getActiveSpriteSettings()
  const incomingKey = parseApiKey(input.apiKey)
  const clear = input.clearApiKey === true
  const apiKey = clear ? '' : incomingKey || stored?.apiKey || ''
  const urlRaw = input.apiUrl == null ? undefined : typeof input.apiUrl === 'string' ? input.apiUrl : null
  if (urlRaw === null) throw badRequest('apiUrl must be text')
  const apiUrl = urlRaw === undefined ? current.apiUrl : normalizeSpriteUrl(urlRaw)

  boundDb
    .prepare(
      `INSERT INTO sprite_settings (id, api_url, api_key, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         api_url = excluded.api_url,
         api_key = excluded.api_key,
         updated_at = excluded.updated_at`,
    )
    .run(apiUrl || null, apiKey || null, nowIso())

  stored = { apiUrl, apiKey, source: 'runtime' }
  return publicSpriteSettings()
}

export function resetSpriteSettingsForTests() {
  boundDb = null
  stored = null
}
