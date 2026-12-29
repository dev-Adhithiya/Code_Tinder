import type { Issue, Language, Provider, Repo } from '../../src/lib/types.ts'
import { badRequest, HttpError } from './errors.ts'

export interface RepoLookup {
  repo: Repo
  issues: Issue[]
}

function languageFrom(value: string | null | undefined): Language {
  const v = (value || '').toLowerCase()
  if (v.includes('python')) return 'python'
  if (v.includes('javascript') || v === 'js') return 'javascript'
  if (v.includes('go')) return 'go'
  if (v.includes('java')) return 'java'
  if (v.includes('rust')) return 'rust'
  return 'typescript'
}

async function readJson(res: Response) {
  const text = await res.text()
  if (!text) return {}
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return { message: text.slice(0, 300) }
  }
}

function providerError(provider: Provider, status: number, payload: Record<string, unknown>) {
  const message =
    (typeof payload.message === 'string' && payload.message) ||
    (typeof payload.error === 'string' && payload.error) ||
    `${provider} request failed (${status})`
  if (status === 401 || status === 403) throw new HttpError(status === 401 ? 401 : 403, 'PROVIDER_AUTH', message)
  if (status === 404) throw new HttpError(404, 'NOT_FOUND', message)
  throw new HttpError(502, 'PROVIDER_ERROR', message)
}

async function github(path: string, token?: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'code-tinder',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  if (init.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(`https://api.github.com${path}`, { ...init, headers })
  const payload = await readJson(res)
  if (!res.ok) providerError('github', res.status, payload)
  return payload
}

async function gitlab(path: string, token?: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (token) headers['PRIVATE-TOKEN'] = token
  if (init.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const res = await fetch(`https://gitlab.com/api/v4${path}`, { ...init, headers })
  const payload = await readJson(res)
  if (!res.ok) providerError('gitlab', res.status, payload)
  return payload
}

async function bitbucket(path: string, token?: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`https://api.bitbucket.org/2.0${path}`, { ...init, headers })
  const payload = await readJson(res)
  if (!res.ok) providerError('bitbucket', res.status, payload)
  return payload
}

function splitFullName(fullName: string) {
  const parts = fullName.trim().replace(/^\/+|\/+$/g, '').split('/')
  if (parts.length < 2 || parts.some((p) => !p)) throw badRequest('Repository must look like owner/name')
  return { owner: parts[0], name: parts.slice(1).join('/'), fullName: parts.join('/') }
}

export async function verifyProviderToken(provider: Provider, token: string) {
  if (!token.trim()) throw badRequest('A provider token is required')
  if (provider === 'github') {
    const user = await github('/user', token)
    const account = String(user.login || '')
    if (!account) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return an account login')
    return account
  }
  if (provider === 'gitlab') {
    const user = await gitlab('/user', token)
    const account = String(user.username || '')
    if (!account) throw new HttpError(502, 'PROVIDER_ERROR', 'GitLab did not return a username')
    return account
  }
  const user = await bitbucket('/user', token)
  const account = String(user.username || user.nickname || '')
  if (!account) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket did not return a username')
  return account
}

export async function lookupRepository(provider: Provider, fullName: string, token?: string): Promise<RepoLookup> {
  const parsed = splitFullName(fullName)
  if (provider === 'github') {
    const repo = await github(`/repos/${parsed.owner}/${parsed.name}`, token)
    const rawIssues = (await github(`/repos/${parsed.owner}/${parsed.name}/issues?state=open&per_page=50`, token)) as unknown
    const issues = Array.isArray(rawIssues)
      ? rawIssues
          .filter((item) => item && typeof item === 'object' && !(item as { pull_request?: unknown }).pull_request)
          .map((item) => {
            const issue = item as { number?: number; title?: string; body?: string | null; labels?: Array<{ name?: string } | string> }
            return {
              number: Number(issue.number),
              title: String(issue.title || `Issue ${issue.number}`),
              body: String(issue.body || ''),
              labels: (issue.labels || []).map((label) => (typeof label === 'string' ? label : String(label.name || ''))).filter(Boolean),
            }
          })
      : []
    return {
      repo: {
        provider,
        fullName: String(repo.full_name || parsed.fullName),
        defaultBranch: String(repo.default_branch || 'main'),
        language: String(repo.language || 'TypeScript'),
      },
      issues,
    }
  }
  if (provider === 'gitlab') {
    const id = encodeURIComponent(parsed.fullName)
    const repo = await gitlab(`/projects/${id}`, token)
    const rawIssues = (await gitlab(`/projects/${id}/issues?state=opened&per_page=50`, token)) as unknown
    const issues = Array.isArray(rawIssues)
      ? rawIssues.map((item) => {
          const issue = item as { iid?: number; title?: string; description?: string | null; labels?: string[] }
          return {
            number: Number(issue.iid),
            title: String(issue.title || `Issue ${issue.iid}`),
            body: String(issue.description || ''),
            labels: (issue.labels || []).map(String),
          }
        })
      : []
    return {
      repo: {
        provider,
        fullName: String(repo.path_with_namespace || parsed.fullName),
        defaultBranch: String(repo.default_branch || 'main'),
        language: 'TypeScript',
      },
      issues,
    }
  }
  const repo = await bitbucket(`/repositories/${parsed.owner}/${parsed.name}`, token)
  let issues: Issue[] = []
  try {
    const raw = await bitbucket(`/repositories/${parsed.owner}/${parsed.name}/issues?pagelen=50`, token)
    const values = Array.isArray(raw.values) ? raw.values : []
    issues = values
      .filter((item) => {
        const state = String((item as { state?: string }).state || '')
        return state !== 'resolved' && state !== 'closed'
      })
      .map((item) => {
        const issue = item as { id?: number; title?: string; content?: { raw?: string }; kind?: string }
        return {
          number: Number(issue.id),
          title: String(issue.title || `Issue ${issue.id}`),
          body: String(issue.content?.raw || ''),
          labels: issue.kind ? [issue.kind] : [],
        }
      })
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      throw new HttpError(404, 'NOT_FOUND', 'This Bitbucket repository has no issue tracker, or the issues could not be read')
    }
    throw err
  }
  return {
    repo: {
      provider,
      fullName: String(repo.full_name || parsed.fullName),
      defaultBranch: String((repo.mainbranch as { name?: string } | undefined)?.name || 'main'),
      language: String(repo.language || 'TypeScript'),
    },
    issues,
  }
}

