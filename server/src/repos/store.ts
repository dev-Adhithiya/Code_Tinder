import type { Db } from '../db.ts'
import { badRequest } from '../errors.ts'
import { isRepoProvider, type RepoProvider } from './provider.ts'

let db: Db | null = null

export function bindRepoConnections(next: Db) {
  db = next
}

function database() {
  if (!db) throw new Error('Repository connections are not bound')
  return db
}

export interface StoredConnection {
  provider: RepoProvider
  account: string
  fullName: string
  defaultBranch: string
  language: string
  url: string
  hasToken: boolean
  token: string | null
}

function mask(token: string | null) {
  if (!token) return null
  return token.length <= 4 ? '••••' : `••••${token.slice(-4)}`
}

export function publicConnection(row: StoredConnection | null) {
  if (!row) return null
  return {
    provider: row.provider,
    account: row.account,
    fullName: row.fullName,
    defaultBranch: row.defaultBranch,
    language: row.language,
    url: row.url,
    hasToken: row.hasToken,
    tokenPreview: mask(row.token),
  }
}

export function getConnection(userId: string, provider: RepoProvider): StoredConnection | null {
  const row = database()
    .prepare('SELECT provider, account, full_name, default_branch, language, url, token FROM repo_connections WHERE user_id = ? AND provider = ?')
    .get(userId, provider) as
    | { provider: string; account: string; full_name: string; default_branch: string; language: string; url: string; token: string | null }
    | undefined
  if (!row || !isRepoProvider(row.provider)) return null
  return {
    provider: row.provider,
    account: row.account || '',
    fullName: row.full_name || '',
    defaultBranch: row.default_branch || 'main',
    language: row.language || 'Unknown',
    url: row.url || '',
    hasToken: Boolean(row.token),
    token: row.token,
  }
}

export function listConnections(userId: string) {
  return (['github', 'gitlab', 'bitbucket'] as RepoProvider[]).map((provider) => publicConnection(getConnection(userId, provider)))
}

export function saveConnection(
  userId: string,
  input: {
    provider: RepoProvider
    account: string
    fullName: string
    defaultBranch: string
    language: string
    url: string
    token?: string | null
    keepToken?: boolean
  },
) {
  const current = getConnection(userId, input.provider)
  const token = input.token ? input.token : input.keepToken === false ? null : current?.token || null
  if (token && token.length > 500) throw badRequest('Access token is too long')
  database()
    .prepare(
      `INSERT INTO repo_connections (user_id, provider, account, full_name, default_branch, language, url, token, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, provider) DO UPDATE SET
         account = excluded.account,
         full_name = excluded.full_name,
         default_branch = excluded.default_branch,
         language = excluded.language,
         url = excluded.url,
         token = excluded.token,
         updated_at = excluded.updated_at`,
    )
    .run(userId, input.provider, input.account, input.fullName, input.defaultBranch, input.language, input.url, token, new Date().toISOString())
  return publicConnection(getConnection(userId, input.provider))
}

export function deleteConnection(userId: string, provider: RepoProvider) {
  database().prepare('DELETE FROM repo_connections WHERE user_id = ? AND provider = ?').run(userId, provider)
  return { ok: true, provider }
}

export function saveProviderToken(userId: string, provider: RepoProvider, token: string | null) {
  const current = getConnection(userId, provider)
  return saveConnection(userId, {
    provider,
    account: current?.account || '',
    fullName: current?.fullName || '',
    defaultBranch: current?.defaultBranch || 'main',
    language: current?.language || 'Unknown',
    url: current?.url || '',
    token,
    keepToken: false,
  })
}
