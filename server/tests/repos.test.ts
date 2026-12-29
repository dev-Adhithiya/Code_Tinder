import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, startTestServer, stopTestServer } from './helpers.ts'

let server: Server
let base: string
const originalFetch = globalThis.fetch

beforeEach(async () => {
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  await stopTestServer(server)
})

async function register(client: Client, email: string) {
  const res = await client.post('/api/auth/register', { email, password: 'password1', name: 'Repo' })
  expect(res.status).toBe(200)
}

function githubRepo(privateRepo = false) {
  return {
    full_name: 'octocat/hello',
    default_branch: 'main',
    language: 'TypeScript',
    html_url: 'https://github.com/octocat/hello',
    private: privateRepo,
    owner: { login: 'octocat' },
  }
}

describe('repository provider routes', () => {
  it('requires authentication and never returns a raw token', async () => {
    expect((await new Client(base).get('/api/repos')).status).toBe(401)

    const user = new Client(base)
    await register(user, 'repos@example.com')
    const saved = await user.put('/api/repos/github', { token: 'ghp_secret_token_value' })
    expect(saved.status).toBe(200)
    expect(saved.data.connection.hasToken).toBe(true)
    expect(saved.data.connection.tokenPreview).toBe('••••alue')
    expect(JSON.stringify(saved.data)).not.toContain('ghp_secret_token_value')
    expect(saved.data.connection.token).toBeUndefined()

    const listed = await user.get('/api/repos')
    expect(JSON.stringify(listed.data)).not.toContain('ghp_secret_token_value')
  })

  it('reads a public GitHub repository and lists real issues without a token', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      const headers = new Headers(init?.headers)
      expect(headers.get('Authorization')).toBeNull()
      if (url.includes('/issues')) {
        return new Response(JSON.stringify([{ number: 7, title: 'Broken cart', body: 'NaN total', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/7' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }

    const user = new Client(base)
    await register(user, 'public-repo@example.com')
    const connected = await user.post('/api/repos/github/connect', { repo: 'octocat/hello' })
    expect(connected.status).toBe(200)
    expect(connected.data.repo.fullName).toBe('octocat/hello')
    expect(connected.data.repo.private).toBe(false)
    expect(JSON.stringify(connected.data)).not.toContain('token":')

    const issues = await user.get('/api/repos/github/issues?repo=octocat/hello')
    expect(issues.status).toBe(200)
    expect(issues.data.issues).toHaveLength(1)
    expect(issues.data.issues[0].title).toBe('Broken cart')
  })

  it('requires a saved token for a private repository and surfaces provider errors', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      const headers = new Headers(init?.headers)
      if (!headers.get('Authorization')) {
        return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/issues')) {
        return new Response(JSON.stringify([{ number: 3, title: 'Private bug', body: 'hidden', labels: [], html_url: 'https://github.com/octocat/secret/issues/3' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ ...githubRepo(true), full_name: 'octocat/secret', html_url: 'https://github.com/octocat/secret' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }

    const user = new Client(base)
    await register(user, 'private-repo@example.com')
    const denied = await user.post('/api/repos/github/connect', { repo: 'octocat/secret' })
    expect(denied.status).toBe(404)
    expect(denied.data.error.message).toMatch(/GitHub/)

    await user.put('/api/repos/github', { token: 'ghp_private_token' })
    const connected = await user.post('/api/repos/github/connect', { repo: 'octocat/secret' })
    expect(connected.status).toBe(200)
    expect(connected.data.repo.private).toBe(true)
    expect(JSON.stringify(connected.data)).not.toContain('ghp_private_token')

    const issues = await user.get('/api/repos/github/issues?repo=octocat/secret')
    expect(issues.status).toBe(200)
    expect(issues.data.issues[0].number).toBe(3)
  })

  it('returns GitLab and Bitbucket provider failures instead of mock issues', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (url.includes('gitlab.com') || url.includes('api.bitbucket.org')) {
        return new Response(JSON.stringify({ message: 'provider unavailable' }), { status: 503, headers: { 'content-type': 'application/json' } })
      }
      return originalFetch(input, init)
    }

    const user = new Client(base)
    await register(user, 'other-providers@example.com')
    const gitlab = await user.post('/api/repos/gitlab/lookup', { repo: 'group/project' })
    expect(gitlab.status).toBe(502)
    expect(gitlab.data.error.message).toMatch(/GitLab/)

    const bitbucket = await user.get('/api/repos/bitbucket/issues?repo=team/app')
    expect(bitbucket.status).toBe(502)
    expect(bitbucket.data.error.message).toMatch(/Bitbucket/)
  })
})
