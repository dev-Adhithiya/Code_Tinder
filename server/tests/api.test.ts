import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, installLlmMock, restoreFetch, startTestServer, stopTestServer } from './helpers.ts'

let server: Server
let base: string

const originalKey = process.env.XAI_API_KEY

beforeEach(async () => {
  installLlmMock()
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  restoreFetch()
  if (originalKey === undefined) delete process.env.XAI_API_KEY
  else process.env.XAI_API_KEY = originalKey
  await stopTestServer(server)
})

async function register(client: Client, email: string, name = 'Dev') {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name })
  expect(res.status).toBe(200)
  return res.data.user
}

describe('auth and isolation', () => {
  it('registers, persists a session cookie, and rejects anonymous access', async () => {
    const anon = new Client(base)
    expect((await anon.get('/api/bootstrap')).status).toBe(401)

    const a = new Client(base)
    await register(a, 'a@example.com', 'Ada')
    const me = await a.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.data.user.email).toBe('a@example.com')

    const bad = await a.post('/api/auth/login', { email: 'a@example.com', password: 'wrong-password' })
    expect(bad.status).toBe(401)
  })

  it('isolates challenges and sessions between users', async () => {
    const a = new Client(base)
    const b = new Client(base)
    await register(a, 'ada@example.com', 'Ada')
    await register(b, 'bob@example.com', 'Bob')

    const challenge = await a.post('/api/challenges', {
      kind: 'project',
      title: 'Habit tracker',
      description: 'A landing page for a habit tracker app',
      language: 'typescript',
    })
    expect(challenge.status).toBe(200)
    const session = await a.post('/api/sessions', { challengeId: challenge.data.id })
    expect(session.status).toBe(200)

    expect((await b.get(`/api/challenges/${challenge.data.id}`)).status).toBe(404)
    expect((await b.get(`/api/sessions/${session.data.id}`)).status).toBe(404)
    expect((await b.get('/api/sessions')).data.sessions).toEqual([])
  })
})

