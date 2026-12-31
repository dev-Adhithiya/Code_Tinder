import { createServer, type Server } from 'node:http'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import { cosineSimilarity } from '../src/memory/embed.ts'

export const TEST_PINECONE_HOST = 'taste-index.svc.pinecone.io'
export const TEST_SPRITE_URL = 'https://sprite.test/v1'

type StoredVector = { id: string; values: number[]; metadata: Record<string, unknown> }

const pineconeVectors = new Map<string, StoredVector>()

export async function startTestServer() {
  const db = openDb(':memory:')
  const server = createServer(createApp(db))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('no port')
  const base = `http://127.0.0.1:${address.port}`
  return { db, server, base }
}

export async function stopTestServer(server: Server) {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
}

export function enablePineconeEnv() {
  process.env.PINECONE_API_KEY = process.env.PINECONE_API_KEY || 'pc-test-key'
  process.env.PINECONE_HOST = process.env.PINECONE_HOST || TEST_PINECONE_HOST
}

export function enableSpriteEnv() {
  process.env.SPRITE_API_URL = process.env.SPRITE_API_URL || TEST_SPRITE_URL
  process.env.SPRITE_API_KEY = process.env.SPRITE_API_KEY || 'sprite-test-key'
}

export async function saveUserSpriteKey(client: Client, apiKey = 'sprite-test-key') {
  const saved = await client.put('/api/settings/sprite', { apiKey })
  if (saved.status !== 200) throw new Error(`sprite key save failed: ${saved.status}`)
}

export async function saveOwnXaiKey(client: Client) {
  const saved = await client.put('/api/settings/llm', {
    mode: 'own',
    provider: 'xai',
    baseUrl: 'https://api.grok.com/v1',
    model: 'grok-4.7',
    protocol: 'responses',
    apiKey: process.env.XAI_API_KEY || 'test-key',
  })
  if (saved.status !== 200) throw new Error(`llm key save failed: ${saved.status}`)
}

export function resetProviderMocks() {
  pineconeVectors.clear()
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
}

function pineconeHost() {
  return (process.env.PINECONE_HOST || TEST_PINECONE_HOST).replace(/^https?:\/\//, '')
}

function matchesFilter(metadata: Record<string, unknown>, filter: Record<string, unknown> | undefined) {
  if (!filter) return true
  for (const [key, raw] of Object.entries(filter)) {
    const expected = raw && typeof raw === 'object' && '$eq' in (raw as Record<string, unknown>) ? (raw as { $eq: unknown }).$eq : raw
    if (String(metadata[key] ?? '') !== String(expected ?? '')) return false
  }
  return true
}

function spriteVerdict(code: string, filename: string) {
  const name = filename.toLowerCase()
  if (name.endsWith('.html') || name.endsWith('.tsx') || name.endsWith('.jsx') || /<main[\s>]|<!doctype html>/i.test(code)) {
    return { verdict: 'UNCLEAR', stdout: '', stderr: '', exitCode: null, timedOut: false, summary: 'HTML/CSS markup is not an executable snippet.' }
  }
  if (/while\s*\(\s*true\s*\)/.test(code)) {
    return { verdict: 'BROKE', stdout: '', stderr: 'timed out', exitCode: null, timedOut: true, summary: 'Execution timed out.' }
  }
  if (/function\s*\{/.test(code) || /assert\.equal\(1,\s*2\)/.test(code)) {
    return { verdict: 'BROKE', stdout: '', stderr: 'SyntaxError or assertion failed', exitCode: 1, timedOut: false, summary: 'The snippet failed.' }
  }
  return { verdict: 'SURVIVED', stdout: code.includes('py-ok') ? 'py-ok' : code.includes('remote') ? 'remote-ok' : 'ok', stderr: '', exitCode: 0, timedOut: false, summary: 'The snippet ran cleanly.' }
}

export async function handleProviderRequest(input: RequestInfo | URL, init?: RequestInit): Promise<Response | null> {
  const url = String(input)
  const host = pineconeHost()
  if (host && url.includes(host)) {
    const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>
    if (url.endsWith('/vectors/upsert')) {
      const vectors = Array.isArray(body.vectors) ? (body.vectors as StoredVector[]) : []
      for (const vector of vectors) pineconeVectors.set(vector.id, vector)
      return json({ upsertedCount: vectors.length })
    }
    if (url.endsWith('/query')) {
      const query = Array.isArray(body.vector) ? (body.vector as number[]) : []
      const filter = body.filter && typeof body.filter === 'object' ? (body.filter as Record<string, unknown>) : undefined
      const topK = Number(body.topK || 8)
      const matches = [...pineconeVectors.values()]
        .filter((item) => matchesFilter(item.metadata || {}, filter))
        .map((item) => ({ id: item.id, score: cosineSimilarity(query, item.values || []), metadata: item.metadata }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
      return json({ matches })
    }
    if (url.endsWith('/vectors/delete')) {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : []
      if (ids.length) ids.forEach((id) => pineconeVectors.delete(id))
      const filter = body.filter && typeof body.filter === 'object' ? (body.filter as Record<string, unknown>) : undefined
      if (filter) {
        for (const [id, item] of pineconeVectors) {
          if (matchesFilter(item.metadata || {}, filter)) pineconeVectors.delete(id)
        }
      }
      return json({ deleted: ids.length })
    }
    return json({ message: 'unknown pinecone path' }, 404)
  }

  const sprite = process.env.SPRITE_API_URL || ''
  if (sprite && url.startsWith(sprite.replace(/\/+$/, ''))) {
    const body = JSON.parse(String(init?.body || '{}')) as { code?: string; filename?: string }
    const result = spriteVerdict(String(body.code || ''), String(body.filename || ''))
    return json({ ...result, durationMs: 12 })
  }
  return null
}

export function installProviderFetch(originalFetch: typeof fetch) {
  globalThis.fetch = async (input, init) => {
    const handled = await handleProviderRequest(input, init)
    if (handled) return handled
    return originalFetch(input, init)
  }
}

export class Client {
  cookie = ''
  constructor(private base: string) {}

  async req(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (this.cookie) headers.set('Cookie', this.cookie)
    const res = await fetch(this.base + path, { ...init, headers })
    const set = res.headers.getSetCookie?.() ?? []
    for (const c of set) {
      const pair = c.split(';')[0]
      if (pair.startsWith('ct_session=')) this.cookie = pair
    }
    const data = await res.json().catch(() => ({}))
    return { status: res.status, data, res }
  }

  get(path: string) {
    return this.req(path)
  }
  post(path: string, body?: unknown) {
    return this.req(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
  }
  patch(path: string, body?: unknown) {
    return this.req(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) })
  }
  put(path: string, body?: unknown) {
    return this.req(path, { method: 'PUT', body: JSON.stringify(body ?? {}) })
  }
  delete(path: string) {
    return this.req(path, { method: 'DELETE' })
  }
}
