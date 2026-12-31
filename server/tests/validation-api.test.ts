import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, enableSpriteEnv, installProviderFetch, resetProviderMocks, saveUserSpriteKey, startTestServer, stopTestServer } from './helpers.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'
import { resetSpriteSettingsForTests } from '../src/execution/settings.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch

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
  delete process.env.PINECONE_API_KEY
  delete process.env.PINECONE_HOST
  delete process.env.SPRITE_API_URL
  resetPineconeSettingsForTests()
  resetSpriteSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client, email: string) {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name: 'Val' })
  expect(res.status).toBe(200)
  if (process.env.SPRITE_API_URL) await saveUserSpriteKey(client)
}

async function seedImplementation(client: Client, code: string, filename: string, language: string) {
  const challenge = await client.post('/api/challenges', {
    kind: 'code',
    title: 'Runnable helper',
    description: 'Explore this helper implementation for validation',
    language,
    sourceCode: code,
    sourceFilename: filename,
  })
  const session = await client.post('/api/sessions', { challengeId: challenge.data.id })
  const generated = await client.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
  expect(generated.status).toBe(200)
  expect(generated.data.candidates.length).toBeGreaterThanOrEqual(1)
  const submitted = generated.data.candidates.find((c: { origin: string }) => c.origin === 'user')
  expect(submitted).toBeTruthy()
  return submitted as { id: string; code: string }
}

describe('execution validation API', () => {
  it('requires authentication', async () => {
    const anon = new Client(base)
    expect((await anon.post('/api/implementations/imp_missing/validations')).status).toBe(401)
    expect((await anon.get('/api/implementations/imp_missing/validations')).status).toBe(401)
  })

  it('persists SURVIVED, BROKE, and UNCLEAR results and hides them from other users', async () => {
    const owner = new Client(base)
    const other = new Client(base)
    await register(owner, 'owner-val@example.com')
    await register(other, 'other-val@example.com')

    const survivedImpl = await seedImplementation(owner, 'console.log("alive")\n', 'alive.js', 'javascript')
    const survived = await owner.post(`/api/implementations/${survivedImpl.id}/validations`)
    expect(survived.status).toBe(200)
    expect(survived.data.validation.verdict).toBe('SURVIVED')
    expect(survived.data.validation.mode).toBe('sprite-remote')
    expect(survived.data.implementation.latestValidation.verdict).toBe('SURVIVED')
    expect(survived.data.report.simulated).toBe(false)

    const listed = await owner.get(`/api/implementations/${survivedImpl.id}/validations`)
    expect(listed.status).toBe(200)
    expect(listed.data.validations).toHaveLength(1)
    expect(listed.data.validations[0].summary).toBeTruthy()

    const broken = await owner.patch(`/api/implementations/${survivedImpl.id}`, { code: 'function {' })
    expect(broken.status).toBe(200)
    const broke = await owner.post(`/api/implementations/${survivedImpl.id}/validations`)
    expect(broke.data.validation.verdict).toBe('BROKE')

    const unclearImpl = await seedImplementation(owner, '<main><h1>Hello</h1></main>', 'index.html', 'javascript')
    const unclear = await owner.post(`/api/implementations/${unclearImpl.id}/validations`)
    expect(unclear.data.validation.verdict).toBe('UNCLEAR')

    expect((await other.get(`/api/implementations/${survivedImpl.id}/validations`)).status).toBe(404)
    expect((await other.post(`/api/implementations/${survivedImpl.id}/validations`)).status).toBe(404)

    const fetched = await owner.get(`/api/implementations/${survivedImpl.id}`)
    expect(fetched.data.latestValidation.verdict).toBe('BROKE')
  })

  it('enforces a timeout as BROKE', async () => {
    process.env.SPRITE_TIMEOUT_MS = '300'
    const owner = new Client(base)
    await register(owner, 'timeout-val@example.com')
    const impl = await seedImplementation(owner, 'while (true) {}', 'loop.js', 'javascript')
    const result = await owner.post(`/api/implementations/${impl.id}/validations`)
    expect(result.status).toBe(200)
    expect(result.data.validation.verdict).toBe('BROKE')
    expect(result.data.validation.summary).toMatch(/timed out/i)
    delete process.env.SPRITE_TIMEOUT_MS
  })

  it('returns the Sprite configuration error when no Sprite URL is saved', async () => {
    delete process.env.SPRITE_API_URL
    resetSpriteSettingsForTests()
    await stopTestServer(server)
    const started = await startTestServer()
    server = started.server
    base = started.base
    const owner = new Client(base)
    await register(owner, 'nosprite@example.com')
    const impl = await seedImplementation(owner, 'console.log("alive")\n', 'alive.js', 'javascript')
    const result = await owner.post(`/api/implementations/${impl.id}/validations`)
    expect(result.status).toBe(503)
    expect(result.data.error.code).toBe('SPRITE_NOT_CONFIGURED')
  })
})
