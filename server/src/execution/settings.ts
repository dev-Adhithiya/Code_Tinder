import type { Db } from '../db.ts'
import { badRequest } from '../errors.ts'
import { nowIso } from '../ids.ts'
import { currentUserId } from '../request-user.ts'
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
  mode: 'sprite-remote' | 'unconfigured'
}

export interface SpriteSettingsUpdate {
  apiUrl?: unknown
  apiKey?: unknown
  clearApiKey?: unknown
}

let boundDb: Db | null = null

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

export function sharedSpriteUrl() {
  const envUrl = envValue('SPRITE_API_URL')
  if (envUrl) return normalizeSpriteUrl(envUrl)
  if (!boundDb) return ''
  const row = boundDb.prepare('SELECT api_url FROM sprite_settings WHERE id = 1').get() as { api_url: string | null } | undefined
  return row?.api_url ? normalizeSpriteUrl(row.api_url) : ''
}

function readUserKey(userId: string) {
  if (!boundDb) return ''
  const row = boundDb.prepare('SELECT api_key FROM user_sprite_settings WHERE user_id = ?').get(userId) as { api_key: string | null } | undefined
  return row?.api_key || ''
}

function migrateExistingSpriteKeys(db: Db) {
  const shared = db.prepare('SELECT api_key FROM sprite_settings WHERE id = 1').get() as { api_key: string | null } | undefined
  if (!shared?.api_key) return
  const existing = db.prepare('SELECT COUNT(*) AS n FROM user_sprite_settings').get() as { n: number }
  if (existing.n > 0) return
  const users = db.prepare('SELECT id FROM users').all() as Array<{ id: string }>
  const insert = db.prepare('INSERT INTO user_sprite_settings (user_id, api_key, updated_at) VALUES (?, ?, ?)')
  for (const user of users) insert.run(user.id, shared.api_key, nowIso())
}

export function bindSpriteSettings(db: Db) {
  boundDb = db
  migrateExistingSpriteKeys(db)
}

export function getActiveSpriteSettings(userId = currentUserId()): SpriteSettings {
  const apiUrl = sharedSpriteUrl()
  if (userId) {
    return { apiUrl, apiKey: readUserKey(userId), source: 'runtime' }
  }
  return { apiUrl, apiKey: envValue('SPRITE_API_KEY'), source: 'env' }
}

export function publicSpriteSettings(userId = currentUserId()): PublicSpriteSettings {
  const active = getActiveSpriteSettings(userId)
  const configured = Boolean(active.apiUrl && active.apiKey)
  return {
    apiUrl: '',
    hasApiKey: Boolean(active.apiKey),
    apiKeyPreview: maskApiKey(active.apiKey),
    source: active.source,
    configured,
    mode: configured ? 'sprite-remote' : 'unconfigured',
  }
}

export function updateSpriteSettings(userId: string, input: SpriteSettingsUpdate): PublicSpriteSettings {
  if (!boundDb) throw badRequest('Sprite settings are not ready')
  const incomingKey = parseApiKey(input.apiKey)
  const clear = input.clearApiKey === true
  const apiKey = clear ? '' : incomingKey || readUserKey(userId)
  boundDb
    .prepare(
      `INSERT INTO user_sprite_settings (user_id, api_key, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         api_key = excluded.api_key,
         updated_at = excluded.updated_at`,
    )
    .run(userId, apiKey || null, nowIso())
  return publicSpriteSettings(userId)
}

export function resetSpriteSettingsForTests() {
  boundDb = null
}
