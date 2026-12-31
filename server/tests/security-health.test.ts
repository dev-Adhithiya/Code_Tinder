import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, installProviderFetch, resetProviderMocks, startTestServer, stopTestServer } from './helpers.ts'
import { config } from '../src/config.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'

let server: Server
let base: string
const originalLlmKey = process.env.LLM_API_KEY
const originalXaiKey = process.env.XAI_API_KEY
const originalPineconeKey = process.env.PINECONE_API_KEY
const originalPineconeHost = process.env.PINECONE_HOST
const originalFetch = globalThis.fetch

beforeEach(async () => {
  delete process.env.LLM_API_KEY
  delete process.env.XAI_API_KEY
  delete process.env.PINECONE_API_KEY
  delete process.env.PINECONE_HOST
  resetPineconeSettingsForTests()
  resetProviderMocks()
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  if (originalLlmKey === undefined) delete process.env.LLM_API_KEY
  else process.env.LLM_API_KEY = originalLlmKey
  if (originalXaiKey === undefined) delete process.env.XAI_API_KEY
  else process.env.XAI_API_KEY = originalXaiKey
  if (originalPineconeKey === undefined) delete process.env.PINECONE_API_KEY
  else process.env.PINECONE_API_KEY = originalPineconeKey
  if (originalPineconeHost === undefined) delete process.env.PINECONE_HOST
  else process.env.PINECONE_HOST = originalPineconeHost
  globalThis.fetch = originalFetch
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client, email: string, name = 'Dev') {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name })
  expect(res.status).toBe(200)
  return res.data.user
}

function expectSecurityHeaders(res: Response) {
  expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  expect(res.headers.get('x-frame-options')).toBe('DENY')
  expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
}

describe('security headers and health', () => {
  it('sets security headers on API responses', async () => {
    const health = await new Client(base).get('/api/health')
    expect(health.status).toBe(200)
    expectSecurityHeaders(health.res)

    const missing = await new Client(base).get('/api/does-not-exist')
    expect(missing.status).toBe(404)
    expectSecurityHeaders(missing.res)
  })

  it('returns clean readiness metadata without secrets', async () => {
    process.env.LLM_API_KEY = 'llm-secret-key-abcdef'
    process.env.PINECONE_API_KEY = 'pc-secret-key-123456'
    process.env.PINECONE_HOST = 'taste-example.svc.pinecone.io'

    const health = await new Client(base).get('/api/health')
    expect(health.status).toBe(200)
    expect(health.data.ok).toBe(true)
    expect(health.data.status).toBe('ready')
    expect(health.data.db).toBe('ok')
    expect(health.data.phase).toBe(6)
    expect(health.data.generation).toBe('configured')
    expect(health.data.llm.mode).toBe('configured')
    expect(health.data.provider).toBe('default')
    expect(health.data.model).toBeNull()
    expect(health.data.llm.usingDefault).toBe(true)
    expect(health.data.memory).toBe('pinecone')
    expect(health.data.execution === 'unconfigured' || health.data.execution === 'sprite-remote').toBe(true)

    const raw = JSON.stringify(health.data)
    expect(raw).not.toContain('llm-secret-key-abcdef')
    expect(raw).not.toContain('pc-secret-key-123456')
    expect(raw).not.toContain('apiKey')
    expect(raw.toLowerCase()).not.toContain('stack')
  })

  it('rejects oversized JSON bodies and non-JSON content types', async () => {
    const huge = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com', password: 'x'.repeat(config.jsonLimit + 50) }),
    })
    expect(huge.status).toBe(413)
    const hugeBody = await huge.json()
    expect(hugeBody.error.code).toBe('PAYLOAD_TOO_LARGE')
    expect(JSON.stringify(hugeBody)).not.toMatch(/at\s+\S+\s+\(/)

    const plain = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'email=a@example.com',
    })
    expect(plain.status).toBe(415)
    expect((await plain.json()).error.code).toBe('UNSUPPORTED_MEDIA_TYPE')
  })

  it('returns structured errors without stack traces', async () => {
    const bad = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-json',
    })
    expect(bad.status).toBe(400)
    const body = await bad.json()
    expect(body.error.code).toBe('BAD_REQUEST')
    expect(body.error.message).toBe('Invalid JSON body')
    expect(JSON.stringify(body)).not.toMatch(/SyntaxError|at\s+/)
    expect(body.stack).toBeUndefined()
  })
})

