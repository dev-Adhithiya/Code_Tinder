import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, startTestServer, stopTestServer } from './helpers.ts'
import { resetSpriteSettingsForTests } from '../src/execution/settings.ts'

let server: Server
let base: string
const originalUrl = process.env.SPRITE_API_URL
const originalKey = process.env.SPRITE_API_KEY
const originalFetch = globalThis.fetch

beforeEach(async () => {
  delete process.env.SPRITE_API_URL
  delete process.env.SPRITE_API_KEY
  resetSpriteSettingsForTests()
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  if (originalUrl === undefined) delete process.env.SPRITE_API_URL
  else process.env.SPRITE_API_URL = originalUrl
  if (originalKey === undefined) delete process.env.SPRITE_API_KEY
  else process.env.SPRITE_API_KEY = originalKey
  resetSpriteSettingsForTests()
  await stopTestServer(server)
})

async function register(client: Client) {
  const res = await client.post('/api/auth/register', { email: 'sprite@example.com', password: 'password1', name: 'Sprite' })
  expect(res.status).toBe(200)
}

describe('runtime Sprite settings', () => {
  it('requires authentication and stores a masked Sprite connection', async () => {
    expect((await new Client(base).get('/api/settings/sprite')).status).toBe(401)

    const user = new Client(base)
    await register(user)
    const empty = await user.get('/api/settings/sprite')
    expect(empty.status).toBe(200)
    expect(empty.data.configured).toBe(false)
    expect(empty.data.mode).toBe('local-sandbox')

    const saved = await user.put('/api/settings/sprite', {
      apiUrl: 'https://sprite.example/v1/',
      apiKey: 'sprite-local-test-key',
    })
    expect(saved.status).toBe(200)
    expect(saved.data.apiUrl).toBe('https://sprite.example/v1')
    expect(saved.data.configured).toBe(true)
    expect(saved.data.mode).toBe('sprite-remote')
    expect(saved.data.hasApiKey).toBe(true)
    expect(saved.data.apiKeyPreview).toBeTruthy()
    expect(JSON.stringify(saved.data)).not.toContain('sprite-local-test-key')
    expect(saved.data.apiKey).toBeUndefined()

    const health = await user.get('/api/health')
    expect(health.data.execution).toBe('sprite-remote')
    expect(JSON.stringify(health.data)).not.toContain('sprite-local-test-key')
  })

  it('tests the saved Sprite URL and does not use the local sandbox', async () => {
    const user = new Client(base)
    await register(user)
    await user.put('/api/settings/sprite', { apiUrl: 'https://sprite.example/v1', apiKey: 'sprite-local-test-key' })

    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('sprite.example')) return originalFetch(input, init)
      expect(url).toBe('https://sprite.example/v1/execute')
      const headers = new Headers(init?.headers)
      expect(headers.get('Authorization')).toBe('Bearer sprite-local-test-key')
      return new Response(JSON.stringify({ stdout: 'sprite-ok', stderr: '', exitCode: 0, durationMs: 8 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }

    const tested = await user.post('/api/settings/sprite/test')
    expect(tested.status).toBe(200)
    expect(tested.data.ok).toBe(true)
    expect(tested.data.mode).toBe('sprite-remote')
    expect(tested.data.verdict).toBe('SURVIVED')
  })
})
