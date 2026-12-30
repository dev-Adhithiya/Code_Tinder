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

export const api = {
  health: () =>
    request<{
      ok: boolean
      status?: 'ready' | 'degraded'
      db?: 'ok' | 'error'
      phase: number
      generation: 'grok' | 'unconfigured'
      provider: string | null
      model: string | null
      execution: 'sprite-remote' | 'unconfigured'
      memory: 'pinecone' | 'unconfigured'
    }>('/api/health'),
  llmSettings: () => request<LlmSettingsView>('/api/settings/llm'),
  saveLlmSettings: (body: LlmSettingsUpdate) => request<LlmSettingsView>('/api/settings/llm', { method: 'PUT', body: JSON.stringify(body) }),
  testLlmSettings: () => request<LlmTestResult>('/api/settings/llm/test', { method: 'POST', body: '{}' }),
  me: () => request<{ user: AuthUser; preferences: Preferences }>('/api/auth/me'),
  register: (body: { email: string; password: string; name: string }) =>
    request<{ user: AuthUser }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }),
  bootstrap: () => request<Bootstrap>('/api/bootstrap'),
  updateMe: (body: Partial<Preferences> & { name?: string }) =>
    request<{ user: AuthUser; preferences: Preferences }>('/api/me', { method: 'PATCH', body: JSON.stringify(body) }),
  reset: () => request<Bootstrap>('/api/me/reset', { method: 'POST', body: '{}' }),
  createChallenge: (body: unknown) => request<{ id: string }>('/api/challenges', { method: 'POST', body: JSON.stringify(body) }),
  updateChallenge: (id: string, body: unknown) => request(`/api/challenges/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  createSession: (challengeId: string) => request<import('../lib/types').Session>('/api/sessions', { method: 'POST', body: JSON.stringify({ challengeId }) }),
  getSession: (id: string) => request<import('../lib/types').Session>(`/api/sessions/${id}`),
  patchSession: (id: string, body: unknown) => request<import('../lib/types').Session>(`/api/sessions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  improve: (id: string, prompt: string) => request<import('../lib/types').Session>(`/api/sessions/${id}/improve`, { method: 'POST', body: JSON.stringify({ prompt }) }),
  generate: (id: string, roundIndex: number) =>
    request<{ candidates: import('../lib/types').Candidate[]; fixture: boolean; source: 'grok' | 'submitted' }>(`/api/sessions/${id}/generate`, {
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
  validate: (implementationId: string) =>
    request<import('../lib/types').ValidationReport>(`/api/implementations/${implementationId}/validate`, { method: 'POST', body: '{}' }),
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
  ship: (sessionId: string, candidateId: string, shipment: unknown, provider?: string) =>
    request<import('../lib/types').Session>(`/api/sessions/${sessionId}/ship`, { method: 'POST', body: JSON.stringify({ candidateId, shipment, provider }) }),
  repos: () => request<{ connections: Array<RepoConnectionView | null> }>('/api/repos'),
  repo: (provider: string) => request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`),
  saveRepoToken: (provider: string, body: { token?: string; clearToken?: boolean }) =>
    request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`, { method: 'PUT', body: JSON.stringify(body) }),
  connectAccount: (provider: string, body: { token?: string; clearToken?: boolean }) =>
    request<{ connection: RepoConnectionView | null; account: string }>(`/api/repos/${provider}/account`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  saveRepoConnection: (provider: string, body: { repo: string; token?: string }) =>
    request<{ connection: RepoConnectionView | null }>(`/api/repos/${provider}`, { method: 'PUT', body: JSON.stringify(body) }),
  connectRepo: (provider: string, body: { repo: string; token?: string }) =>
    request<{ connection: RepoConnectionView | null; repo: ConnectedRepoView }>(`/api/repos/${provider}/connect`, { method: 'POST', body: JSON.stringify(body) }),
  lookupRepo: (provider: string, repo: string) =>
    request<{ repo: ConnectedRepoView }>(`/api/repos/${provider}/lookup`, { method: 'POST', body: JSON.stringify({ repo }) }),
  listRepos: (provider: string) => request<{ repos: ConnectedRepoView[] }>(`/api/repos/${provider}/list`),
  repoIssues: (provider: string, repo?: string) =>
    request<{ repo: ConnectedRepoView; connection: RepoConnectionView | null; issues: RepoIssueView[] }>(`/api/repos/${provider}/issues${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`),
  repoIssue: (provider: string, repo: string, number: number) =>
    request<{ repo: ConnectedRepoView; connection: RepoConnectionView | null; issue: RepoIssueView }>(
      `/api/repos/${provider}/issue?repo=${encodeURIComponent(repo)}&number=${encodeURIComponent(String(number))}`,
    ),
  disconnectRepo: (provider: string) => request<{ ok: boolean; provider: string }>(`/api/repos/${provider}`, { method: 'DELETE' }),
  repoConnections: () => request<{ connections: Array<RepoConnectionView | null> }>('/api/repos'),
  pushRepoFile: (provider: string, body: { path: string; content: string; message: string; branch?: string }) =>
    request<{ push: { provider: string; fullName: string; branch: string; url: string; path: string } }>(`/api/repos/${provider}/push`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  achievements: (achievements: Record<string, string>) =>
    request('/api/achievements', { method: 'PUT', body: JSON.stringify({ achievements }) }),
  pineconeSettings: () => request<PineconeSettingsView>('/api/settings/pinecone'),
  savePineconeSettings: (body: PineconeSettingsUpdate) => request<PineconeSettingsView>('/api/settings/pinecone', { method: 'PUT', body: JSON.stringify(body) }),
  spriteSettings: () => request<SpriteSettingsView>('/api/settings/sprite'),
  saveSpriteSettings: (body: SpriteSettingsUpdate) => request<SpriteSettingsView>('/api/settings/sprite', { method: 'PUT', body: JSON.stringify(body) }),
  testSpriteSettings: () => request<SpriteTestResult>('/api/settings/sprite/test', { method: 'POST', body: '{}' }),
  memoryProfile: () => request<import('../lib/types').TasteProfile>('/api/memory/profile'),
  memoryEntries: () => request<{ entries: import('../lib/types').TasteMemoryEntry[]; profile: import('../lib/types').TasteProfile }>('/api/memory/entries'),
  ingestPr: (body: { title: string; description?: string; diff?: string; code?: string; language?: string; tags?: string[] }) =>
    request<{ entry: import('../lib/types').TasteMemoryEntry; profile: import('../lib/types').TasteProfile }>('/api/memory/ingest-pr', { method: 'POST', body: JSON.stringify(body) }),
  deleteMemory: (id: string) => request<{ ok: boolean; id: string }>(`/api/memory/entries/${id}`, { method: 'DELETE' }),
  resetMemory: () => request<{ ok: boolean; deleted: number; profile: import('../lib/types').TasteProfile }>('/api/memory/reset', { method: 'DELETE' }),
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

export interface LlmSettingsView {
  provider: LlmProviderId
  providerName: string
  baseUrl: string
  model: string
  protocol: LlmProtocol
  hasApiKey: boolean
  apiKeyPreview: string | null
  source: 'runtime' | 'env'
  presets: LlmPresetView[]
}

export interface LlmSettingsUpdate {
  provider?: LlmProviderId
  baseUrl?: string
  model?: string
  protocol?: LlmProtocol
  apiKey?: string
  clearApiKey?: boolean
}

export interface LlmTestResult {
  ok: boolean
  status: number
  message: string
  model?: string
  provider?: string
}

export interface PineconeSettingsView {
  hasApiKey: boolean
  apiKeyPreview: string | null
  host: string
  indexName: string
  namespace: string
  source: 'runtime' | 'env'
  backendMode: 'pinecone' | 'unconfigured'
  configured: boolean
}

export interface PineconeSettingsUpdate {
  apiKey?: string
  clearApiKey?: boolean
  host?: string
  indexName?: string
  namespace?: string
}

export interface SpriteSettingsView {
  apiUrl: string
  hasApiKey: boolean
  apiKeyPreview: string | null
  source: 'runtime' | 'env'
  configured: boolean
  mode: 'sprite-remote' | 'unconfigured'
}

export interface SpriteSettingsUpdate {
  apiUrl?: string
  apiKey?: string
  clearApiKey?: boolean
}

export interface SpriteTestResult {
  ok: boolean
  mode: 'sprite-remote'
  verdict: string
  summary: string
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
