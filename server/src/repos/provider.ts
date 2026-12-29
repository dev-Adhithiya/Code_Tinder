import { badRequest, HttpError, notFound, unauthorized } from '../errors.ts'

export type RepoProvider = 'github' | 'gitlab' | 'bitbucket'

export interface ConnectedRepo {
  provider: RepoProvider
  account: string
  fullName: string
  defaultBranch: string
  language: string
  url: string
  private: boolean
}

export interface RepoIssue {
  number: number
  title: string
  body: string
  labels: string[]
  url: string
}

export interface PushResult {
  provider: RepoProvider
  fullName: string
  branch: string
  url: string
  path: string
}

const PROVIDERS: RepoProvider[] = ['github', 'gitlab', 'bitbucket']

export function isRepoProvider(value: unknown): value is RepoProvider {
  return typeof value === 'string' && PROVIDERS.includes(value as RepoProvider)
}

function providerError(status: number, message: string) {
  if (status === 401 || status === 403) return unauthorized(message)
  if (status === 404) return notFound(message)
  return new HttpError(502, 'PROVIDER_ERROR', message)
}

function providerDetail(data: unknown, fallback: string) {
  if (!data || typeof data !== 'object') return fallback
  const obj = data as { message?: unknown; error?: unknown }
  if (typeof obj.message === 'string' && obj.message.trim()) return obj.message
  if (typeof obj.error === 'string' && obj.error.trim()) return obj.error
  if (obj.error && typeof obj.error === 'object' && 'message' in obj.error) {
    const nested = String((obj.error as { message: unknown }).message || '').trim()
    if (nested) return nested
  }
  return fallback
}

async function providerFetch(url: string, init: RequestInit, label: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const res = await fetch(url, { ...init, redirect: 'error', signal: controller.signal })
    const text = await res.text()
    let data: unknown = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = { message: text.slice(0, 240) }
      }
    }
    if (!res.ok) {
      throw providerError(res.status, `${label}: ${providerDetail(data, `${label} request failed`)}`)
    }
    return data
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw new HttpError(502, 'PROVIDER_ERROR', `${label} could not be reached`)
  } finally {
    clearTimeout(timer)
  }
}

export function parseRepoRef(provider: RepoProvider, raw: string) {
  const input = raw.trim().replace(/\.git$/, '')
  if (!input) throw badRequest('Repository URL is required')
  let path = input
  if (/^https?:\/\//i.test(input)) {
    let url: URL
    try {
      url = new URL(input)
    } catch {
      throw badRequest('Repository URL is invalid')
    }
    const host = url.hostname.toLowerCase()
    const allowed =
      provider === 'github' ? host === 'github.com' || host === 'www.github.com'
      : provider === 'gitlab' ? host === 'gitlab.com' || host === 'www.gitlab.com'
      : host === 'bitbucket.org' || host === 'www.bitbucket.org'
    if (!allowed) throw badRequest(`URL is not a ${provider} repository`)
    path = url.pathname.replace(/^\/+|\/+$/g, '')
  }
  const parts = path.split('/').filter(Boolean)
  if (provider === 'github' || provider === 'bitbucket') {
    if (parts.length < 2) throw badRequest('Use owner/repository or a full repository URL')
    return { owner: parts[0], name: parts[1], fullName: `${parts[0]}/${parts[1]}` }
  }
  const gitlabParts = parts[0] === '-' ? [] : parts.includes('-') ? parts.slice(0, parts.indexOf('-')) : parts
  if (gitlabParts.length < 2) throw badRequest('Use group/project or a full GitLab URL')
  return { owner: gitlabParts.slice(0, -1).join('/'), name: gitlabParts[gitlabParts.length - 1], fullName: gitlabParts.join('/') }
}

function githubHeaders(token?: string | null) {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'code-tinder',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

function gitlabHeaders(token?: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (token) headers['PRIVATE-TOKEN'] = token
  return headers
}

function bitbucketHeaders(token?: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (!token) return headers
  if (token.includes(':')) headers.Authorization = `Basic ${Buffer.from(token).toString('base64')}`
  else headers.Authorization = `Bearer ${token}`
  return headers
}

function requiredField(value: unknown, label: string) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new HttpError(502, 'PROVIDER_ERROR', `${label} was missing from the provider response`)
  return text
}

