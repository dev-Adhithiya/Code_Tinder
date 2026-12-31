export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    ...init,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = data?.error || {}
    throw new ApiError(res.status, err.code || 'ERROR', err.message || 'Request failed')
  }
  return data as T
}

const readCache = new Map<string, { value: unknown; expiresAt: number }>()
const inflight = new Map<string, Promise<unknown>>()

const TTL = {
  health: 30_000,
  settings: 60_000,
  memory: 60_000,
  repoConn: 120_000,
  issues: 180_000,
  repoList: 300_000,
  issue: 300_000,
  files: 300_000,
}

function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>, force = false): Promise<T> {
  if (!force) {
    const hit = readCache.get(key)
    if (hit && hit.expiresAt > Date.now()) return Promise.resolve(hit.value as T)
    const pending = inflight.get(key)
    if (pending) return pending as Promise<T>
  }
  const promise = loader()
    .then((value) => {
      readCache.set(key, { value, expiresAt: Date.now() + ttlMs })
      return value
    })
    .finally(() => {
      inflight.delete(key)
    })
  inflight.set(key, promise)
  return promise
}

export function invalidateApiCache(prefix?: string) {
  if (!prefix) {
    readCache.clear()
    inflight.clear()
    return
  }
  for (const key of readCache.keys()) {
    if (key.startsWith(prefix)) readCache.delete(key)
  }
}

function invalidateRepoCache(provider: string) {
  invalidateApiCache(`repo:${provider}:`)
  invalidateApiCache('repos:all')
}

