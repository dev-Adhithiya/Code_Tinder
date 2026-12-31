import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, installProviderFetch, resetProviderMocks, startTestServer, stopTestServer } from './helpers.ts'
import { resetBoxSettingsForTests } from '../src/box/settings.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'

let server: Server
let base: string
const originalToken = process.env.BOX_ACCESS_TOKEN
const originalFolder = process.env.BOX_FOLDER_ID
const originalPineconeKey = process.env.PINECONE_API_KEY
const originalPineconeHost = process.env.PINECONE_HOST
const originalFetch = globalThis.fetch

beforeEach(async () => {
  delete process.env.BOX_ACCESS_TOKEN
  delete process.env.BOX_FOLDER_ID
  enablePineconeEnv()
  resetBoxSettingsForTests()
  resetPineconeSettingsForTests()
  resetProviderMocks()
  installProviderFetch(originalFetch)
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  if (originalToken === undefined) delete process.env.BOX_ACCESS_TOKEN
  else process.env.BOX_ACCESS_TOKEN = originalToken
  if (originalFolder === undefined) delete process.env.BOX_FOLDER_ID
  else process.env.BOX_FOLDER_ID = originalFolder
  if (originalPineconeKey === undefined) delete process.env.PINECONE_API_KEY
  else process.env.PINECONE_API_KEY = originalPineconeKey
  if (originalPineconeHost === undefined) delete process.env.PINECONE_HOST
  else process.env.PINECONE_HOST = originalPineconeHost
  resetBoxSettingsForTests()
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client) {
  const res = await client.post('/api/auth/register', { email: 'box@example.com', password: 'password1', name: 'Box' })
  expect(res.status).toBe(200)
}

describe('runtime Box settings', () => {
  it('requires authentication and stores a masked Box connection', async () => {
    expect((await new Client(base).get('/api/settings/box')).status).toBe(401)

    const user = new Client(base)
    await register(user)
    const empty = await user.get('/api/settings/box')
    expect(empty.status).toBe(200)
    expect(empty.data.configured).toBe(false)
    expect(empty.data.folderId).toBe('0')

    const saved = await user.put('/api/settings/box', {
      accessToken: 'box-local-test-token',
      folderId: '42',
    })
    expect(saved.status).toBe(200)
    expect(saved.data.configured).toBe(true)
    expect(saved.data.folderId).toBe('42')
    expect(saved.data.hasAccessToken).toBe(true)
    expect(saved.data.accessTokenPreview).toBeTruthy()
    expect(JSON.stringify(saved.data)).not.toContain('box-local-test-token')
    expect(saved.data.accessToken).toBeUndefined()

    const health = await user.get('/api/health')
    expect(health.data.box).toBe('configured')
    expect(JSON.stringify(health.data)).not.toContain('box-local-test-token')
  })

  it('tests the saved Box token and uploads a submitted implementation', async () => {
    const user = new Client(base)
    await register(user)
    await user.put('/api/settings/box', { accessToken: 'box-local-test-token', folderId: '0' })

    const currentFetch = globalThis.fetch
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (url === 'https://api.box.com/2.0/users/me') {
        expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer box-local-test-token')
        return new Response(JSON.stringify({ id: '1', name: 'Ada Box', login: 'ada@example.com' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'https://upload.box.com/api/2.0/files/content') {
        expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer box-local-test-token')
        return new Response(JSON.stringify({ entries: [{ id: '99', name: 'code-tinder-1-alive.js' }] }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        })
      }
      return currentFetch(input, init)
    }

    const tested = await user.post('/api/settings/box/test', {})
    expect(tested.status).toBe(200)
    expect(tested.data.account.name).toBe('Ada Box')

    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      description: 'Explore this helper',
      language: 'javascript',
      sourceCode: 'console.log("alive")\n',
      sourceFilename: 'alive.js',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    const implementationId = generated.data.candidates[0].id
    const stored = await user.post('/api/box/files', { implementationId })
    expect(stored.status).toBe(200)
    expect(stored.data.file.url).toBe('https://app.box.com/file/99')
  })
})
