import type { Domain } from '../domain.ts'
import { badRequest } from '../errors.ts'
import type { Ctx, Router } from '../http.ts'
import { rateLimit } from '../rateLimit.ts'
import { tooMany } from '../errors.ts'
import { asObject, optionalStr, str } from '../validate.ts'
import { isRepoProvider, listIssues, lookupRepo, pushFile, type RepoProvider } from './provider.ts'
import { deleteConnection, getConnection, listConnections, publicConnection, saveConnection } from './store.ts'

function providerOf(ctx: Ctx): RepoProvider {
  if (!isRepoProvider(ctx.params.provider)) throw badRequest('provider is invalid')
  return ctx.params.provider
}

function setConnected(domain: Domain, userId: string, provider: RepoProvider, account: string | null) {
  const prefs = domain.getPreferences(userId)
  const connected = { ...prefs.connected }
  if (account) connected[provider] = account
  else delete connected[provider]
  domain.updateProfile(userId, { connected })
}

export function registerRepoRoutes(router: Router, domain: Domain) {
  router.get('/api/repos', (ctx) => ({ connections: listConnections(ctx.userId!) }))

  router.post('/api/repos/:provider/connect', async (ctx) => {
    if (!rateLimit(`repo-connect:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany()
    const provider = providerOf(ctx)
    const body = asObject(ctx.body ?? {})
    const repo = str(body.repo, 'repo', { min: 3, max: 500 })
    const token = optionalStr(body.token, 'token', 500)
    const current = getConnection(ctx.userId!, provider)
    const lookup = await lookupRepo(provider, repo, token || current?.token)
    const saved = saveConnection(ctx.userId!, {
      provider,
      account: lookup.account,
      fullName: lookup.fullName,
      defaultBranch: lookup.defaultBranch,
      language: lookup.language,
      url: lookup.url,
      token: token || undefined,
    })
    setConnected(domain, ctx.userId!, provider, lookup.account)
    return { connection: saved, repo: lookup }
  })

  router.put('/api/repos/:provider/token', (ctx) => {
    if (!rateLimit(`repo-token:${ctx.userId}`, 30, 15 * 60_000)) throw tooMany()
    const provider = providerOf(ctx)
    const body = asObject(ctx.body ?? {})
    const current = getConnection(ctx.userId!, provider)
    if (!current?.fullName) throw badRequest('Connect a repository before saving a token')
    const clear = body.clear === true
    const token = clear ? null : str(body.token, 'token', { min: 8, max: 500 })
    const saved = saveConnection(ctx.userId!, {
      provider,
      account: current.account,
      fullName: current.fullName,
      defaultBranch: current.defaultBranch,
      language: current.language,
      url: current.url,
      token,
      keepToken: false,
    })
    return { connection: saved }
  })

  router.get('/api/repos/:provider', (ctx) => {
    const provider = providerOf(ctx)
    return { connection: publicConnection(getConnection(ctx.userId!, provider)) }
  })

  router.get('/api/repos/:provider/issues', async (ctx) => {
    if (!rateLimit(`repo-issues:${ctx.userId}`, 40, 15 * 60_000)) throw tooMany()
    const provider = providerOf(ctx)
    const current = getConnection(ctx.userId!, provider)
    if (!current?.fullName) throw badRequest(`Connect a ${provider} repository first`)
    const issues = await listIssues(provider, current.fullName, current.token)
    return { connection: publicConnection(current), issues }
  })

  router.post('/api/repos/:provider/push', async (ctx) => {
    if (!rateLimit(`repo-push:${ctx.userId}`, 20, 15 * 60_000)) throw tooMany()
    const provider = providerOf(ctx)
    const current = getConnection(ctx.userId!, provider)
    if (!current?.fullName) throw badRequest(`Connect a ${provider} repository first`)
    if (!current.token) throw badRequest(`Save a ${provider} access token before writing to the repository`)
    const body = asObject(ctx.body ?? {})
    const path = str(body.path, 'path', { min: 1, max: 240 })
    const content = str(body.content, 'content', { min: 1, max: 200_000 })
    const message = str(body.message, 'message', { min: 3, max: 200 })
    const branch = optionalStr(body.branch, 'branch', 120) || `codetinder/${Date.now()}`
    const result = await pushFile({
      provider,
      fullName: current.fullName,
      token: current.token,
      branch,
      path,
      content,
      message,
      startBranch: current.defaultBranch,
    })
    return { push: result }
  })

  router.delete('/api/repos/:provider', (ctx) => {
    const provider = providerOf(ctx)
    deleteConnection(ctx.userId!, provider)
    setConnected(domain, ctx.userId!, provider, null)
    return { connection: null, connections: listConnections(ctx.userId!) }
  })
}
