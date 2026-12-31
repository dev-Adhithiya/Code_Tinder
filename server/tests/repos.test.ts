import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { Client, handleProviderRequest, saveOwnXaiKey, startTestServer, stopTestServer } from './helpers.ts'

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
      if (url.includes('/git/trees/')) {
        return new Response(JSON.stringify({
          tree: [
            { path: 'src/add.ts', type: 'blob' },
            { path: 'README.md', type: 'blob' },
            { path: 'node_modules/pkg/index.js', type: 'blob' },
          ],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/contents/src/add.ts')) {
        return new Response(JSON.stringify({
          type: 'file',
          encoding: 'base64',
          content: Buffer.from('export function add(a: number, b: number) { return a + b }\n').toString('base64'),
        }), { status: 200, headers: { 'content-type': 'application/json' } })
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

    const listed = await user.get('/api/repos/github/files?repo=octocat/hello')
    expect(listed.status).toBe(200)
    expect(listed.data.files.map((file: { path: string }) => file.path)).toEqual(['src/add.ts', 'README.md'])

    const challenge = await user.post('/api/challenges', {
      kind: 'code',
      title: 'Add multiply',
      description: 'Add a multiply helper next to add',
      language: 'typescript',
      sourceFilename: 'src/add.ts',
      repo: { provider: 'github', fullName: 'octocat/hello' },
    })
    expect(challenge.status).toBe(200)
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    expect(session.status).toBe(200)
    expect(session.data.stage).toBe('context')
    expect(session.data.challenge.sourceFilename).toBe('src/add.ts')
    expect(session.data.challenge.sourceCode).toContain('export function add')
    expect(session.data.challenge.repo.fullName).toBe('octocat/hello')
  })

  it('follows provider pagination and lists every open issue', async () => {
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      if (url.includes('/issues') && url.includes('page=2')) {
        return new Response(JSON.stringify([{ number: 21, title: 'Second page bug', body: 'later', labels: [], html_url: 'https://github.com/octocat/hello/issues/21' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/issues')) {
        return new Response(
          JSON.stringify([
            { number: 7, title: 'Broken cart', body: 'NaN total', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/7' },
            { number: 8, title: 'Open a pull request', body: 'not an issue', pull_request: { url: 'https://api.github.com/repos/octocat/hello/pulls/8' }, html_url: 'https://github.com/octocat/hello/pull/8' },
          ]),
          {
            status: 200,
            headers: {
              'content-type': 'application/json',
              link: '<https://api.github.com/repos/octocat/hello/issues?state=open&per_page=100&page=2>; rel="next"',
            },
          },
        )
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }

    const user = new Client(base)
    await register(user, 'paged-issues@example.com')
    const issues = await user.get('/api/repos/github/issues?repo=https://github.com/octocat/hello/issues')
    expect(issues.status).toBe(200)
    expect(issues.data.repo.fullName).toBe('octocat/hello')
    expect(issues.data.issues.map((item: { number: number }) => item.number)).toEqual([7, 21])

    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      if (url.includes('/issues/21')) {
        return new Response(JSON.stringify({ number: 21, title: 'Second page bug', body: 'Fix the later issue', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/21', state: 'open' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    const detail = await user.get('/api/repos/github/issue?repo=octocat/hello&number=21')
    expect(detail.status).toBe(200)
    expect(detail.data.issue).toEqual(expect.objectContaining({ number: 21, title: 'Second page bug', body: 'Fix the later issue' }))

    globalThis.fetch = async (input, init) => {
      const url = String(input)
      if (!url.includes('api.github.com')) return originalFetch(input, init)
      if (url.includes('/issues/21')) {
        return new Response(JSON.stringify({ number: 21, title: 'Second page bug', body: 'Fix the later issue', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/21', state: 'open' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/issues')) {
        return new Response(JSON.stringify([{ number: 7, title: 'Broken cart', body: 'NaN total', labels: [], html_url: 'https://github.com/octocat/hello/issues/7' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    const challenge = await user.post('/api/challenges', {
      kind: 'pr',
      title: 'Second page bug',
      description: 'Fix the later issue',
      language: 'typescript',
      repo: { provider: 'github', fullName: 'octocat/hello', defaultBranch: 'main', language: 'TypeScript' },
      issue: { number: 21, title: 'Second page bug', body: 'Fix the later issue', labels: ['bug'] },
    })
    expect(challenge.status).toBe(200)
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
      if (url.includes('/issues/7')) {
        return new Response(JSON.stringify({ number: 7, title: 'Broken cart', body: 'NaN total', labels: [{ name: 'bug' }], html_url: 'https://github.com/octocat/hello/issues/7', state: 'open' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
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
      if (url.endsWith('/pulls') && method === 'POST') {
        return new Response(JSON.stringify({ html_url: 'https://github.com/octocat/hello/pull/12', number: 12 }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(githubRepo(false)), { status: 200, headers: { 'content-type': 'application/json' } })
    }

    const user = new Client(base)
    await register(user, 'ship-repo@example.com')
    await saveOwnXaiKey(user)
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
        if (body.text?.format?.name === 'session_context') {
          return new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                brief: 'The cart total becomes NaN when quantity is missing, and the fix should guard that input.',
              }),
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
        if (body.text?.format?.name === 'approach_plan') {
          return new Response(
            JSON.stringify({
              output_text: JSON.stringify({
                approaches: ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'].map((key) => ({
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
    expect(shipped.data.shipped.url).toBe('https://github.com/octocat/hello/pull/12')
    expect(shipped.data.shipped.kind).toBe('pr')
    expect(shipped.data.shipped.branch).toMatch(/^codetinder\/fix-7-/)
    expect(pushed.some((item) => item.method === 'PUT' && item.url.includes('/contents/'))).toBe(true)
    expect(pushed.some((item) => item.method === 'POST' && item.url.endsWith('/pulls'))).toBe(true)
    expect(JSON.stringify(shipped.data)).not.toContain('ghp_publish_token')
    delete process.env.XAI_API_KEY
    delete process.env.DECK_SIZE
    delete process.env.PINECONE_API_KEY
    delete process.env.PINECONE_HOST
  })

  it('lists connected-account repositories from real provider APIs and surfaces provider errors', async () => {
    let mode:
      | 'github-list'
      | 'github-401'
      | 'github-403'
      | 'gitlab-list'
      | 'gitlab-401'
      | 'bitbucket-list'
      | 'bitbucket-401'
      | 'bitbucket-fallback'
      | 'bitbucket-repo-403' = 'github-list'
    const githubPages: string[] = []

    globalThis.fetch = async (input, init) => {
      const url = String(input)
      const headers = new Headers(init?.headers)
      if (url.includes('api.github.com/user/repos')) {
        if (mode === 'github-401') {
          return new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 401, headers: { 'content-type': 'application/json' } })
        }
        if (mode === 'github-403') {
          return new Response(JSON.stringify({ message: 'Resource not accessible by personal access token' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          })
        }
        githubPages.push(url)
        expect(headers.get('Authorization')).toBe('Bearer ghp_list_token')
        if (!url.includes('page=2')) {
          return new Response(
            JSON.stringify([
              {
                full_name: 'octocat/hello',
                default_branch: 'main',
                language: 'TypeScript',
                html_url: 'https://github.com/octocat/hello',
                private: false,
                owner: { login: 'octocat' },
              },
            ]),
            {
              status: 200,
              headers: {
                'content-type': 'application/json',
                link: '<https://api.github.com/user/repos?per_page=100&page=2>; rel="next"',
              },
            },
          )
        }
        return new Response(
          JSON.stringify([
            {
              full_name: 'octocat/secret',
              default_branch: 'main',
              language: 'Go',
              html_url: 'https://github.com/octocat/secret',
              private: true,
              owner: { login: 'octocat' },
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      if (url.includes('gitlab.com/api/v4/projects?membership=true')) {
        if (mode === 'gitlab-401') {
          return new Response(JSON.stringify({ message: 'invalid_token' }), { status: 401, headers: { 'content-type': 'application/json' } })
        }
        expect(headers.get('PRIVATE-TOKEN')).toBe('glpat-list')
        const page = new URL(url).searchParams.get('page')
        if (page === '2') {
          return new Response(
            JSON.stringify([
              {
                path_with_namespace: 'group/second',
                default_branch: 'main',
                web_url: 'https://gitlab.com/group/second',
                visibility: 'private',
                namespace: { full_path: 'group' },
              },
            ]),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
        return new Response(
          JSON.stringify([
            {
              path_with_namespace: 'group/first',
              default_branch: 'main',
              web_url: 'https://gitlab.com/group/first',
              visibility: 'public',
              namespace: { full_path: 'group' },
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json', 'x-next-page': '2' } },
        )
      }
      if (url.includes('api.bitbucket.org')) {
        if (mode === 'bitbucket-401') {
          return new Response(JSON.stringify({ error: { message: 'Token is invalid' } }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (mode === 'bitbucket-fallback' && url.includes('/2.0/user/workspaces')) {
          return new Response(JSON.stringify({ error: { message: 'Not found' } }), {
            status: 404,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (mode === 'bitbucket-fallback' && url.includes('/2.0/workspaces?role=member')) {
          return new Response(JSON.stringify({ values: [{ slug: 'alt-ws' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (mode === 'bitbucket-fallback' && url.includes('/2.0/repositories/alt-ws')) {
          return new Response(
            JSON.stringify({
              values: [
                {
                  full_name: 'alt-ws/service',
                  is_private: false,
                  language: 'python',
                  mainbranch: { name: 'main' },
                  workspace: { slug: 'alt-ws' },
                  links: { html: { href: 'https://bitbucket.org/alt-ws/service' } },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
        if (mode === 'bitbucket-repo-403' && url.includes('/2.0/user/workspaces')) {
          return new Response(JSON.stringify({ values: [{ slug: 'team' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (mode === 'bitbucket-repo-403' && url.includes('/2.0/repositories/team')) {
          return new Response(JSON.stringify({ error: { message: 'Repository access denied' } }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (url.includes('/2.0/user/workspaces')) {
          return new Response(JSON.stringify({ values: [{ slug: 'team' }], next: null }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        }
        if (url.includes('/2.0/repositories/team')) {
          return new Response(
            JSON.stringify({
              values: [
                {
                  full_name: 'team/app',
                  is_private: true,
                  language: 'javascript',
                  mainbranch: { name: 'main' },
                  workspace: { slug: 'team' },
                  links: { html: { href: 'https://bitbucket.org/team/app' } },
                },
              ],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
      }
      return originalFetch(input, init)
    }

    const user = new Client(base)
    await register(user, 'list-repos@example.com')
    expect((await user.get('/api/repos/github/list')).status).toBe(400)
    expect((await user.get('/api/repos/github/list')).data.error.message).toMatch(/Settings/)

    await user.put('/api/repos/github', { token: 'ghp_list_token' })
    const github = await user.get('/api/repos/github/list')
    expect(github.status).toBe(200)
    expect(github.data.repos).toEqual([
      expect.objectContaining({ fullName: 'octocat/hello', private: false }),
      expect.objectContaining({ fullName: 'octocat/secret', private: true, language: 'Go' }),
    ])
    expect(githubPages.some((url) => url.includes('page=2'))).toBe(true)
    expect(JSON.stringify(github.data)).not.toContain('ghp_list_token')

    mode = 'github-401'
    await user.put('/api/repos/github', { token: 'ghp_bad_token' })
    const github401 = await user.get('/api/repos/github/list')
    expect(github401.status).toBe(401)
    expect(github401.data.error.message).toBe('GitHub: Bad credentials')

    mode = 'github-403'
    await user.put('/api/repos/github', { token: 'ghp_forbidden' })
    const github403 = await user.get('/api/repos/github/list')
    expect(github403.status).toBe(403)
    expect(github403.data.error.message).toBe('GitHub: Resource not accessible by personal access token')

    mode = 'gitlab-list'
    await user.put('/api/repos/gitlab', { token: 'glpat-list' })
    const gitlab = await user.get('/api/repos/gitlab/list')
    expect(gitlab.status).toBe(200)
    expect(gitlab.data.repos.map((repo: { fullName: string }) => repo.fullName)).toEqual(['group/first', 'group/second'])
    expect(gitlab.data.repos[1].private).toBe(true)

    mode = 'gitlab-401'
    await user.put('/api/repos/gitlab', { token: 'glpat-fail' })
    const gitlab401 = await user.get('/api/repos/gitlab/list')
    expect(gitlab401.status).toBe(401)
    expect(gitlab401.data.error.message).toBe('GitLab: invalid_token')

    mode = 'bitbucket-list'
    await user.put('/api/repos/bitbucket', { token: 'bb_list_token' })
    const bitbucket = await user.get('/api/repos/bitbucket/list')
    expect(bitbucket.status).toBe(200)
    expect(bitbucket.data.repos).toEqual([expect.objectContaining({ fullName: 'team/app', private: true, account: 'team' })])

    mode = 'bitbucket-401'
    const bitbucket401 = await user.get('/api/repos/bitbucket/list')
    expect(bitbucket401.status).toBe(401)
    expect(bitbucket401.data.error.message).toBe('Bitbucket: Token is invalid')
    expect(bitbucket401.data.repos).toBeUndefined()

    mode = 'bitbucket-fallback'
    const bitbucketFallback = await user.get('/api/repos/bitbucket/list')
    expect(bitbucketFallback.status).toBe(200)
    expect(bitbucketFallback.data.repos[0].fullName).toBe('alt-ws/service')

    mode = 'bitbucket-repo-403'
    const bitbucket403 = await user.get('/api/repos/bitbucket/list')
    expect(bitbucket403.status).toBe(403)
    expect(bitbucket403.data.error.message).toBe('Bitbucket: Repository access denied')
    expect(bitbucket403.data.repos).toBeUndefined()
  })

  it('identifies a provider account from a real token check and stores no repository', async () => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const headers = new Headers(init?.headers)
      const auth = headers.get('authorization') || ''
      if (auth.includes('ghp_wrong_token')) {
        return new Response(JSON.stringify({ message: 'Bad credentials' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'https://api.github.com/user') {
        return new Response(JSON.stringify({ login: 'octocat' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'https://gitlab.com/api/v4/user') {
        return new Response(JSON.stringify({ username: 'gitlab-user' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url === 'https://api.bitbucket.org/2.0/user') {
        return new Response(JSON.stringify({ username: 'bitbucket-user' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return originalFetch(input, init)
    }) as typeof fetch

    const user = new Client(base)
    await register(user, 'accounts@example.com')
    expect((await new Client(base).post('/api/repos/github/account', { token: 'ghp_account_token' })).status).toBe(401)

    const denied = await user.post('/api/repos/github/account', { token: 'ghp_wrong_token' })
    expect(denied.status).toBe(401)
    expect(denied.data.error.message).toMatch(/GitHub/)
    expect((await user.get('/api/repos/github')).data.connection).toBeNull()

    const github = await user.post('/api/repos/github/account', { token: 'ghp_account_token' })
    expect(github.status).toBe(200)
    expect(github.data.account).toBe('octocat')
    expect(github.data.connection.account).toBe('octocat')
    expect(github.data.connection.hasToken).toBe(true)
    expect(github.data.connection.fullName).toBe('')
    expect(github.data.connection.tokenPreview).toBe('••••oken')
    expect(JSON.stringify(github.data)).not.toContain('ghp_account_token')

    const gitlab = await user.post('/api/repos/gitlab/account', { token: 'glpat_account_token' })
    expect(gitlab.status).toBe(200)
    expect(gitlab.data.account).toBe('gitlab-user')

    const bitbucket = await user.post('/api/repos/bitbucket/account', { token: 'bb_account_token' })
    expect(bitbucket.status).toBe(200)
    expect(bitbucket.data.account).toBe('bitbucket-user')

    const listed = await user.get('/api/repos')
    expect(listed.data.connections.map((item: { account?: string } | null) => item?.account)).toEqual([
      'octocat',
      'gitlab-user',
      'bitbucket-user',
    ])

    const tokenOnly = await user.put('/api/repos/github', { token: 'ghp_legacy_token_value' })
    expect(tokenOnly.status).toBe(200)
    expect(tokenOnly.data.connection.hasToken).toBe(true)
    expect(tokenOnly.data.connection.account).toBe('octocat')

    const cleared = await user.post('/api/repos/github/account', { clearToken: true })
    expect(cleared.status).toBe(200)
    expect(cleared.data.connection).toBeNull()
  })
})
