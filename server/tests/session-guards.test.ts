import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, installProviderFetch, resetProviderMocks, startTestServer, stopTestServer } from './helpers.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'
import { safeRepoPath } from '../src/repos/provider.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch
const originalPineconeKey = process.env.PINECONE_API_KEY
const originalPineconeHost = process.env.PINECONE_HOST
const originalXai = process.env.XAI_API_KEY

beforeEach(async () => {
  delete process.env.XAI_API_KEY
  enablePineconeEnv()
  resetPineconeSettingsForTests()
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
  if (originalXai === undefined) delete process.env.XAI_API_KEY
  else process.env.XAI_API_KEY = originalXai
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client, email: string) {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name: 'Guard' })
  expect(res.status).toBe(200)
}

describe('session guards', () => {
  it('writes one context brief even if the client asks twice', async () => {
    const user = new Client(base)
    await register(user, 'context-guard@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      description: 'Add a usage note to the helper',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    expect(session.data.stage).toBe('context')

    const [first, second] = await Promise.all([
      user.post(`/api/sessions/${session.data.id}/context`),
      user.post(`/api/sessions/${session.data.id}/context`),
    ])
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(first.data.context.brief).toBeTruthy()
    expect(second.data.context.brief).toBe(first.data.context.brief)
    expect(first.data.messages.filter((message: { role: string }) => message.role === 'assistant')).toHaveLength(1)
    expect(second.data.messages.filter((message: { role: string }) => message.role === 'assistant')).toHaveLength(1)
  })

  it('rejects client-written reports, invalid stages, and foreign validation ids', async () => {
    const user = new Client(base)
    await register(user, 'stage-guard@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      description: 'Keep the helper runnable',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const patched = await user.patch(`/api/sessions/${session.data.id}`, { stage: 'not-a-stage' })
    expect(patched.status).toBe(400)

    const context = await user.post(`/api/sessions/${session.data.id}/context`)
    expect(context.status).toBe(200)

    const reports = await user.post('/api/implementations/missing/reports', {
      outcome: 'SURVIVED',
      tests: [],
    })
    expect(reports.status).toBe(404)

    const validate = await user.post(`/api/sessions/${session.data.id}/rounds/0/validate`, { ids: ['imp_foreign'] })
    expect(validate.status).toBe(400)
  })

  it('rejects unsafe repository paths', () => {
    expect(() => safeRepoPath('../secret.txt')).toThrow(/invalid/i)
    expect(() => safeRepoPath('src/app.ts?raw=1')).toThrow(/invalid/i)
    expect(safeRepoPath('src/app.ts')).toBe('src/app.ts')
  })
})