function topLanguage(weights: Record<string, unknown>) {
  const ranked = Object.entries(weights)
    .map(([name, weight]) => [name, Number(weight)] as const)
    .filter((entry) => entry[0] && Number.isFinite(entry[1]))
    .sort((a, b) => b[1] - a[1])
  return ranked[0]?.[0] || null
}

export async function lookupRepo(provider: RepoProvider, repo: string, token?: string | null): Promise<ConnectedRepo> {
  const ref = parseRepoRef(provider, repo)
  if (provider === 'github') {
    const data = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}`, { headers: githubHeaders(token) }, 'GitHub')) as Record<string, unknown>
    const owner = data.owner && typeof data.owner === 'object' ? requiredField((data.owner as { login?: string }).login, 'GitHub owner') : requiredField(ref.owner, 'GitHub owner')
    let language = typeof data.language === 'string' && data.language.trim() ? data.language.trim() : null
    if (!language) {
      const languages = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/languages`, { headers: githubHeaders(token) }, 'GitHub')) as Record<string, unknown>
      language = topLanguage(languages)
    }
    return {
      provider,
      account: owner,
      fullName: requiredField(data.full_name, 'GitHub full name'),
      defaultBranch: requiredField(data.default_branch, 'GitHub default branch'),
      language: language || 'Unknown',
      url: requiredField(data.html_url, 'GitHub URL'),
      private: Boolean(data.private),
    }
  }
  if (provider === 'gitlab') {
    const data = (await providerFetch(`https://gitlab.com/api/v4/projects/${encodeURIComponent(ref.fullName)}`, { headers: gitlabHeaders(token) }, 'GitLab')) as Record<string, unknown>
    const namespace = data.namespace && typeof data.namespace === 'object' ? requiredField((data.namespace as { full_path?: string }).full_path, 'GitLab namespace') : requiredField(ref.owner, 'GitLab namespace')
    const languages = (await providerFetch(`https://gitlab.com/api/v4/projects/${encodeURIComponent(ref.fullName)}/languages`, { headers: gitlabHeaders(token) }, 'GitLab')) as Record<string, unknown>
    return {
      provider,
      account: namespace,
      fullName: requiredField(data.path_with_namespace, 'GitLab full name'),
      defaultBranch: requiredField(data.default_branch, 'GitLab default branch'),
      language: topLanguage(languages) || 'Unknown',
      url: requiredField(data.web_url, 'GitLab URL'),
      private: data.visibility !== 'public',
    }
  }
  const data = (await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}`, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as Record<string, unknown>
  const workspace = data.workspace && typeof data.workspace === 'object' ? requiredField((data.workspace as { slug?: string }).slug, 'Bitbucket workspace') : requiredField(ref.owner, 'Bitbucket workspace')
  const main = data.mainbranch && typeof data.mainbranch === 'object' ? requiredField((data.mainbranch as { name?: string }).name, 'Bitbucket default branch') : requiredField(null, 'Bitbucket default branch')
  const links = data.links && typeof data.links === 'object' ? (data.links as { html?: { href?: string } }) : null
  return {
    provider,
    account: workspace,
    fullName: requiredField(data.full_name, 'Bitbucket full name'),
    defaultBranch: main,
    language: typeof data.language === 'string' && data.language.trim() ? data.language.trim() : 'Unknown',
    url: requiredField(links?.html?.href, 'Bitbucket URL'),
    private: Boolean(data.is_private),
  }
}

function requiredIssueNumber(value: unknown, label: string) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1) throw new HttpError(502, 'PROVIDER_ERROR', `${label} was missing from the provider response`)
  return number
}

export async function listIssues(provider: RepoProvider, fullName: string, token?: string | null): Promise<RepoIssue[]> {
  const ref = parseRepoRef(provider, fullName)
  if (provider === 'github') {
    const data = await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/issues?state=open&per_page=20`, { headers: githubHeaders(token) }, 'GitHub')
    if (!Array.isArray(data)) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return an issue list')
    return data
      .filter((item) => item && typeof item === 'object' && !(item as { pull_request?: unknown }).pull_request)
      .map((item) => {
        const issue = item as { number?: number; title?: string; body?: string | null; labels?: { name?: string }[]; html_url?: string }
        return {
          number: requiredIssueNumber(issue.number, 'GitHub issue number'),
          title: requiredField(issue.title, 'GitHub issue title'),
          body: typeof issue.body === 'string' ? issue.body : '',
          labels: (issue.labels || []).map((label) => String(label.name || '')).filter(Boolean),
          url: requiredField(issue.html_url, 'GitHub issue URL'),
        }
      })
  }
  if (provider === 'gitlab') {
    const data = await providerFetch(`https://gitlab.com/api/v4/projects/${encodeURIComponent(ref.fullName)}/issues?state=opened&per_page=20`, { headers: gitlabHeaders(token) }, 'GitLab')
    if (!Array.isArray(data)) throw new HttpError(502, 'PROVIDER_ERROR', 'GitLab did not return an issue list')
    return data.map((item) => {
      const issue = item as { iid?: number; title?: string; description?: string | null; labels?: string[]; web_url?: string }
      return {
        number: requiredIssueNumber(issue.iid, 'GitLab issue number'),
        title: requiredField(issue.title, 'GitLab issue title'),
        body: typeof issue.description === 'string' ? issue.description : '',
        labels: (issue.labels || []).map(String),
        url: requiredField(issue.web_url, 'GitLab issue URL'),
      }
    })
  }
  const data = (await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/issues?pagelen=20&q=${encodeURIComponent('state="new" OR state="open"')}`, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as { values?: unknown[] }
  if (!Array.isArray(data.values)) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket did not return an issue list')
  return data.values.map((item) => {
    const issue = item as { id?: number; title?: string; content?: { raw?: string }; links?: { html?: { href?: string } } }
    return {
      number: requiredIssueNumber(issue.id, 'Bitbucket issue number'),
      title: requiredField(issue.title, 'Bitbucket issue title'),
      body: typeof issue.content?.raw === 'string' ? issue.content.raw : '',
      labels: [],
      url: requiredField(issue.links?.html?.href, 'Bitbucket issue URL'),
    }
  })
}

export async function pushFile(input: {
  provider: RepoProvider
  fullName: string
  token: string
  branch: string
  path: string
  content: string
  message: string
  startBranch?: string
}): Promise<PushResult> {
  const ref = parseRepoRef(input.provider, input.fullName)
  if (input.provider === 'github') {
    const existing = await fetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${input.path}?ref=${encodeURIComponent(input.branch)}`, {
      headers: githubHeaders(input.token),
      redirect: 'error',
    })
    let sha: string | undefined
    if (existing.ok) {
      const body = (await existing.json()) as { sha?: string }
      sha = body.sha
    } else if (input.startBranch && input.branch !== input.startBranch) {
      const branchLookup = await fetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/git/ref/heads/${encodeURIComponent(input.branch)}`, {
        headers: githubHeaders(input.token),
        redirect: 'error',
      })
      if (branchLookup.status === 404) {
        const base = await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/git/ref/heads/${encodeURIComponent(input.startBranch)}`, { headers: githubHeaders(input.token) }, 'GitHub')
        const baseSha = (base as { object?: { sha?: string } }).object?.sha
        if (!baseSha) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return the base branch')
        await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/git/refs`, {
          method: 'POST',
          headers: { ...githubHeaders(input.token), 'Content-Type': 'application/json' },
          body: JSON.stringify({ ref: `refs/heads/${input.branch}`, sha: baseSha }),
        }, 'GitHub')
      } else if (!branchLookup.ok) {
        throw providerError(branchLookup.status, 'GitHub: could not read the target branch')
      }
      const onBranch = await fetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${input.path}?ref=${encodeURIComponent(input.branch)}`, {
        headers: githubHeaders(input.token),
        redirect: 'error',
      })
      if (onBranch.ok) sha = ((await onBranch.json()) as { sha?: string }).sha
    } else if (!existing.ok && existing.status !== 404) {
      throw providerError(existing.status, 'GitHub: could not read the target file')
    }
    const saved = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${input.path}`, {
      method: 'PUT',
      headers: { ...githubHeaders(input.token), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: input.message,
        content: Buffer.from(input.content, 'utf8').toString('base64'),
        branch: input.branch,
        sha,
      }),
    }, 'GitHub')) as { content?: { html_url?: string } }
    return {
      provider: input.provider,
      fullName: ref.fullName,
      branch: input.branch,
      path: input.path,
      url: String(saved.content?.html_url || `https://github.com/${ref.fullName}/blob/${input.branch}/${input.path}`),
    }
  }
  if (input.provider === 'gitlab') {
    const project = encodeURIComponent(ref.fullName)
    const branch = input.branch
    let action: 'create' | 'update' = 'create'
    try {
      await providerFetch(`https://gitlab.com/api/v4/projects/${project}/repository/files/${encodeURIComponent(input.path)}?ref=${encodeURIComponent(branch)}`, { headers: gitlabHeaders(input.token) }, 'GitLab')
      action = 'update'
    } catch (err) {
      if (!(err instanceof HttpError) || err.status !== 404) throw err
    }
    await providerFetch(`https://gitlab.com/api/v4/projects/${project}/repository/commits`, {
      method: 'POST',
      headers: { ...gitlabHeaders(input.token), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        branch,
        start_branch: input.startBranch && input.startBranch !== branch ? input.startBranch : undefined,
        commit_message: input.message,
        actions: [{ action, file_path: input.path, content: input.content }],
      }),
    }, 'GitLab')
    return {
      provider: input.provider,
      fullName: ref.fullName,
      branch,
      path: input.path,
      url: `https://gitlab.com/${ref.fullName}/-/blob/${branch}/${input.path}`,
    }
  }
  const form = new URLSearchParams()
  form.set('message', input.message)
  form.set('branch', input.branch)
  if (input.startBranch && input.startBranch !== input.branch) form.set('parents', input.startBranch)
  form.set(input.path, input.content)
  await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/src`, {
    method: 'POST',
    headers: { ...bitbucketHeaders(input.token), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  }, 'Bitbucket')
  return {
    provider: input.provider,
    fullName: ref.fullName,
    branch: input.branch,
    path: input.path,
    url: `https://bitbucket.org/${ref.fullName}/src/${input.branch}/${input.path}`,
  }
}

