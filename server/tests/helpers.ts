import { createServer, type Server } from 'node:http'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'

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

const originalFetch = globalThis.fetch

export function installLlmMock() {
  process.env.XAI_API_KEY = process.env.XAI_API_KEY || 'test-key'
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    if (!url.includes('/responses') && !url.includes('/chat/completions')) return originalFetch(input, init)
    const raw = String(init?.body || '{}')
    const plan = raw.includes('approach_plan')
    const keys = raw.includes('exactly 6') ? ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'] : ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta']
    const payload = plan
      ? {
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
      : {
          code: 'export function generated() { return true }\n',
          strengths: ['Clear'],
          tradeoffs: ['Short'],
          stats: [{ label: 'Lines', value: '1' }],
        }
    if (url.includes('/chat/completions')) {
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    return new Response(JSON.stringify({ output_text: JSON.stringify(payload) }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
}

export function restoreFetch() {
  globalThis.fetch = originalFetch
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