export function repoLanguage(repo: Repo): Language {
  return languageFrom(repo.language)
}

async function upsertGithubFile(opts: { token: string; owner: string; repo: string; path: string; branch: string; message: string; code: string }) {
  const encoded = opts.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')
  let sha: string | undefined
  try {
    const existing = await github(`/repos/${opts.owner}/${opts.repo}/contents/${encoded}?ref=${encodeURIComponent(opts.branch)}`, opts.token)
    if (typeof existing.sha === 'string') sha = existing.sha
  } catch (err) {
    if (!(err instanceof HttpError && err.status === 404)) throw err
  }
  await github(`/repos/${opts.owner}/${opts.repo}/contents/${encoded}`, opts.token, {
    method: 'PUT',
    body: JSON.stringify({
      message: opts.message,
      content: Buffer.from(opts.code, 'utf8').toString('base64'),
      branch: opts.branch,
      ...(sha ? { sha } : {}),
    }),
  })
}

function branchName(issueNumber: number | undefined, title: string) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'fix'
  return `codetinder/fix-${issueNumber ?? 'x'}-${slug}`
}

export async function openProviderChange(opts: {
  provider: Provider
  token: string
  repo: Repo
  issueNumber?: number
  title: string
  body: string
  filename: string
  code: string
}) {
  const parsed = splitFullName(opts.repo.fullName)
  const branch = branchName(opts.issueNumber, opts.title)
  const path = opts.filename.replace(/^\/+/, '') || 'codetinder-change.txt'
  if (opts.provider === 'github') {
    const ref = await github(`/repos/${parsed.owner}/${parsed.name}/git/ref/heads/${encodeURIComponent(opts.repo.defaultBranch)}`, opts.token)
    const sha = String((ref.object as { sha?: string } | undefined)?.sha || '')
    if (!sha) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return the default branch SHA')
    await github(`/repos/${parsed.owner}/${parsed.name}/git/refs`, opts.token, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }),
    })
    await upsertGithubFile({
      token: opts.token,
      owner: parsed.owner,
      repo: parsed.name,
      path,
      branch,
      message: opts.title,
      code: opts.code,
    })
    const pr = await github(`/repos/${parsed.owner}/${parsed.name}/pulls`, opts.token, {
      method: 'POST',
      body: JSON.stringify({
        title: opts.title,
        head: branch,
        base: opts.repo.defaultBranch,
        body: opts.body,
      }),
    })
    return { label: `PR #${pr.number}`, url: String(pr.html_url || ''), branch }
  }
  if (opts.provider === 'gitlab') {
    const id = encodeURIComponent(opts.repo.fullName)
    await gitlab(`/projects/${id}/repository/branches`, opts.token, {
      method: 'POST',
      body: JSON.stringify({ branch, ref: opts.repo.defaultBranch }),
    })
    await gitlab(`/projects/${id}/repository/files/${encodeURIComponent(path)}`, opts.token, {
      method: 'POST',
      body: JSON.stringify({
        branch,
        content: opts.code,
        commit_message: opts.title,
      }),
    })
    const mr = await gitlab(`/projects/${id}/merge_requests`, opts.token, {
      method: 'POST',
      body: JSON.stringify({
        source_branch: branch,
        target_branch: opts.repo.defaultBranch,
        title: opts.title,
        description: opts.body,
      }),
    })
    return { label: `MR !${mr.iid}`, url: String(mr.web_url || ''), branch }
  }
  const repoPath = `/repositories/${parsed.owner}/${parsed.name}`
  const main = await bitbucket(`${repoPath}/refs/branches/${encodeURIComponent(opts.repo.defaultBranch)}`, opts.token)
  const hash = String((main.target as { hash?: string } | undefined)?.hash || '')
  if (!hash) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket did not return the default branch hash')
  await bitbucket(`${repoPath}/refs/branches`, opts.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: branch, target: { hash } }),
  })
  const form = new FormData()
  form.set('message', opts.title)
  form.set('branch', branch)
  form.set(path, opts.code)
  const srcRes = await fetch(`https://api.bitbucket.org/2.0${repoPath}/src`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.token}` },
    body: form,
  })
  if (!srcRes.ok) {
    const payload = await readJson(srcRes)
    providerError('bitbucket', srcRes.status, payload)
  }
  const pr = await bitbucket(`${repoPath}/pullrequests`, opts.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: opts.title,
      source: { branch: { name: branch } },
      destination: { branch: { name: opts.repo.defaultBranch } },
      description: opts.body,
    }),
  })
  const links = pr.links as { html?: { href?: string } } | undefined
  return { label: `PR #${pr.id}`, url: String(links?.html?.href || ''), branch }
}