export async function createGithubRepo(token: string, name: string) {
  const data = (await providerFetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers: { ...githubHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      private: true,
      auto_init: true,
      description: 'Code Tinder connection test repository',
    }),
  }, 'GitHub')) as { full_name?: string; html_url?: string; default_branch?: string; owner?: { login?: string } }
  return {
    fullName: String(data.full_name),
    url: String(data.html_url),
    defaultBranch: requiredField(data.default_branch, 'GitHub default branch'),
    account: String(data.owner?.login || ''),
  }
}

export async function createGithubIssue(token: string, fullName: string, issue: { title: string; body: string; assignee?: string }) {
  const ref = parseRepoRef('github', fullName)
  const data = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/issues`, {
    method: 'POST',
    headers: { ...githubHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: issue.title,
      body: issue.body,
      assignees: issue.assignee ? [issue.assignee] : [],
    }),
  }, 'GitHub')) as { number?: number; html_url?: string; title?: string }
  return { number: Number(data.number), url: String(data.html_url || ''), title: String(data.title || issue.title) }
}

export async function githubViewer(token: string) {
  const data = (await providerFetch('https://api.github.com/user', { headers: githubHeaders(token) }, 'GitHub')) as { login?: string }
  if (!data.login) throw unauthorized('GitHub token did not identify an account')
  return data.login
}
