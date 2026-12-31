import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, enablePineconeEnv, handleProviderRequest, installProviderFetch, resetProviderMocks, startTestServer, stopTestServer } from './helpers.ts'
import { saveConnection } from '../src/repos/store.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch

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
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client, email: string) {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name: 'Dev' })
  expect(res.status).toBe(200)
}

async function submittedSession(client: Client) {
  const source = 'export function add(a: number, b: number) { return a + b }\n'
  const challenge = await client.post('/api/challenges', {
    kind: 'code',
    title: 'Add helper',
    description: 'Explore this add helper implementation',
    language: 'typescript',
    sourceCode: source,
    sourceFilename: 'add.ts',
  })
  const session = await client.post('/api/sessions', { challengeId: challenge.data.id })
  const generated = await client.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
  expect(generated.status).toBe(200)
  return { sessionId: session.data.id as string, candidate: generated.data.candidates[0], source }
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function mockProviderFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; method: string; headers: Headers; body: string }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.startsWith(base) || url.startsWith('http://127.0.0.1')) return originalFetch(input, init)
    const pinecone = await handleProviderRequest(input, init)
    if (pinecone) return pinecone
    calls.push({
      url,
      method: String(init?.method || 'GET').toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : '',
    })
    return handler(url, init)
  }) as typeof fetch
  return calls
}

