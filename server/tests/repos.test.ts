import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, handleProviderRequest, startTestServer, stopTestServer } from './helpers.ts'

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

  it('surfaces the Bitbucket issues deprecation message instead of a generic failure', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (url.includes('api.bitbucket.org') && url.includes('/issues')) {
        return new Response(
          JSON.stringify({
            type: 'error',
            error: { message: 'CHANGE-3071 - Functionality has been deprecated', detail: 'Please read the changelog entry for more details.' },
          }),
          { status: 410, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('api.bitbucket.org/2.0/repositories/team/app')) {
        return new Response(
          JSON.stringify({
            full_name: 'team/app',
            workspace: { slug: 'team' },
            mainbranch: { name: 'main' },
            language: 'javascript',
            is_private: false,
            links: { html: { href: 'https://bitbucket.org/team/app' } },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return originalFetch(input, init)
    }

    const user = new Client(base)
    await register(user, 'bitbucket-gone@example.com')
    const bitbucket = await user.get('/api/repos/bitbucket/issues?repo=team/app')
    expect(bitbucket.status).toBe(502)
    expect(bitbucket.data.error.message).toBe('Bitbucket: CHANGE-3071 - Functionality has been deprecated')
  })

  it('reads GitLab language from the provider and refuses a malformed issue list', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (url.includes('gitlab.com/api/v4/projects/') && url.endsWith('/languages')) {
        return new Response(JSON.stringify({ TypeScript: 81.2, Ruby: 18.8 }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('gitlab.com/api/v4/projects/')) {
        return new Response(
          JSON.stringify({
            path_with_namespace: 'group/project',
            default_branch: 'main',
            web_url: 'https://gitlab.com/group/project',
            visibility: 'public',
            namespace: { full_path: 'group' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('api.github.com') && url.includes('/issues')) {
        return new Response(JSON.stringify({ message: 'unexpected payload' }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('api.github.com')) {
        return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return originalFetch(input, init)
    }

    const user = new Client(base)
    await register(user, 'gitlab-language@example.com')
    const gitlab = await user.post('/api/repos/gitlab/lookup', { repo: 'group/project' })
    expect(gitlab.status).toBe(200)
    expect(gitlab.data.repo.language).toBe('TypeScript')

    const malformed = await user.get('/api/repos/github/issues?repo=octocat/hello')
    expect(malformed.status).toBe(502)
    expect(malformed.data.error.message).toMatch(/issues response was not a list/)
  })

  it('requires a saved token to publish and pushes the selected file to GitHub', async () => {
    const pushed: Array<{ url: string; method: string }> = []
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      const method = String(init?.method || 'GET').toUpperCase()
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      pushed.push({ url, method })
      if (url.includes('/issues')) {
        return new Response(JSON.stringify([{ number: 7, title: 'Broken cart', body: 'NaN total', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/7' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/contents/') && method === 'GET') {
        return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/git/ref/heads/') && url.includes('codetinder')) {
        return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/git/ref/heads/')) {
        return new Response(JSON.stringify({ object: { sha: 'abc123' } }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.endsWith('/git/refs') && method === 'POST') {
        return new Response(JSON.stringify({ ref: 'refs/heads/codetinder/fix-7' }), { status: 201, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/contents/') && method === 'PUT') {
        return new Response(JSON.stringify({ content: { html_url: 'https://github.com/octocat/hello/blob/codetinder/fix-7/alpha.ts' } }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }

    const user = new Client(base)
    await register(user, 'ship-repo@example.com')
    const connected = await user.post('/api/repos/github/connect', { repo: 'octocat/hello' })
    expect(connected.status).toBe(200)

    process.env.XAI_API_KEY = 'test-key'
    process.env.DECK_SIZE = '5'
    process.env.PINECONE_API_KEY = 'pc-test-key'
    process.env.PINECONE_HOST = 'taste-index.svc.pinecone.io'
    const githubFetch = globalThis.fetch
    globalThis.fetch = async (input, init) => {
      const handled = await handleProviderRequest(input, init)
      if (handled) return handled
      const url = String(input)
      if (url.includes('/responses')) {
        const body = JSON.parse(String(init?.body || '{}')) as { text?: { format?: { name?: string } } }
        if (body.text?.format?.name === 'approach_plan') {
          return new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                approaches: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'].map((key) => ({
                  key,
                  title: `Approach ${key}`,
                  family: key,
                  summary: `${key} summary`,
                  difference: `${key} is different`,
                  filename: `${key}.ts`,
                  tags: [key],
                })),
              }),
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
        return new Response(JSON.stringify({ output_text: JSON.stringify({ code: 'export function generated() { return true }\n', strengths: ['Clear'], tradeoffs: ['Short'], stats: [{ label: 'Lines', value: '1' }] }) }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return githubFetch(input, init)
    }

    const challenge = await user.post('/api/challenges', {
      kind: 'pr',
      title: 'Broken cart',
      description: 'NaN total',
      language: 'typescript',
      repo: { provider: 'github', fullName: 'octocat/hello', defaultBranch: 'main', language: 'TypeScript' },
      issue: { number: 7, title: 'Broken cart', body: 'NaN total', labels: ['bug'] },
    })
    expect(challenge.status).toBe(200)
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    const candidateId = generated.data.candidates[0].id as string

    const denied = await user.post(`/api/sessions/${session.data.id}/ship`, {
      candidateId,
      shipment: { kind: 'pr', label: 'Approach alpha', url: '' },
    })
    expect(denied.status).toBe(400)
    expect(denied.data.error.message).toMatch(/GitHub access token is not saved|GitHub is not connected/)

    await user.put('/api/repos/github', { token: 'ghp_publish_token' })
    const shipped = await user.post(`/api/sessions/${session.data.id}/ship`, {
      candidateId,
      shipment: { kind: 'pr', label: 'Approach alpha', url: '' },
    })
    expect(shipped.status).toBe(200)
    expect(shipped.data.shipped.url).toBe('https://github.com/octocat/hello/blob/codetinder/fix-7/alpha.ts')
    expect(shipped.data.shipped.branch).toMatch(/^codetinder\/fix-7-/)
    expect(pushed.some((item) => item.method === 'PUT' && item.url.includes('/contents/'))).toBe(true)
    expect(JSON.stringify(shipped.data)).not.toContain('ghp_publish_token')
    delete process.env.XAI_API_KEY
    delete process.env.DECK_SIZE
    delete process.env.PINECONE_API_KEY
    delete process.env.PINECONE_HOST
  })
})