describe('phase 2 journey', () => {
  it('persists challenge, session, decisions, saves, versions, pause and resume', async () => {
    const user = new Client(base)
    await register(user, 'journey@example.com', 'Journey')

    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      title: 'Habit tracker',
      description: 'A landing page for a habit tracker app',
      language: 'typescript',
      stack: 'React',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const sessionId = session.data.id

    const generated = await user.post(`/api/sessions/${sessionId}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    expect(generated.data.fixture).toBe(false)
    expect(generated.data.source).toBe('grok')
    expect(generated.data.candidates.length).toBeGreaterThanOrEqual(5)
    expect(generated.data.candidates.length).toBeLessThanOrEqual(6)
    expect(generated.data.candidates.every((c: { origin: string }) => c.origin === 'generated')).toBe(true)

    const first = generated.data.candidates[0]
    const second = generated.data.candidates[1]
    await user.put(`/api/sessions/${sessionId}/rounds/0/decisions/${first.id}`, { decision: 'like' })
    const afterSave = await user.put(`/api/sessions/${sessionId}/rounds/0/decisions/${second.id}`, { decision: 'save' })
    expect(afterSave.data.rounds[0].decisions[second.id]).toBe('save')

    const saved = await user.get('/api/saved')
    expect(saved.data.saved.some((s: { candidateId: string }) => s.candidateId === second.id)).toBe(true)
    expect(saved.data.saved[0].session.challenge.title).toBeTruthy()

    const updated = await user.put(`/api/sessions/${sessionId}/rounds/0/decisions/${first.id}`, { decision: 'reject' })
    expect(updated.data.rounds[0].decisions[first.id]).toBe('reject')
    const history = await user.get(`/api/sessions/${sessionId}/decisions`)
    const firstHistory = history.data.decisions.find((d: { implementationId: string }) => d.implementationId === first.id)
    expect(firstHistory.history.length).toBeGreaterThan(1)

    const versions = await user.get(`/api/implementations/${first.id}/versions`)
    expect(versions.data.versions).toHaveLength(1)
    expect(versions.data.versions[0].code).toBe(first.code)

    await user.patch(`/api/sessions/${sessionId}`, { status: 'paused', stage: 'review' })
    const paused = await user.get(`/api/sessions/${sessionId}`)
    expect(paused.data.status).toBe('paused')

    const resumed = await user.patch(`/api/sessions/${sessionId}`, { status: 'active' })
    expect(resumed.data.status).toBe('active')
    expect(resumed.data.rounds[0].decisions[first.id]).toBe('reject')
    expect(resumed.data.rounds[0].candidateIds).toContain(first.id)

    const boot = await user.get('/api/bootstrap')
    expect(boot.data.sessionOrder).toContain(sessionId)
    expect(boot.data.saved.length).toBeGreaterThan(0)
  })

  it('stores submitted code and keeps restore history', async () => {
    const user = new Client(base)
    await register(user, 'code@example.com')
    const source = 'export function add(a: number, b: number) { return a + b }'
    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      title: 'Add helper',
      description: 'Explore this add helper implementation',
      language: 'typescript',
      sourceCode: source,
      sourceFilename: 'add.ts',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    const submitted = generated.data.candidates.find((c: { origin: string }) => c.origin === 'user')
    expect(submitted.code).toBe(source)

    const edited = `${source}\n// snapshot`
    const savedEdit = await user.patch(`/api/implementations/${submitted.id}`, { code: edited })
    expect(savedEdit.data.implementation.code).toBe(edited)
    expect(savedEdit.data.versions).toHaveLength(2)

    const restored = await user.post(`/api/implementations/${submitted.id}/restore`, { version: 1 })
    expect(restored.data.implementation.code).toBe(source)
    expect(restored.data.versions).toHaveLength(3)
    expect(restored.data.versions[2].restoredFrom).toBe(1)

    const versions = await user.get(`/api/implementations/${submitted.id}/versions`)
    expect(versions.data.versions[0].code).toBe(source)
    expect(versions.data.versions[1].code).toBe(edited)
  })

  it('records execution validation reports from a real sandbox run', async () => {
    const user = new Client(base)
    await register(user, 'val@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      title: 'Alive helper',
      description: 'Explore this helper implementation',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    const submitted = generated.data.candidates.find((c: { origin: string }) => c.origin === 'user')
    await user.post(`/api/sessions/${session.data.id}/rounds/0/validate`, { ids: [submitted.id] })
    const report = await user.post(`/api/implementations/${submitted.id}/validate`)
    expect(report.status).toBe(200)
    expect(report.data.simulated).toBe(false)
    expect(report.data.environment).toMatch(/sandbox|sprite/i)
    const fresh = await user.get(`/api/sessions/${session.data.id}`)
    expect(fresh.data.rounds[0].reports[submitted.id].simulated).toBe(false)
  })

  it('refuses generation when no LLM key is configured', async () => {
    restoreFetch()
    delete process.env.XAI_API_KEY
    const user = new Client(base)
    await register(user, 'nokey@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      description: 'A landing page for a habit tracker app',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(503)
    expect(generated.data.error.message).toMatch(/API key/i)
  })

  it('clears the session cookie on logout', async () => {
    const user = new Client(base)
    await register(user, 'logout@example.com')
    expect((await user.get('/api/auth/me')).status).toBe(200)
    const loggedOut = await user.post('/api/auth/logout')
    expect(loggedOut.status).toBe(200)
    const cookie = loggedOut.res.headers.getSetCookie?.().join(';') ?? ''
    expect(cookie).toMatch(/ct_session=/)
    expect(cookie).toMatch(/Max-Age=0/)
    user.cookie = ''
    expect((await user.get('/api/auth/me')).status).toBe(401)
  })
})