describe('authorization boundaries and masked secrets', () => {
  it('requires authentication for sessions, implementations, validations, memory, and LLM settings', async () => {
    const anon = new Client(base)
    const paths: [string, string][] = [
      ['GET', '/api/sessions'],
      ['GET', '/api/implementations/impl_missing'],
      ['GET', '/api/implementations/impl_missing/validations'],
      ['POST', '/api/implementations/impl_missing/validations'],
      ['GET', '/api/memory/profile'],
      ['GET', '/api/memory/entries'],
      ['POST', '/api/memory/ingest-pr'],
      ['GET', '/api/settings/llm'],
      ['PUT', '/api/settings/llm'],
      ['GET', '/api/settings/pinecone'],
      ['PUT', '/api/settings/pinecone'],
      ['GET', '/api/settings/sprite'],
      ['PUT', '/api/settings/sprite'],
      ['GET', '/api/settings/box'],
      ['PUT', '/api/settings/box'],
      ['POST', '/api/box/files'],
      ['GET', '/api/repos'],
      ['PUT', '/api/repos/github'],
      ['POST', '/api/repos/github/connect'],
      ['GET', '/api/repos/github/issues'],
      ['GET', '/api/repos/github/files'],
    ]
    for (const [method, path] of paths) {
      const res = await anon.req(path, { method, body: method === 'GET' ? undefined : JSON.stringify({}) })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  it('isolates another user from sessions, implementations, validations, and taste memory', async () => {
    enablePineconeEnv()
    resetPineconeSettingsForTests()
    installProviderFetch(originalFetch)
    await stopTestServer(server)
    const started = await startTestServer()
    server = started.server
    base = started.base

    const a = new Client(base)
    const b = new Client(base)
    await register(a, 'sec-a@example.com', 'Ada')
    await register(b, 'sec-b@example.com', 'Bob')

    const challenge = await a.post('/api/challenges', {
      kind: 'code',
      title: 'Clamp helper',
      description: 'Write a clamp helper',
      language: 'javascript',
      sourceCode: 'export function clamp(n, min, max) { return Math.min(max, Math.max(min, n)) }',
    })
    const session = await a.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await a.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    const implId = generated.data.candidates[0].id

    expect((await b.get(`/api/sessions/${session.data.id}`)).status).toBe(404)
    expect((await b.get(`/api/implementations/${implId}`)).status).toBe(404)
    expect((await b.get(`/api/implementations/${implId}/validations`)).status).toBe(404)
    expect((await b.post(`/api/implementations/${implId}/validations`, {})).status).toBe(404)

    const ingested = await a.post('/api/memory/ingest-pr', {
      title: 'Readable clamp',
      description: 'Prefer small readable helpers',
      language: 'javascript',
    })
    expect(ingested.status).toBe(200)
    expect((await b.get('/api/memory/entries')).data.entries).toEqual([])
    expect((await b.delete(`/api/memory/entries/${ingested.data.entry.id}`)).status).toBe(404)
  })

  it('never returns raw LLM or Pinecone API keys', async () => {
    const user = new Client(base)
    await register(user, 'keys@example.com', 'Keyholder')

    const llm = await user.put('/api/settings/llm', {
      mode: 'own',
      provider: 'xai',
      apiKey: 'xai-super-secret-key-9999',
      model: 'grok-4.7',
    })
    expect(llm.status).toBe(200)
    expect(llm.data.hasApiKey).toBe(true)
    expect(llm.data.apiKeyPreview).toBeTruthy()
    expect(JSON.stringify(llm.data)).not.toContain('xai-super-secret-key-9999')
    expect(llm.data.apiKey).toBeUndefined()

    const pinecone = await user.put('/api/settings/pinecone', {
      apiKey: 'pc-super-secret-key-8888',
      host: 'taste-example.svc.pinecone.io',
    })
    expect(pinecone.status).toBe(403)
    const pineconeView = await user.get('/api/settings/pinecone')
    expect(pineconeView.status).toBe(200)
    expect(pineconeView.data.apiKeyPreview).toBeNull()
    expect(JSON.stringify(pineconeView.data)).not.toContain('pc-super-secret-key-8888')
    expect(pineconeView.data.apiKey).toBeUndefined()

    const health = await user.get('/api/health')
    const raw = JSON.stringify(health.data)
    expect(raw).not.toContain('xai-super-secret-key-9999')
    expect(raw).not.toContain('pc-super-secret-key-8888')
  })
})
