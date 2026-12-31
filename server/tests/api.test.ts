import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, enableSpriteEnv, installProviderFetch, resetProviderMocks, saveUserSpriteKey, startTestServer, stopTestServer } from './helpers.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'
import { resetSpriteSettingsForTests } from '../src/execution/settings.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch
const originalPineconeKey = process.env.PINECONE_API_KEY
const originalPineconeHost = process.env.PINECONE_HOST
const originalSprite = process.env.SPRITE_API_URL

beforeEach(async () => {
  enablePineconeEnv()
  enableSpriteEnv()
  resetPineconeSettingsForTests()
  resetSpriteSettingsForTests()
  resetProviderMocks()
  installProviderFetch(originalFetch)
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  if (originalPineconeKey === undefined) delete process.env.PINECONE_API_KEY
  else process.env.PINECONE_API_KEY = originalPineconeKey
  if (originalPineconeHost === undefined) delete process.env.PINECONE_HOST
  else process.env.PINECONE_HOST = originalPineconeHost
  if (originalSprite === undefined) delete process.env.SPRITE_API_URL
  else process.env.SPRITE_API_URL = originalSprite
  resetPineconeSettingsForTests()
  resetSpriteSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client, email: string, name = 'Dev') {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name })
  expect(res.status).toBe(200)
  if (process.env.SPRITE_API_URL) await saveUserSpriteKey(client)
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

  it('changes a password, signs out other sessions, and deletes the account', async () => {
    const user = new Client(base)
    const other = new Client(base)
    await register(user, 'lifecycle@example.com', 'Life')
    const login = await other.post('/api/auth/login', { email: 'lifecycle@example.com', password: 'password1' })
    expect(login.status).toBe(200)
    expect((await other.get('/api/bootstrap')).status).toBe(200)

    const wrong = await user.post('/api/me/password', { currentPassword: 'nope-nope', newPassword: 'password2' })
    expect(wrong.status).toBe(401)

    const changed = await user.post('/api/me/password', { currentPassword: 'password1', newPassword: 'password2' })
    expect(changed.status).toBe(200)
    expect((await user.get('/api/bootstrap')).status).toBe(200)
    expect((await other.get('/api/bootstrap')).status).toBe(401)

    const oldLogin = await new Client(base).post('/api/auth/login', { email: 'lifecycle@example.com', password: 'password1' })
    expect(oldLogin.status).toBe(401)
    const fresh = new Client(base)
    expect((await fresh.post('/api/auth/login', { email: 'lifecycle@example.com', password: 'password2' })).status).toBe(200)

    const denied = await fresh.post('/api/me/delete', { password: 'password1' })
    expect(denied.status).toBe(401)
    const deleted = await fresh.post('/api/me/delete', { password: 'password2' })
    expect(deleted.status).toBe(200)
    expect((await fresh.get('/api/bootstrap')).status).toBe(401)
    expect((await new Client(base).post('/api/auth/login', { email: 'lifecycle@example.com', password: 'password2' })).status).toBe(401)
  })
})

describe('phase 2 journey', () => {
  it('persists challenge, session, decisions, saves, versions, pause and resume', async () => {
    const user = new Client(base)
    await register(user, 'journey@example.com', 'Journey')

    const source = 'export function add(a: number, b: number) { return a + b }'
    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      title: 'Add helper',
      description: 'Explore this add helper implementation',
      language: 'typescript',
      stack: 'React',
      sourceCode: source,
      sourceFilename: 'add.ts',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const sessionId = session.data.id

    const generated = await user.post(`/api/sessions/${sessionId}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    expect(generated.data.source).toBe('submitted')
    expect(generated.data.candidates).toHaveLength(1)
    expect(generated.data.candidates[0].origin).toBe('user')
    expect(generated.data.candidates[0].code).toBe(source)

    const first = generated.data.candidates[0]
    await user.put(`/api/sessions/${sessionId}/rounds/0/decisions/${first.id}`, { decision: 'like' })
    const afterSave = await user.put(`/api/sessions/${sessionId}/rounds/0/decisions/${first.id}`, { decision: 'save' })
    expect(afterSave.data.rounds[0].decisions[first.id]).toBe('save')

    const saved = await user.get('/api/saved')
    expect(saved.data.saved.some((s: { candidateId: string }) => s.candidateId === first.id)).toBe(true)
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

  it('refuses project generation when no LLM key is configured and still runs Sprite validation', async () => {
    const user = new Client(base)
    await register(user, 'val@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      description: 'A landing page for a habit tracker app',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(503)
    expect(generated.data.error.code).toBe('LLM_NOT_CONFIGURED')

    const codeChallenge = await user.post('/api/challenges', {
      kind: 'code',
      description: 'Explore this runnable helper implementation',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const codeSession = await user.post('/api/sessions', { challengeId: codeChallenge.data.id })
    const codeGenerated = await user.post(`/api/sessions/${codeSession.data.id}/generate`, { roundIndex: 0 })
    const id = codeGenerated.data.candidates[0].id
    const executed = await user.post(`/api/implementations/${id}/validations`)
    expect(executed.status).toBe(200)
    expect(executed.data.report.simulated).toBe(false)
    expect(executed.data.validation.mode).toBe('sprite-remote')
    expect(executed.data.validation.verdict).toBe('SURVIVED')
  })

  it('returns the real provider error when Pinecone or Sprite is not configured', async () => {
    delete process.env.PINECONE_API_KEY
    delete process.env.PINECONE_HOST
    delete process.env.SPRITE_API_URL
    resetPineconeSettingsForTests()
    resetSpriteSettingsForTests()
    await stopTestServer(server)
    const started = await startTestServer()
    server = started.server
    base = started.base

    const user = new Client(base)
    await register(user, 'unconfigured@example.com')
    const ingested = await user.post('/api/memory/ingest-pr', {
      title: 'Needs Pinecone',
      description: 'Taste memory must use Pinecone',
      code: 'export function ok() { return true }',
      language: 'typescript',
    })
    expect(ingested.status).toBe(503)
    expect(ingested.data.error.code).toBe('PINECONE_NOT_CONFIGURED')

    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      description: 'Explore this runnable helper implementation',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(503)
    expect(generated.data.error.code).toBe('PINECONE_NOT_CONFIGURED')

    const reset = await user.delete('/api/memory/reset')
    expect(reset.status).toBe(200)
    expect(reset.data.ok).toBe(true)
  })
})
