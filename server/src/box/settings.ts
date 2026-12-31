import type { Db } from '../db.ts'
import { badRequest } from '../errors.ts'
import { nowIso } from '../ids.ts'
import { maskApiKey } from '../llm/settings.ts'

export interface BoxSettings {
  accessToken: string
  folderId: string
  source: 'runtime' | 'env'
}

export interface PublicBoxSettings {
  folderId: string
  hasAccessToken: boolean
  accessTokenPreview: string | null
  source: 'runtime' | 'env'
  configured: boolean
}

export interface BoxSettingsUpdate {
  accessToken?: unknown
  folderId?: unknown
  clearAccessToken?: unknown
}

interface StoredRow {
  access_token: string | null
  folder_id: string | null
}

let boundDb: Db | null = null
let stored: BoxSettings | null = null

function envValue(name: string) {
  return (process.env[name] || '').trim()
}

export function normalizeFolderId(raw: string) {
  const trimmed = raw.trim() || '0'
  if (!/^\d{1,32}$/.test(trimmed)) throw badRequest('Box folder id must be a number')
  return trimmed
}

function parseToken(value: unknown) {
  if (value == null) return ''
  if (typeof value !== 'string') throw badRequest('accessToken must be text')
  const token = value.trim()
  if (token.length > 4096) throw badRequest('accessToken is too long')
  return token
}

export function resolveEnvBoxSettings(): BoxSettings {
  return {
    accessToken: envValue('BOX_ACCESS_TOKEN'),
    folderId: normalizeFolderId(envValue('BOX_FOLDER_ID') || '0'),
    source: 'env',
  }
}

function readStored(db: Db): BoxSettings | null {
  const row = db.prepare('SELECT access_token, folder_id FROM box_settings WHERE id = 1').get() as StoredRow | undefined
  if (!row) return null
  return {
    accessToken: row.access_token || '',
    folderId: normalizeFolderId(row.folder_id || '0'),
    source: 'runtime',
  }
}

export function bindBoxSettings(db: Db) {
  boundDb = db
  stored = readStored(db)
}

export function getActiveBoxSettings(): BoxSettings {
  const env = resolveEnvBoxSettings()
  if (stored) {
    return {
      accessToken: stored.accessToken || env.accessToken,
      folderId: stored.folderId || env.folderId,
      source: stored.source,
    }
  }
  return env
}

export function boxConfigured() {
  return Boolean(getActiveBoxSettings().accessToken)
}

export function publicBoxSettings(): PublicBoxSettings {
  const active = getActiveBoxSettings()
  return {
    folderId: active.folderId,
    hasAccessToken: Boolean(active.accessToken),
    accessTokenPreview: maskApiKey(active.accessToken),
    source: active.source,
    configured: Boolean(active.accessToken),
  }
}

export function updateBoxSettings(input: BoxSettingsUpdate): PublicBoxSettings {
  if (!boundDb) throw badRequest('Box settings are not ready')
  const current = getActiveBoxSettings()
  const incoming = parseToken(input.accessToken)
  const clear = input.clearAccessToken === true
  const accessToken = clear ? '' : incoming || stored?.accessToken || ''
  const folderRaw = input.folderId == null ? undefined : typeof input.folderId === 'string' ? input.folderId : null
  if (folderRaw === null) throw badRequest('folderId must be text')
  const folderId = folderRaw === undefined ? current.folderId : normalizeFolderId(folderRaw)

  boundDb
    .prepare(
      `INSERT INTO box_settings (id, access_token, folder_id, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         access_token = excluded.access_token,
         folder_id = excluded.folder_id,
         updated_at = excluded.updated_at`,
    )
    .run(accessToken || null, folderId, nowIso())

  stored = { accessToken, folderId, source: 'runtime' }
  return publicBoxSettings()
}

export function resetBoxSettingsForTests() {
  boundDb = null
  stored = null
}