describe('repository ship pipeline', () => {
  it('refuses project generation when no LLM key is saved', async () => {
    const user = new Client(base)
    await register(user, 'nollm@example.com')
    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      description: 'A landing page for a habit tracker app',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(503)
    expect(generated.data.error.code).toBe('LLM_NOT_CONFIGURED')
    expect(generated.data.candidates).toBeUndefined()
  })

  it('keeps download shipping available without a provider push', async () => {
    const user = new Client(base)
    await register(user, 'zip@example.com')
    const { sessionId, candidate } = await submittedSession(user)
    const shipped = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      shipment: { kind: 'zip', label: candidate.filename, url: '' },
    })
    expect(shipped.status).toBe(200)
    expect(shipped.data.shipped.kind).toBe('zip')
    expect(shipped.data.status).toBe('completed')
  })

  it('fails a repository push with a real error when no token is saved', async () => {
    const user = new Client(base)
    await register(user, 'notoken@example.com')
    const { sessionId, candidate } = await submittedSession(user)
    const calls = mockProviderFetch(() => {
      throw new Error('provider HTTP should not run without a saved token')
    })

    const missing = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      provider: 'github',
      shipment: { kind: 'repo', label: 'github', url: 'https://example.invalid/fake' },
    })
    expect(missing.status).toBe(400)
    expect(missing.data.error.message).toMatch(/GitHub is not connected|GitHub access token is not saved/)
    expect(calls).toEqual([])

    const session = await user.get(`/api/sessions/${sessionId}`)
    expect(session.data.shipped).toBeUndefined()
    expect(session.data.status).toBe('active')

    const forged = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      shipment: { kind: 'repo', label: 'github', url: 'https://github.com/acme/app/blob/main/add.ts' },
    })
    expect(forged.status).toBe(400)
    expect((await user.get(`/api/sessions/${sessionId}`)).data.shipped).toBeUndefined()
  })

  it('fails a repository push when a connection has no saved token', async () => {
    const user = new Client(base)
    await register(user, 'emptytoken@example.com')
    const boot = await user.get('/api/bootstrap')
    saveConnection(boot.data.user.id, {
      provider: 'gitlab',
      account: 'acme',
      fullName: 'acme/app',
      defaultBranch: 'main',
      language: 'TypeScript',
      url: 'https://gitlab.com/acme/app',
      token: null,
    })
    const { sessionId, candidate } = await submittedSession(user)
    const calls = mockProviderFetch(() => {
      throw new Error('provider HTTP should not run without a saved token')
    })
    const missing = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      provider: 'gitlab',
      shipment: { kind: 'repo', label: 'gitlab', url: '' },
    })
    expect(missing.status).toBe(400)
    expect(missing.data.error.message).toBe('GitLab access token is not saved')
    expect(calls).toEqual([])
    expect((await user.get(`/api/sessions/${sessionId}`)).data.shipped).toBeUndefined()
  })

  it('pushes through the real GitHub provider module and records the returned URL', async () => {
    const user = new Client(base)
    await register(user, 'github@example.com')
    const boot = await user.get('/api/bootstrap')
    saveConnection(boot.data.user.id, {
      provider: 'github',
      account: 'acme',
      fullName: 'acme/app',
      defaultBranch: 'main',
      language: 'TypeScript',
      url: 'https://github.com/acme/app',
      token: 'ghp_test_token',
    })
    const { sessionId, candidate, source } = await submittedSession(user)
    const pushedUrl = 'https://github.com/acme/app/blob/codetinder/ship-1/add.ts'
    const calls = mockProviderFetch((url, init) => {
      if (url.includes('/contents/add.ts') && (!init?.method || init.method === 'GET')) return jsonResponse(404, { message: 'Not Found' })
      if (url.includes('/git/ref/heads/main')) return jsonResponse(200, { object: { sha: 'base-sha' } })
      if (url.includes('/git/ref/heads/')) return jsonResponse(404, { message: 'Not Found' })
      if (url.endsWith('/git/refs') && init?.method === 'POST') return jsonResponse(201, { ref: 'refs/heads/codetinder' })
      if (url.endsWith('/contents/add.ts') && init?.method === 'PUT') {
        return jsonResponse(200, { content: { html_url: pushedUrl } })
      }
      return jsonResponse(500, { message: `unexpected ${init?.method || 'GET'} ${url}` })
    })

    const shipped = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      provider: 'github',
      shipment: { kind: 'repo', label: 'ignored', url: 'https://example.invalid/fake' },
    })
    expect(shipped.status).toBe(200)
    expect(shipped.data.shipped.kind).toBe('repo')
    expect(shipped.data.shipped.url).toBe(pushedUrl)
    expect(shipped.data.shipped.branch).toMatch(/^codetinder\/ship-1-/)
    expect(shipped.data.shipped.url).not.toContain('example.invalid')

    const put = calls.find((call) => call.method === 'PUT' && call.url.includes('/repos/acme/app/contents/add.ts'))
    expect(put).toBeTruthy()
    expect(put?.headers.get('Authorization')).toBe('Bearer ghp_test_token')
    const payload = JSON.parse(put!.body) as { content: string; branch: string }
    expect(Buffer.from(payload.content, 'base64').toString('utf8')).toBe(source)
    expect(payload.branch).toBe(shipped.data.shipped.branch)
    expect(calls.some((call) => call.url.startsWith('https://api.github.com/'))).toBe(true)
  })

  it('pushes through the real GitLab and Bitbucket provider modules', async () => {
    const user = new Client(base)
    await register(user, 'others@example.com')
    const boot = await user.get('/api/bootstrap')
    saveConnection(boot.data.user.id, {
      provider: 'gitlab',
      account: 'acme',
      fullName: 'acme/app',
      defaultBranch: 'main',
      language: 'Unknown',
      url: 'https://gitlab.com/acme/app',
      token: 'glpat-test',
    })
    saveConnection(boot.data.user.id, {
      provider: 'bitbucket',
      account: 'acme',
      fullName: 'acme/app',
      defaultBranch: 'main',
      language: 'Unknown',
      url: 'https://bitbucket.org/acme/app',
      token: 'bb-test',
    })

    const gitlabSession = await submittedSession(user)
    const gitlabCalls = mockProviderFetch((url, init) => {
      if (url.includes('/repository/files/') && (!init?.method || init.method === 'GET')) return jsonResponse(404, { message: '404 File Not Found' })
      if (url.includes('/repository/commits') && init?.method === 'POST') return jsonResponse(201, { id: 'abc' })
      return jsonResponse(500, { message: `unexpected ${url}` })
    })
    const gitlabShip = await user.post(`/api/sessions/${gitlabSession.sessionId}/ship`, {
      candidateId: gitlabSession.candidate.id,
      provider: 'gitlab',
      shipment: { kind: 'repo', label: 'gitlab', url: '' },
    })
    expect(gitlabShip.status).toBe(200)
    expect(gitlabShip.data.shipped.url).toMatch(/^https:\/\/gitlab\.com\/acme\/app\/-\/blob\//)
    expect(gitlabCalls.some((call) => call.method === 'POST' && call.url.includes('/repository/commits'))).toBe(true)
    expect(gitlabCalls.find((call) => call.method === 'POST')?.headers.get('PRIVATE-TOKEN')).toBe('glpat-test')

    const bitbucketSession = await submittedSession(user)
    const bitbucketCalls = mockProviderFetch((url, init) => {
      if (url.includes('/src') && init?.method === 'POST') return new Response('', { status: 201 })
      return jsonResponse(500, { message: `unexpected ${url}` })
    })
    const bitbucketShip = await user.post(`/api/sessions/${bitbucketSession.sessionId}/ship`, {
      candidateId: bitbucketSession.candidate.id,
      provider: 'bitbucket',
      shipment: { kind: 'repo', label: 'bitbucket', url: '' },
    })
    expect(bitbucketShip.status).toBe(200)
    expect(bitbucketShip.data.shipped.url).toMatch(/^https:\/\/bitbucket\.org\/acme\/app\/src\//)
    expect(bitbucketCalls.some((call) => call.method === 'POST' && call.url.includes('/2.0/repositories/acme/app/src'))).toBe(true)
    expect(bitbucketCalls[0]?.headers.get('Authorization')).toBe('Bearer bb-test')
  })

  it('creates a new repository and pushes without saving the repository first', async () => {
    const user = new Client(base)
    await register(user, 'create-repo@example.com')
    const boot = await user.get('/api/bootstrap')
    saveConnection(boot.data.user.id, {
      provider: 'github',
      account: 'acme',
      fullName: '',
      defaultBranch: 'main',
      language: 'Unknown',
      url: '',
      token: 'ghp_test_token',
    })
    const { sessionId, candidate } = await submittedSession(user)
    const pushedUrl = 'https://github.com/acme/add-helper/blob/codetinder/ship-1/add.ts'
    const calls = mockProviderFetch((url, init) => {
      if (url === 'https://api.github.com/user/repos' && init?.method === 'POST') {
        return jsonResponse(201, {
          full_name: 'acme/add-helper',
          html_url: 'https://github.com/acme/add-helper',
          default_branch: 'main',
          owner: { login: 'acme' },
        })
      }
      if (url.includes('/contents/add.ts') && (!init?.method || init.method === 'GET')) return jsonResponse(404, { message: 'Not Found' })
      if (url.includes('/git/ref/heads/main')) return jsonResponse(200, { object: { sha: 'base-sha' } })
      if (url.includes('/git/ref/heads/')) return jsonResponse(404, { message: 'Not Found' })
      if (url.endsWith('/git/refs') && init?.method === 'POST') return jsonResponse(201, { ref: 'refs/heads/codetinder' })
      if (url.endsWith('/contents/add.ts') && init?.method === 'PUT') {
        return jsonResponse(200, { content: { html_url: pushedUrl } })
      }
      return jsonResponse(500, { message: `unexpected ${init?.method || 'GET'} ${url}` })
    })

    const shipped = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      provider: 'github',
      createNew: true,
      repoName: 'Add helper',
      shipment: { kind: 'repo', label: 'github', url: '' },
    })
    expect(shipped.status).toBe(200)
    expect(shipped.data.shipped.url).toBe(pushedUrl)
    const created = calls.find((call) => call.method === 'POST' && call.url === 'https://api.github.com/user/repos')
    expect(created).toBeTruthy()
    expect(JSON.parse(created!.body).name).toBe('add-helper')
    expect(calls.some((call) => call.method === 'PUT' && call.url.includes('/repos/acme/add-helper/contents/add.ts'))).toBe(true)
    const connection = await user.get('/api/repos/github')
    expect(connection.data.connection.fullName).toBe('acme/add-helper')
  })

  it('does not record a shipment when the provider API rejects the push', async () => {
    const user = new Client(base)
    await register(user, 'denied@example.com')
    const boot = await user.get('/api/bootstrap')
    saveConnection(boot.data.user.id, {
      provider: 'github',
      account: 'acme',
      fullName: 'acme/app',
      defaultBranch: 'main',
      language: 'TypeScript',
      url: 'https://github.com/acme/app',
      token: 'ghp_bad',
    })
    const { sessionId, candidate } = await submittedSession(user)
    mockProviderFetch((url, init) => {
      if (url.includes('/contents/add.ts') && (!init?.method || init.method === 'GET')) return jsonResponse(404, { message: 'Not Found' })
      if (url.includes('/git/ref/heads/main')) return jsonResponse(200, { object: { sha: 'base-sha' } })
      if (url.includes('/git/ref/heads/')) return jsonResponse(404, { message: 'Not Found' })
      if (url.endsWith('/git/refs') && init?.method === 'POST') return jsonResponse(201, { ref: 'refs/heads/codetinder' })
      return jsonResponse(401, { message: 'Bad credentials' })
    })
    const shipped = await user.post(`/api/sessions/${sessionId}/ship`, {
      candidateId: candidate.id,
      provider: 'github',
      shipment: { kind: 'repo', label: 'github', url: 'https://example.invalid/fake' },
    })
    expect(shipped.status).toBe(401)
    expect(shipped.data.error.message).toMatch(/GitHub: Bad credentials/)
    expect((await user.get(`/api/sessions/${sessionId}`)).data.shipped).toBeUndefined()
  })
})