export const api = {
  invalidateCache: invalidateApiCache,
  health: (force = false) =>
    cached('health', TTL.health, () =>
      request<{
        ok: boolean
        status?: 'ready' | 'degraded'
        db?: 'ok' | 'error'
        phase: number
        generation: 'configured' | 'unconfigured'
        provider: string | null
        providerName: string | null
        model: string | null
        llm?: {
          mode: 'configured' | 'unconfigured'
          usingDefault?: boolean
          provider: string | null
          providerName: string | null
          model: string | null
        }
        execution: 'sprite-remote' | 'unconfigured'
        memory: 'pinecone' | 'unconfigured'
        box: 'configured' | 'unconfigured'
      }>('/api/health'),
      force,
    ),
  llmSettings: (force = false) => cached('settings:llm', TTL.settings, () => request<LlmSettingsView>('/api/settings/llm'), force),
  saveLlmSettings: (body: LlmSettingsUpdate) =>
    request<LlmSettingsView>('/api/settings/llm', { method: 'PUT', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache('settings:llm')
      invalidateApiCache('health')
      return res
    }),
  testLlmSettings: () => request<LlmTestResult>('/api/settings/llm/test', { method: 'POST', body: '{}' }),
  me: () => request<{ user: AuthUser; preferences: Preferences }>('/api/auth/me'),
  register: (body: { email: string; password: string; name: string }) =>
    request<{ user: AuthUser }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache()
      return res
    }),
  login: (body: { email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache()
      return res
    }),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }).then((res) => {
      invalidateApiCache()
      return res
    }),
  bootstrap: () => request<Bootstrap>('/api/bootstrap'),
  updateMe: (body: Partial<Preferences> & { name?: string }) =>
    request<{ user: AuthUser; preferences: Preferences }>('/api/me', { method: 'PATCH', body: JSON.stringify(body) }),
  reset: () =>
    request<Bootstrap>('/api/me/reset', { method: 'POST', body: '{}' }).then((res) => {
      invalidateApiCache()
      return res
    }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/me/password', { method: 'POST', body: JSON.stringify(body) }),
  deleteAccount: (password: string) =>
    request<{ ok: boolean }>('/api/me/delete', { method: 'POST', body: JSON.stringify({ password }) }).then((res) => {
      invalidateApiCache()
      return res
    }),
  createChallenge: (body: unknown) => request<{ id: string }>('/api/challenges', { method: 'POST', body: JSON.stringify(body) }),
  updateChallenge: (id: string, body: unknown) => request(`/api/challenges/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  createSession: (challengeId: string) => request<import('../lib/types').Session>('/api/sessions', { method: 'POST', body: JSON.stringify({ challengeId }) }),
  getSession: (id: string) => request<import('../lib/types').Session>(`/api/sessions/${id}`),
  patchSession: (id: string, body: unknown) => request<import('../lib/types').Session>(`/api/sessions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  improve: (id: string, prompt: string) => request<import('../lib/types').Session>(`/api/sessions/${id}/improve`, { method: 'POST', body: JSON.stringify({ prompt }) }),
  sessionContext: (id: string) => request<import('../lib/types').Session>(`/api/sessions/${id}/context`, { method: 'POST', body: '{}' }),
  sessionChat: (id: string, content: string) =>
    request<import('../lib/types').Session>(`/api/sessions/${id}/chat`, { method: 'POST', body: JSON.stringify({ content }) }),
  generate: (id: string, roundIndex: number) =>
    request<{ candidates: import('../lib/types').Candidate[]; source: 'generated' | 'submitted' }>(`/api/sessions/${id}/generate`, {
      method: 'POST',
      body: JSON.stringify({ roundIndex }),
    }),
  decide: (sessionId: string, round: number, implementationId: string, decision: string) =>
    request<import('../lib/types').Session>(`/api/sessions/${sessionId}/rounds/${round}/decisions/${implementationId}`, {
      method: 'PUT',
      body: JSON.stringify({ decision }),
    }),
  startValidation: (sessionId: string, round: number, ids: string[]) =>
    request(`/api/sessions/${sessionId}/rounds/${round}/validate`, { method: 'POST', body: JSON.stringify({ ids }) }),
  executeValidation: (implementationId: string) =>
    request<{ validation: import('../lib/types').ExecutionValidation; implementation: import('../lib/types').Candidate; report: import('../lib/types').ValidationReport }>(
      `/api/implementations/${implementationId}/validations`,
      { method: 'POST', body: '{}' },
    ),
  validations: (implementationId: string) =>
    request<{ validations: import('../lib/types').ExecutionValidation[] }>(`/api/implementations/${implementationId}/validations`),
  save: (implementationId: string, via: 'swipe' | 'details') =>
    request('/api/saved', { method: 'POST', body: JSON.stringify({ implementationId, via }) }),
  unsave: (implementationId: string) => request(`/api/saved/${implementationId}`, { method: 'DELETE' }),
  versions: (implementationId: string) =>
    request<{ versions: ImplementationVersion[] }>(`/api/implementations/${implementationId}/versions`),
  updateImplementation: (implementationId: string, code: string) =>
    request<{ implementation: import('../lib/types').Candidate; versions: ImplementationVersion[] }>(`/api/implementations/${implementationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ code }),
    }),
  restore: (implementationId: string, version: number) =>
    request<{ implementation: import('../lib/types').Candidate; versions: ImplementationVersion[] }>(`/api/implementations/${implementationId}/restore`, {
      method: 'POST',
      body: JSON.stringify({ version }),
    }),
  ship: (
    sessionId: string,
    candidateId: string,
    shipment: unknown,
    provider?: string,
    extras?: { createNew?: boolean; repo?: string; repoName?: string },
  ) =>
    request<import('../lib/types').Session>(`/api/sessions/${sessionId}/ship`, {
      method: 'POST',
      body: JSON.stringify({ candidateId, shipment, provider, ...extras }),
    }),
  repos: (force = false) =>
    cached('repos:all', TTL.repoConn, () => request<{ connections: Array<RepoConnectionView | null> }>('/api/repos'), force),
  repo: (provider: string, force = false) =>
    cached(`repo:${provider}:conn`, TTL.repoConn, () => request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`), force),
  saveRepoToken: (provider: string, body: { token?: string; clearToken?: boolean }) =>
    request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`, { method: 'PUT', body: JSON.stringify(body) }).then((res) => {
      invalidateRepoCache(provider)
      return res
    }),
  connectAccount: (provider: string, body: { token?: string; clearToken?: boolean }) =>
    request<{ connection: RepoConnectionView | null; account: string }>(`/api/repos/${provider}/account`, {
      method: 'POST',
      body: JSON.stringify(body),
    }).then((res) => {
      invalidateRepoCache(provider)
      return res
    }),
  saveRepoConnection: (provider: string, body: { repo: string; token?: string }) =>
    request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`, { method: 'PUT', body: JSON.stringify(body) }).then((res) => {
      invalidateRepoCache(provider)
      return res
    }),
  connectRepo: (provider: string, body: { repo: string; token?: string }) =>
    request<{ connection: RepoConnectionView | null; repo: ConnectedRepoView }>(`/api/repos/${provider}/connect`, { method: 'POST', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache(`repo:${provider}:conn`)
      invalidateApiCache('repos:all')
      return res
    }),
  lookupRepo: (provider: string, repo: string) =>
    request<{ repo: ConnectedRepoView }>(`/api/repos/${provider}/lookup`, { method: 'POST', body: JSON.stringify({ repo }) }),
  listRepos: (provider: string, force = false) =>
    cached(`repo:${provider}:list`, TTL.repoList, () => request<{ repos: ConnectedRepoView[] }>(`/api/repos/${provider}/list`), force),
  repoFiles: (provider: string, repo?: string, force = false) =>
    cached(
      `repo:${provider}:files:${repo ?? ''}`,
      TTL.files,
      () => request<{ repo: ConnectedRepoView; files: RepoFileView[] }>(`/api/repos/${provider}/files${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`),
      force,
    ),
  repoIssues: (provider: string, repo?: string, force = false) =>
    cached(
      `repo:${provider}:issues:${repo ?? ''}`,
      TTL.issues,
      () => request<{ repo: ConnectedRepoView; connection: RepoConnectionView | null; issues: RepoIssueView[] }>(`/api/repos/${provider}/issues${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`),
      force,
    ),
  repoIssue: (provider: string, repo: string, number: number, force = false) =>
    cached(
      `repo:${provider}:issue:${repo}#${number}`,
      TTL.issue,
      () =>
        request<{ repo: ConnectedRepoView; connection: RepoConnectionView | null; issue: RepoIssueView }>(
          `/api/repos/${provider}/issue?repo=${encodeURIComponent(repo)}&number=${encodeURIComponent(String(number))}`,
        ),
      force,
    ),
  disconnectRepo: (provider: string) =>
    request<{ ok: boolean; provider: string }>(`/api/repos/${provider}`, { method: 'DELETE' }).then((res) => {
      invalidateRepoCache(provider)
      return res
    }),
  repoConnections: (force = false) =>
    cached('repos:all', TTL.repoConn, () => request<{ connections: Array<RepoConnectionView | null> }>('/api/repos'), force),
  pushRepoFile: (provider: string, body: { path: string; content: string; message: string; branch?: string }) =>
    request<{ push: { provider: string; fullName: string; branch: string; url: string; path: string } }>(`/api/repos/${provider}/push`, {
      method: 'POST',
      body: JSON.stringify(body),
    }).then((res) => {
      invalidateApiCache(`repo:${provider}:files:`)
      return res
    }),
  achievements: (achievements: Record<string, string>) =>
    request('/api/achievements', { method: 'PUT', body: JSON.stringify({ achievements }) }),
  spriteSettings: (force = false) =>
    cached('settings:sprite', TTL.settings, () => request<SpriteSettingsView>('/api/settings/sprite'), force),
  saveSpriteSettings: (body: SpriteSettingsUpdate) =>
    request<SpriteSettingsView>('/api/settings/sprite', { method: 'PUT', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache('settings:sprite')
      invalidateApiCache('health')
      return res
    }),
  testSpriteSettings: () => request<SpriteTestResult>('/api/settings/sprite/test', { method: 'POST', body: '{}' }),
  boxSettings: (force = false) =>
    cached('settings:box', TTL.settings, () => request<BoxSettingsView>('/api/settings/box'), force),
  saveBoxSettings: (body: BoxSettingsUpdate) =>
    request<BoxSettingsView>('/api/settings/box', { method: 'PUT', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache('settings:box')
      invalidateApiCache('health')
      return res
    }),
  testBoxSettings: () => request<BoxTestResult>('/api/settings/box/test', { method: 'POST', body: '{}' }),
  storeInBox: (implementationId: string) =>
    request<{ file: { id: string; name: string; url: string } }>('/api/box/files', { method: 'POST', body: JSON.stringify({ implementationId }) }),
  memoryProfile: (force = false) =>
    cached('memory:profile', TTL.memory, () => request<import('../lib/types').TasteProfile>('/api/memory/profile'), force),
  memoryEntries: (force = false) =>
    cached('memory:entries', TTL.memory, () => request<{ entries: import('../lib/types').TasteMemoryEntry[]; profile: import('../lib/types').TasteProfile }>('/api/memory/entries'), force),
  ingestPr: (body: { title: string; description?: string; diff?: string; code?: string; language?: string; tags?: string[] }) =>
    request<{ entry: import('../lib/types').TasteMemoryEntry; profile: import('../lib/types').TasteProfile }>('/api/memory/ingest-pr', { method: 'POST', body: JSON.stringify(body) }).then((res) => {
      invalidateApiCache('memory:')
      return res
    }),
  deleteMemory: (id: string) =>
    request<{ ok: boolean; id: string }>(`/api/memory/entries/${id}`, { method: 'DELETE' }).then((res) => {
      invalidateApiCache('memory:')
      return res
    }),
  resetMemory: () =>
    request<{ ok: boolean; deleted: number; profile: import('../lib/types').TasteProfile }>('/api/memory/reset', { method: 'DELETE' }).then((res) => {
      invalidateApiCache('memory:')
      return res
    }),
}

