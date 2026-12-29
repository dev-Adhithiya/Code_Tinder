import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, startTestServer, stopTestServer } from './helpers.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch
const originalKey = process.env.XAI_API_KEY

beforeEach(async () => {
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  if (originalKey === undefined) delete process.env.XAI_API_KEY
  else process.env.XAI_API_KEY = originalKey
  await stopTestServer(server)
})

function mockGrok(handler: (body: { text?: { format?: { name?: string } } }) => unknown) {
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    if (!url.includes('/responses')) return originalFetch(input, init)
    const body = JSON.parse(String(init?.body || '{}'))
    const payload = handler(body)
    if (payload instanceof Response) return payload
    return new Response(JSON.stringify({ output_text: JSON.stringify(payload) }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
}

async function register(client: Client) {
  const res = await client.post('/api/auth/register', { email: 'grok@example.com', password: 'password1', name: 'Grok' })
  expect(res.status).toBe(200)
}

describe('grok bot generation', () => {
  it('reports unconfigured generation when no API key is configured', async () => {
    delete process.env.XAI_API_KEY
    const health = await new Client(base).get('/api/health')
    expect(health.data.generation).toBe('unconfigured')
  })

  it('returns 503 instead of fixtures when generation is requested without a key', async () => {
    delete process.env.XAI_API_KEY
    const user = new Client(base)
    await register(user)
    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      description: 'A tiny countdown timer component',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(503)
    expect(generated.data.error.code).toBe('GROK_UNAVAILABLE')
  })

  it('persists Grok bot implementations and does not label them as fixtures', async () => {
    process.env.XAI_API_KEY = 'test-key'
    mockGrok((body) => {
      if (body.text?.format?.name === 'approach_plan') {
        const prompt = JSON.stringify(body)
        const keys = prompt.includes('exactly 6')
          ? ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta']
          : ['alpha', 'beta', 'gamma', 'delta', 'epsilon']
        return {
          approaches: keys.map((key) => ({
            key,
            title: `Approach ${key}`,
            family: key,
            summary: `${key} summary`,
            difference: `${key} is different`,
            filename: `${key}.ts`,
            tags: [key],
          })),
        }
      }
      return {
        code: 'export function generated() { return true }\n',
        strengths: ['Clear'],
        tradeoffs: ['Short'],
        stats: [{ label: 'Lines', value: '1' }],
      }
    })

    const user = new Client(base)
    await register(user)
    const health = await user.get('/api/health')
    expect(health.data.generation).toBe('grok')

    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      title: 'Timer',
      description: 'A tiny countdown timer component',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    expect(generated.data.fixture).toBe(false)
    expect(generated.data.source).toBe('grok')
    expect(generated.data.candidates.length).toBeGreaterThanOrEqual(5)
    expect(generated.data.candidates.length).toBeLessThanOrEqual(6)
    expect(generated.data.candidates.every((c: { origin: string; code: string }) => c.origin === 'generated' && c.code.includes('generated'))).toBe(true)

    const again = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(again.data.candidates).toHaveLength(generated.data.candidates.length)
    expect(again.data.source).toBe('grok')
  })

  it('leaves the round empty when Grok fails', async () => {
    process.env.XAI_API_KEY = 'test-key'
    mockGrok(() => new Response(JSON.stringify({ error: { message: 'upstream down' } }), { status: 500 }))

    const user = new Client(base)
    await register(user)
    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      description: 'A tiny countdown timer component',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(502)
    const fresh = await user.get(`/api/sessions/${session.data.id}`)
    expect(fresh.data.rounds[0].candidateIds).toEqual([])
    expect(fresh.data.rounds[0].status).toBe('generating')
  })
})