export async function createProviderRepo(opts: { provider: Provider; token: string; name: string; filename: string; code: string }) {
  const name = opts.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
  if (!name) throw badRequest('Repository name is required')
  if (opts.provider === 'github') {
    const repo = await github('/user/repos', opts.token, {
      method: 'POST',
      body: JSON.stringify({ name, private: true, auto_init: true }),
    })
    const fullName = String(repo.full_name || '')
    const defaultBranch = String(repo.default_branch || 'main')
    const [owner, repoName] = fullName.split('/')
    await upsertGithubFile({
      token: opts.token,
      owner,
      repo: repoName,
      path: opts.filename,
      branch: defaultBranch,
      message: 'Add Code Tinder export',
      code: opts.code,
    })
    return { label: fullName, url: String(repo.html_url || '') }
  }
  if (opts.provider === 'gitlab') {
    const repo = await gitlab('/projects', opts.token, {
      method: 'POST',
      body: JSON.stringify({ name, visibility: 'private', initialize_with_readme: true }),
    })
    const id = String(repo.id)
    const branch = String(repo.default_branch || 'main')
    await gitlab(`/projects/${id}/repository/files/${encodeURIComponent(opts.filename)}`, opts.token, {
      method: 'POST',
      body: JSON.stringify({ branch, content: opts.code, commit_message: 'Add Code Tinder export' }),
    })
    return { label: String(repo.path_with_namespace || name), url: String(repo.web_url || '') }
  }
  const user = await bitbucket('/user', opts.token)
  const workspace = String(user.username || '')
  if (!workspace) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket did not return a workspace username')
  const repo = await bitbucket(`/repositories/${workspace}/${name}`, opts.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scm: 'git', is_private: true }),
  })
  const form = new FormData()
  form.set('message', 'Add Code Tinder export')
  form.set(opts.filename, opts.code)
  const srcRes = await fetch(`https://api.bitbucket.org/2.0/repositories/${workspace}/${name}/src`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.token}` },
    body: form,
  })
  if (!srcRes.ok) {
    const payload = await readJson(srcRes)
    providerError('bitbucket', srcRes.status, payload)
  }
  const links = repo.links as { html?: { href?: string } } | undefined
  return { label: String(repo.full_name || `${workspace}/${name}`), url: String(links?.html?.href || '') }
}
