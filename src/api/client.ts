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
  health: () => request<{ ok: boolean; phase: number; generation: 'grok' | 'fixture' }>('/api/health'),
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
    request<{ candidates: import('../lib/types').Candidate[]; fixture: boolean; source: 'grok' | 'fixture' }>(`/api/sessions/${id}/generate`, {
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
  ship: (sessionId: string, candidateId: string, shipment: unknown) =>
    request(`/api/sessions/${sessionId}/ship`, { method: 'POST', body: JSON.stringify({ candidateId, shipment }) }),
  achievements: (achievements: Record<string, string>) =>
    request('/api/achievements', { method: 'PUT', body: JSON.stringify({ achievements }) }),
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