export interface AuthUser {
  id: string
  email: string
  name: string
  createdAt: string
}

export interface Preferences {
  name: string
  mascot: boolean
  pokes: number
  connected: Partial<Record<string, string>>
  defaultLanguage: string | null
  defaultStack: string | null
}

export interface Bootstrap {
  user: AuthUser
  preferences: Preferences
  sessions: Record<string, import('../lib/types').Session>
  sessionOrder: string[]
  candidates: Record<string, import('../lib/types').Candidate>
  saved: import('../lib/types').SavedItem[]
  achievements: Record<string, string>
}

export type LlmProtocol = 'responses' | 'chat_completions'
export type LlmProviderId = 'xai' | 'nvidia-nim' | 'gemini' | 'groq' | 'openrouter' | 'cloudflare' | 'zai' | 'custom'

export interface LlmPresetView {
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

export interface DefaultLlmModel {
  id: string
  label: string
}

export interface LlmSettingsView {
  mode: 'default' | 'own'
  usingDefault: boolean
  defaultAvailable: boolean
  defaultModels: DefaultLlmModel[]
  provider: LlmProviderId | 'default'
  providerName: string
  baseUrl: string
  model: string
  protocol: LlmProtocol
  hasApiKey: boolean
  apiKeyPreview: string | null
  sampleCount: 2 | 3 | 4 | 5 | 6 | 'dynamic'
  source: 'runtime' | 'env' | 'default'
  presets: LlmPresetView[]
}

export interface LlmSettingsUpdate {
  mode?: 'default' | 'own'
  provider?: LlmProviderId
  baseUrl?: string
  model?: string
  protocol?: LlmProtocol
  apiKey?: string
  clearApiKey?: boolean
  sampleCount?: 2 | 3 | 4 | 5 | 6 | 'dynamic'
}

export interface LlmTestResult {
  ok: boolean
  status: number
  message: string
  model?: string
  provider?: string
}

export interface SpriteSettingsView {
  hasApiKey: boolean
  apiKeyPreview: string | null
  source: 'runtime' | 'env'
  configured: boolean
  mode: 'sprite-remote' | 'unconfigured'
}

export interface SpriteSettingsUpdate {
  apiKey?: string
  clearApiKey?: boolean
}

export interface SpriteTestResult {
  ok: boolean
  mode: 'sprite-remote'
  verdict: string
  summary: string
}

export interface BoxSettingsView {
  folderId: string
  hasAccessToken: boolean
  accessTokenPreview: string | null
  source: 'runtime' | 'env'
  configured: boolean
}

export interface BoxSettingsUpdate {
  accessToken?: string
  folderId?: string
  clearAccessToken?: boolean
}

export interface BoxTestResult {
  ok: boolean
  account: { id: string; name: string; login: string }
}

export interface RepoConnectionView {
  provider: 'github' | 'gitlab' | 'bitbucket'
  account: string
  fullName: string
  defaultBranch: string
  language: string
  url: string
  hasToken: boolean
  tokenPreview: string | null
}

export interface ConnectedRepoView {
  provider: 'github' | 'gitlab' | 'bitbucket'
  account: string
  fullName: string
  defaultBranch: string
  language: string
  url: string
  private: boolean
}

export interface RepoFileView {
  path: string
  type: 'file' | 'dir'
}

export interface RepoIssueView {
  number: number
  title: string
  body: string
  labels: string[]
  url: string
}

export interface ImplementationVersion {
  id: string
  implementationId: string
  version: number
  code: string
  parentVersion: number | null
  restoredFrom: number | null
  note: string | null
  createdAt: string
}
