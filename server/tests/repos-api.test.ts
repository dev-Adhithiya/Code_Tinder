import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { parseIssueNumber, parseRepoRef } from '../src/repos/provider.ts'
import { Client, startTestServer, stopTestServer } from './helpers.ts'

let server: Server
let base: string

beforeEach(async () => {
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  await stopTestServer(server)
})

async function register(client: Client) {
  const res = await client.post('/api/auth/register', { email: 'repos@example.com', password: 'password1', name: 'Repos' })
  expect(res.status).toBe(200)
}

describe('repository connection routes', () => {
  it('parses provider repository URLs', () => {
    expect(parseRepoRef('github', 'https://github.com/octocat/Hello-World')).toEqual({
      owner: 'octocat',
      name: 'Hello-World',
      fullName: 'octocat/Hello-World',
    })
    expect(parseRepoRef('github', 'https://github.com/octocat/Hello-World/issues/12')).toEqual({
      owner: 'octocat',
      name: 'Hello-World',
      fullName: 'octocat/Hello-World',
    })
    expect(parseRepoRef('github', 'github.com/octocat/Hello-World.git')).toEqual({
      owner: 'octocat',
      name: 'Hello-World',
      fullName: 'octocat/Hello-World',
    })
    expect(parseIssueNumber('github', 'https://github.com/octocat/Hello-World/issues/12')).toBe(12)
    expect(parseRepoRef('gitlab', 'https://gitlab.com/gitlab-org/gitlab-test/-/issues')).toEqual({
      owner: 'gitlab-org',
      name: 'gitlab-test',
      fullName: 'gitlab-org/gitlab-test',
    })
    expect(parseIssueNumber('gitlab', 'https://gitlab.com/gitlab-org/gitlab-test/-/issues/8')).toBe(8)
    expect(parseRepoRef('bitbucket', 'atlassian/atlassian-jwt-js')).toEqual({
      owner: 'atlassian',
      name: 'atlassian-jwt-js',
      fullName: 'atlassian/atlassian-jwt-js',
    })
  })

  it('requires authentication and rejects invalid repository URLs', async () => {
    const anon = new Client(base)
    expect((await anon.get('/api/repos')).status).toBe(401)

    const user = new Client(base)
    await register(user)
    expect((await user.get('/api/repos')).data.connections).toEqual([null, null, null])
    expect((await user.post('/api/repos/github/connect', { repo: 'https://gitlab.com/gitlab-org/gitlab-test' })).status).toBe(400)
    expect((await user.post('/api/repos/unknown/connect', { repo: 'octocat/Hello-World' })).status).toBe(400)
    expect((await user.get('/api/repos/github/issues')).status).toBe(400)
    expect((await user.get('/api/repos/github/list')).status).toBe(400)
    expect((await user.get('/api/repos/github/list')).data.error.message).toMatch(/Settings/)
    expect((await user.post('/api/repos/github/push', { path: 'README.md', content: 'x', message: 'test push' })).status).toBe(400)
    expect((await anon.get('/api/repos/github/list')).status).toBe(401)
  })
})
