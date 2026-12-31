import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, handleProviderRequest, installProviderFetch, resetProviderMocks, saveOwnXaiKey, startTestServer, stopTestServer } from './helpers.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch
const originalKey = process.env.XAI_API_KEY

beforeEach(async () => {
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
  if (originalKey === undefined) delete process.env.XAI_API_KEY
  else process.env.XAI_API_KEY = originalKey
  delete process.env.PINECONE_API_KEY
  delete process.env.PINECONE_HOST
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

function mockGrok(handler: (body: { text?: { format?: { name?: string } } }) => unknown) {
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    const handled = await handleProviderRequest(input, init)
    if (handled) return handled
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

  it('persists Grok bot implementations and does not label them as fixtures', async () => {
    process.env.XAI_API_KEY = 'test-key'
    const calls: string[] = []
    mockGrok((body) => {
      const name = body.text?.format?.name || 'unknown'
      calls.push(name)
      if (name === 'approach_plan') {
        const keys = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta']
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
      if (name === 'sample_code') return { code: 'export function generated() { return true }\n' }
      if (name === 'sample_review') {
        return {
          strengths: ['Clear'],
          tradeoffs: ['Short'],
          stats: [{ label: 'Lines', value: '1' }],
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
    await saveOwnXaiKey(user)
    const health = await user.get('/api/health')
    expect(health.data.generation).toBe('configured')

    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      title: 'Timer',
      description: 'A tiny countdown timer component',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    expect(generated.data.source).toBe('generated')
    expect(generated.data.candidates.length).toBe(3)
    expect(generated.data.candidates.every((c: { origin: string; code: string; codeStage: string }) => c.origin === 'generated' && c.codeStage === 'sample' && c.code.includes('generated'))).toBe(true)
    expect(calls.filter((name) => name === 'approach_plan')).toHaveLength(1)
    expect(calls.filter((name) => name === 'sample_code')).toHaveLength(generated.data.candidates.length)
    expect(calls.filter((name) => name === 'sample_review')).toHaveLength(generated.data.candidates.length)

    const liked = generated.data.candidates[0]
    const afterLike = await user.put(`/api/sessions/${session.data.id}/rounds/0/decisions/${liked.id}`, { decision: 'like' })
    expect(afterLike.status).toBe(200)
    const implementations = await user.get(`/api/sessions/${session.data.id}/implementations`)
    const expanded = implementations.data.implementations.find((c: { id: string }) => c.id === liked.id)
    expect(expanded.codeStage).toBe('full')

    const again = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(again.data.candidates).toHaveLength(generated.data.candidates.length)
    expect(again.data.source).toBe('generated')
  })

  it('leaves the round empty when Grok fails', async () => {
    process.env.XAI_API_KEY = 'test-key'
    mockGrok(() => new Response(JSON.stringify({ error: { message: 'upstream down' } }), { status: 500 }))

    const user = new Client(base)
    await register(user)
    await saveOwnXaiKey(user)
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
