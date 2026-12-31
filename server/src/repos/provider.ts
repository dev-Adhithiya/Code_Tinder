import { badRequest, forbidden, HttpError, notFound, unauthorized } from '../errors.ts'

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
  if (status === 401) return unauthorized(message)
  if (status === 403) return forbidden(message)
  if (status === 404) return notFound(message)
  return new HttpError(502, 'PROVIDER_ERROR', message)
}

function providerLabel(provider: RepoProvider) {
  return provider === 'github' ? 'GitHub' : provider === 'gitlab' ? 'GitLab' : 'Bitbucket'
}

const LIST_PAGE_SIZE = 100
const LIST_MAX_PAGES = 20
const ISSUE_PAGE_SIZE = 100
const ISSUE_MAX_PAGES = 30

function providerDetail(data: unknown, label: string) {
  if (data && typeof data === 'object') {
    const record = data as { message?: unknown; error?: unknown }
    if (typeof record.message === 'string' && record.message.trim()) return record.message
    if (typeof record.error === 'string' && record.error.trim()) return record.error
    if (record.error && typeof record.error === 'object' && 'message' in record.error) {
      const nested = (record.error as { message?: unknown; detail?: unknown }).message
      if (typeof nested === 'string' && nested.trim()) return nested
    }
  }
  return `${label} request failed`
}

async function providerRequest(url: string, init: RequestInit, label: string) {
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
      throw providerError(res.status, `${label}: ${providerDetail(data, label)}`)
    }
    return { data, headers: res.headers }
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw new HttpError(502, 'PROVIDER_ERROR', `${label} could not be reached`)
  } finally {
    clearTimeout(timer)
  }
}

async function providerFetch(url: string, init: RequestInit, label: string) {
  const { data } = await providerRequest(url, init, label)
  return data
}

async function providerText(url: string, init: RequestInit, label: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const res = await fetch(url, { ...init, redirect: 'error', signal: controller.signal })
    const text = await res.text()
    if (!res.ok) {
      let data: unknown = null
      try {
        data = text ? JSON.parse(text) : null
      } catch {
        data = { message: text.slice(0, 240) }
      }
      throw providerError(res.status, `${label}: ${providerDetail(data, label)}`)
    }
    return text
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw new HttpError(502, 'PROVIDER_ERROR', `${label} could not be reached`)
  } finally {
    clearTimeout(timer)
  }
}

async function providerFetchOrNull(url: string, init: RequestInit, label: string) {
  try {
    return await providerFetch(url, init, label)
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return null
    throw err
  }
}

function requireIssueList(data: unknown, label: string): unknown[] {
  if (!Array.isArray(data)) throw new HttpError(502, 'PROVIDER_ERROR', `${label}: issues response was not a list`)
  return data
}

function requireRepoList(data: unknown, label: string): unknown[] {
  if (!Array.isArray(data)) throw new HttpError(502, 'PROVIDER_ERROR', `${label}: repositories response was not a list`)
  return data
}

function topLanguage(data: unknown, label: string) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(502, 'PROVIDER_ERROR', `${label}: languages response was invalid`)
  }
  const ranked = Object.entries(data as Record<string, unknown>)
    .map(([name, share]) => [name, Number(share)] as const)
    .filter(([name, share]) => name.trim() && Number.isFinite(share))
    .sort((a, b) => b[1] - a[1])
  return ranked[0]?.[0] || 'Unknown'
}

function withHttps(raw: string) {
  if (/^https?:\/\//i.test(raw)) return raw
  if (/^(www\.)?(github\.com|gitlab\.com|bitbucket\.org)\//i.test(raw)) return `https://${raw}`
  return raw
}

export function parseRepoRef(provider: RepoProvider, raw: string) {
  const input = withHttps(raw.trim()).replace(/\.git$/i, '')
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
  const parts = path.split('/').filter(Boolean).map((part) => part.replace(/\.git$/i, ''))
  if (provider === 'github' || provider === 'bitbucket') {
    if (parts.length < 2) throw badRequest('Use owner/repository or a full repository URL')
    return { owner: parts[0], name: parts[1], fullName: `${parts[0]}/${parts[1]}` }
  }
  const gitlabParts = parts[0] === '-' ? [] : parts.includes('-') ? parts.slice(0, parts.indexOf('-')) : parts
  if (gitlabParts.length < 2) throw badRequest('Use group/project or a full GitLab URL')
  return { owner: gitlabParts.slice(0, -1).join('/'), name: gitlabParts[gitlabParts.length - 1], fullName: gitlabParts.join('/') }
}

export function parseIssueNumber(provider: RepoProvider, raw: string) {
  const input = withHttps(raw.trim())
  let path = input
  if (/^https?:\/\//i.test(input)) {
    try {
      path = new URL(input).pathname
    } catch {
      return null
    }
  }
  const match =
    provider === 'gitlab'
      ? path.match(/\/-\/issues\/(\d+)/i) || path.match(/\/issues\/(\d+)/i)
      : path.match(/\/issues\/(\d+)/i)
  if (!match) return null
  const number = Number(match[1])
  return Number.isInteger(number) && number > 0 ? number : null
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

export async function lookupRepo(provider: RepoProvider, repo: string, token?: string | null): Promise<ConnectedRepo> {
  const ref = parseRepoRef(provider, repo)
  if (provider === 'github') {
    const data = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}`, { headers: githubHeaders(token) }, 'GitHub')) as Record<string, unknown>
    const owner = data.owner && typeof data.owner === 'object' ? String((data.owner as { login?: string }).login || ref.owner) : ref.owner
    return {
      provider,
      account: owner,
      fullName: String(data.full_name || ref.fullName),
      defaultBranch: String(data.default_branch || 'main'),
      language: String(data.language || 'Unknown'),
      url: String(data.html_url || `https://github.com/${ref.fullName}`),
      private: Boolean(data.private),
    }
  }
  if (provider === 'gitlab') {
    const projectPath = encodeURIComponent(ref.fullName)
    const data = (await providerFetch(`https://gitlab.com/api/v4/projects/${projectPath}`, { headers: gitlabHeaders(token) }, 'GitLab')) as Record<string, unknown>
    const languages = await providerFetch(`https://gitlab.com/api/v4/projects/${projectPath}/languages`, { headers: gitlabHeaders(token) }, 'GitLab')
    const namespace = data.namespace && typeof data.namespace === 'object' ? String((data.namespace as { full_path?: string }).full_path || ref.owner) : ref.owner
    return {
      provider,
      account: namespace,
      fullName: String(data.path_with_namespace || ref.fullName),
      defaultBranch: String(data.default_branch || 'main'),
      language: topLanguage(languages, 'GitLab'),
      url: String(data.web_url || `https://gitlab.com/${ref.fullName}`),
      private: data.visibility !== 'public',
    }
  }
  const data = (await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}`, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as Record<string, unknown>
  const workspace = data.workspace && typeof data.workspace === 'object' ? String((data.workspace as { slug?: string }).slug || ref.owner) : ref.owner
  const main = data.mainbranch && typeof data.mainbranch === 'object' ? String((data.mainbranch as { name?: string }).name || 'main') : 'main'
  const links = data.links && typeof data.links === 'object' ? (data.links as { html?: { href?: string } }) : null
  return {
    provider,
    account: workspace,
    fullName: String(data.full_name || ref.fullName),
    defaultBranch: main,
    language: String(data.language || 'Unknown'),
    url: String(links?.html?.href || `https://bitbucket.org/${ref.fullName}`),
    private: Boolean(data.is_private),
  }
}

function mapGithubIssue(item: unknown): RepoIssue | null {
  if (!item || typeof item !== 'object') return null
  if ((item as { pull_request?: unknown }).pull_request) return null
  const issue = item as { number: number; title?: string; body?: string; labels?: { name?: string }[]; html_url?: string; state?: string }
  if (!Number.isInteger(issue.number)) return null
  return {
    number: issue.number,
    title: String(issue.title || `Issue ${issue.number}`),
    body: String(issue.body || issue.title || ''),
    labels: (issue.labels || []).map((label) => String(label.name || '')).filter(Boolean),
    url: String(issue.html_url || ''),
  }
}

function mapGitlabIssue(item: unknown): RepoIssue | null {
  if (!item || typeof item !== 'object') return null
  const issue = item as { iid: number; title?: string; description?: string; labels?: string[]; web_url?: string }
  if (!Number.isInteger(issue.iid)) return null
  return {
    number: issue.iid,
    title: String(issue.title || `Issue ${issue.iid}`),
    body: String(issue.description || issue.title || ''),
    labels: (issue.labels || []).map(String),
    url: String(issue.web_url || ''),
  }
}

function mapBitbucketIssue(item: unknown): RepoIssue | null {
  if (!item || typeof item !== 'object') return null
  const issue = item as { id: number; title?: string; content?: { raw?: string }; links?: { html?: { href?: string } } }
  if (!Number.isInteger(issue.id)) return null
  return {
    number: issue.id,
    title: String(issue.title || `Issue ${issue.id}`),
    body: String(issue.content?.raw || issue.title || ''),
    labels: [],
    url: String(issue.links?.html?.href || ''),
  }
}

function gitlabNextPage(headers: Headers, current: number) {
  const next = Number(headers.get('x-next-page') || '')
  if (!Number.isInteger(next) || next <= current) return null
  return next
}

function requireOpenIssue(issue: RepoIssue | null, state: string | undefined, openStates: string[], label: string) {
  if (!issue) throw notFound(`${label}: that issue was not found`)
  if (state && !openStates.includes(state.toLowerCase())) throw badRequest(`${label}: that issue is not open`)
  return issue
}

export async function listIssues(provider: RepoProvider, fullName: string, token?: string | null): Promise<RepoIssue[]> {
  const ref = parseRepoRef(provider, fullName)
  if (provider === 'github') {
    const issues: RepoIssue[] = []
    let url: string | null = `https://api.github.com/repos/${ref.owner}/${ref.name}/issues?state=open&per_page=${ISSUE_PAGE_SIZE}`
    for (let page = 0; url && page < ISSUE_MAX_PAGES; page++) {
      const { data, headers } = await providerRequest(url, { headers: githubHeaders(token) }, 'GitHub')
      for (const item of requireIssueList(data, 'GitHub')) {
        const mapped = mapGithubIssue(item)
        if (mapped) issues.push(mapped)
      }
      url = githubNextUrl(headers.get('link'))
    }
    return issues
  }
  if (provider === 'gitlab') {
    const issues: RepoIssue[] = []
    let page: number | null = 1
    while (page && page <= ISSUE_MAX_PAGES) {
      const { data, headers } = await providerRequest(
        `https://gitlab.com/api/v4/projects/${encodeURIComponent(ref.fullName)}/issues?state=opened&per_page=${ISSUE_PAGE_SIZE}&page=${page}`,
        { headers: gitlabHeaders(token) },
        'GitLab',
      )
      for (const item of requireIssueList(data, 'GitLab')) {
        const mapped = mapGitlabIssue(item)
        if (mapped) issues.push(mapped)
      }
      page = gitlabNextPage(headers, page)
    }
    return issues
  }
  const issues: RepoIssue[] = []
  let next: string | null =
    `https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/issues?pagelen=50&q=${encodeURIComponent('state="new" OR state="open"')}`
  for (let page = 0; next && page < ISSUE_MAX_PAGES; page++) {
    const data = (await providerFetch(next, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as { values?: unknown[]; next?: unknown }
    for (const item of requireIssueList(data.values, 'Bitbucket')) {
      const mapped = mapBitbucketIssue(item)
      if (mapped) issues.push(mapped)
    }
    next = typeof data.next === 'string' ? nextUrl(data.next, 'api.bitbucket.org') : null
  }
  return issues
}

export async function getIssue(provider: RepoProvider, fullName: string, number: number, token?: string | null): Promise<RepoIssue> {
  const ref = parseRepoRef(provider, fullName)
  if (!Number.isInteger(number) || number < 1) throw badRequest('issue number is invalid')
  if (provider === 'github') {
    const data = await providerFetch(
      `https://api.github.com/repos/${ref.owner}/${ref.name}/issues/${number}`,
      { headers: githubHeaders(token) },
      'GitHub',
    )
    const state = data && typeof data === 'object' ? String((data as { state?: string }).state || '') : ''
    return requireOpenIssue(mapGithubIssue(data), state, ['open'], 'GitHub')
  }
  if (provider === 'gitlab') {
    const data = await providerFetch(
      `https://gitlab.com/api/v4/projects/${encodeURIComponent(ref.fullName)}/issues/${number}`,
      { headers: gitlabHeaders(token) },
      'GitLab',
    )
    const state = data && typeof data === 'object' ? String((data as { state?: string }).state || '') : ''
    return requireOpenIssue(mapGitlabIssue(data), state, ['opened'], 'GitLab')
  }
  const data = await providerFetch(
    `https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/issues/${number}`,
    { headers: bitbucketHeaders(token) },
    'Bitbucket',
  )
  const state = data && typeof data === 'object' ? String((data as { state?: string }).state || '') : ''
  return requireOpenIssue(mapBitbucketIssue(data), state, ['new', 'open'], 'Bitbucket')
}

function nextUrl(raw: string | null | undefined, hostname: string) {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.hostname !== hostname) return null
    return url.toString()
  } catch {
    return null
  }
}

function githubNextUrl(header: string | null) {
  if (!header) return null
  for (const part of header.split(',')) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="?next"?/i)
    if (match) return nextUrl(match[1], 'api.github.com')
  }
  return null
}

function mapListedGithubRepo(item: unknown): ConnectedRepo | null {
  if (!item || typeof item !== 'object') return null
  const data = item as Record<string, unknown>
  const fullName = String(data.full_name || '')
  if (!fullName.includes('/')) return null
  const owner = data.owner && typeof data.owner === 'object' ? String((data.owner as { login?: string }).login || fullName.split('/')[0]) : fullName.split('/')[0]
  return {
    provider: 'github',
    account: owner,
    fullName,
    defaultBranch: String(data.default_branch || 'main'),
    language: String(data.language || 'Unknown'),
    url: String(data.html_url || `https://github.com/${fullName}`),
    private: Boolean(data.private),
  }
}

function mapListedGitlabRepo(item: unknown): ConnectedRepo | null {
  if (!item || typeof item !== 'object') return null
  const data = item as Record<string, unknown>
  const fullName = String(data.path_with_namespace || '')
  if (!fullName.includes('/')) return null
  const namespace = data.namespace && typeof data.namespace === 'object' ? String((data.namespace as { full_path?: string }).full_path || fullName.split('/').slice(0, -1).join('/')) : fullName.split('/').slice(0, -1).join('/')
  return {
    provider: 'gitlab',
    account: namespace,
    fullName,
    defaultBranch: String(data.default_branch || 'main'),
    language: 'Unknown',
    url: String(data.web_url || `https://gitlab.com/${fullName}`),
    private: data.visibility !== 'public',
  }
}

function mapListedBitbucketRepo(item: unknown): ConnectedRepo | null {
  if (!item || typeof item !== 'object') return null
  const data = item as Record<string, unknown>
  const fullName = String(data.full_name || '')
  if (!fullName.includes('/')) return null
  const workspace = data.workspace && typeof data.workspace === 'object' ? String((data.workspace as { slug?: string }).slug || fullName.split('/')[0]) : fullName.split('/')[0]
  const main = data.mainbranch && typeof data.mainbranch === 'object' ? String((data.mainbranch as { name?: string }).name || 'main') : 'main'
  const links = data.links && typeof data.links === 'object' ? (data.links as { html?: { href?: string } }) : null
  return {
    provider: 'bitbucket',
    account: workspace,
    fullName,
    defaultBranch: main,
    language: String(data.language || 'Unknown'),
    url: String(links?.html?.href || `https://bitbucket.org/${fullName}`),
    private: Boolean(data.is_private),
  }
}

async function listGithubRepos(token: string): Promise<ConnectedRepo[]> {
  const repos: ConnectedRepo[] = []
  let url: string | null = `https://api.github.com/user/repos?per_page=${LIST_PAGE_SIZE}`
  for (let page = 0; url && page < LIST_MAX_PAGES; page++) {
    const { data, headers } = await providerRequest(url, { headers: githubHeaders(token) }, 'GitHub')
    for (const item of requireRepoList(data, 'GitHub')) {
      const mapped = mapListedGithubRepo(item)
      if (mapped) repos.push(mapped)
    }
    url = githubNextUrl(headers.get('link'))
  }
  return repos
}

async function listGitlabRepos(token: string): Promise<ConnectedRepo[]> {
  const repos: ConnectedRepo[] = []
  let page = 1
  while (page && page <= LIST_MAX_PAGES) {
    const { data, headers } = await providerRequest(
      `https://gitlab.com/api/v4/projects?membership=true&per_page=${LIST_PAGE_SIZE}&page=${page}`,
      { headers: gitlabHeaders(token) },
      'GitLab',
    )
    for (const item of requireRepoList(data, 'GitLab')) {
      const mapped = mapListedGitlabRepo(item)
      if (mapped) repos.push(mapped)
    }
    const next = Number(headers.get('x-next-page') || '')
    if (!Number.isInteger(next) || next <= page) break
    page = next
  }
  return repos
}

function bitbucketWorkspaceSlug(item: unknown) {
  if (!item || typeof item !== 'object') return ''
  const slug = (item as { slug?: unknown }).slug
  if (typeof slug === 'string' && slug.trim()) return slug.trim()
  const nested = (item as { workspace?: { slug?: unknown } }).workspace?.slug
  return typeof nested === 'string' ? nested.trim() : ''
}

async function bitbucketCollection(url: string, token: string) {
  const items: unknown[] = []
  let next: string | null = url
  for (let page = 0; next && page < LIST_MAX_PAGES; page++) {
    const data = (await providerFetch(next, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as { values?: unknown; next?: unknown }
    if (!Array.isArray(data.values)) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket: response was not a list')
    items.push(...data.values)
    next = typeof data.next === 'string' ? nextUrl(data.next, 'api.bitbucket.org') : null
  }
  return items
}

async function listBitbucketWorkspaces(token: string) {
  try {
    const items = await bitbucketCollection('https://api.bitbucket.org/2.0/user/workspaces?pagelen=100', token)
    const slugs = items.map(bitbucketWorkspaceSlug).filter(Boolean)
    if (items.length && !slugs.length) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket: workspaces response was missing slugs')
    return slugs
  } catch (first) {
    try {
      const items = await bitbucketCollection('https://api.bitbucket.org/2.0/workspaces?role=member&pagelen=100', token)
      const slugs = items.map(bitbucketWorkspaceSlug).filter(Boolean)
      if (items.length && !slugs.length) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket: workspaces response was missing slugs')
      return slugs
    } catch (second) {
      throw second instanceof HttpError ? second : first
    }
  }
}

async function listBitbucketRepos(token: string): Promise<ConnectedRepo[]> {
  const workspaces = await listBitbucketWorkspaces(token)
  const repos: ConnectedRepo[] = []
  for (const workspace of workspaces) {
    const items = await bitbucketCollection(`https://api.bitbucket.org/2.0/repositories/${encodeURIComponent(workspace)}?pagelen=100`, token)
    for (const item of items) {
      const mapped = mapListedBitbucketRepo(item)
      if (mapped) repos.push(mapped)
    }
  }
  return repos
}

export async function listRepos(provider: RepoProvider, token: string): Promise<ConnectedRepo[]> {
  if (!token.trim()) throw unauthorized(`Save a ${providerLabel(provider)} access token in Settings before listing repositories`)
  if (provider === 'github') return listGithubRepos(token)
  if (provider === 'gitlab') return listGitlabRepos(token)
  return listBitbucketRepos(token)
}

export function safeRepoPath(path: string) {
  const cleaned = path.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!cleaned || cleaned.includes('..') || /[?#]/.test(cleaned)) throw badRequest('File path is invalid')
  return cleaned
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
  const path = safeRepoPath(input.path)
  const githubPath = path.split('/').map(encodeURIComponent).join('/')
  if (input.provider === 'github') {
    const contentsUrl = (branch: string) =>
      `https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${githubPath}?ref=${encodeURIComponent(branch)}`
    const existing = await providerFetchOrNull(contentsUrl(input.branch), { headers: githubHeaders(input.token) }, 'GitHub')
    let sha = existing && typeof existing === 'object' ? (existing as { sha?: string }).sha : undefined
    if (!existing && input.startBranch && input.branch !== input.startBranch) {
      const branchLookup = await providerFetchOrNull(
        `https://api.github.com/repos/${ref.owner}/${ref.name}/git/ref/heads/${encodeURIComponent(input.branch)}`,
        { headers: githubHeaders(input.token) },
        'GitHub',
      )
      if (!branchLookup) {
        const base = await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/git/ref/heads/${encodeURIComponent(input.startBranch)}`, { headers: githubHeaders(input.token) }, 'GitHub')
        const baseSha = (base as { object?: { sha?: string } }).object?.sha
        if (!baseSha) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return the base branch')
        await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/git/refs`, {
          method: 'POST',
          headers: { ...githubHeaders(input.token), 'Content-Type': 'application/json' },
          body: JSON.stringify({ ref: `refs/heads/${input.branch}`, sha: baseSha }),
        }, 'GitHub')
      }
      const onBranch = await providerFetchOrNull(contentsUrl(input.branch), { headers: githubHeaders(input.token) }, 'GitHub')
      if (onBranch && typeof onBranch === 'object') sha = (onBranch as { sha?: string }).sha
    }
    const saved = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${githubPath}`, {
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
      path,
      url: String(saved.content?.html_url || `https://github.com/${ref.fullName}/blob/${input.branch}/${path}`),
    }
  }
  if (input.provider === 'gitlab') {
    const project = encodeURIComponent(ref.fullName)
    const branch = input.branch
    let action: 'create' | 'update' = 'create'
    try {
      await providerFetch(`https://gitlab.com/api/v4/projects/${project}/repository/files/${encodeURIComponent(path)}?ref=${encodeURIComponent(branch)}`, { headers: gitlabHeaders(input.token) }, 'GitLab')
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
        actions: [{ action, file_path: path, content: input.content }],
      }),
    }, 'GitLab')
    return {
      provider: input.provider,
      fullName: ref.fullName,
      branch,
      path,
      url: `https://gitlab.com/${ref.fullName}/-/blob/${branch}/${path}`,
    }
  }
  const form = new URLSearchParams()
  form.set('message', input.message)
  form.set('branch', input.branch)
  if (input.startBranch && input.startBranch !== input.branch) form.set('parents', input.startBranch)
  form.set(path, input.content)
  await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/src`, {
    method: 'POST',
    headers: { ...bitbucketHeaders(input.token), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  }, 'Bitbucket')
  return {
    provider: input.provider,
    fullName: ref.fullName,
    branch: input.branch,
    path,
    url: `https://bitbucket.org/${ref.fullName}/src/${input.branch}/${path}`,
  }
}

export function repoSlug(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug || 'code-tinder-project'
}

export async function createGithubRepo(token: string, name: string, description = 'Created from Code Tinder') {
  const data = (await providerFetch('https://api.github.com/user/repos', {
    method: 'POST',
    headers: { ...githubHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: repoSlug(name),
      private: true,
      auto_init: true,
      description,
    }),
  }, 'GitHub')) as { full_name?: string; html_url?: string; default_branch?: string; owner?: { login?: string } }
  return {
    fullName: String(data.full_name),
    url: String(data.html_url),
    defaultBranch: String(data.default_branch || 'main'),
    account: String(data.owner?.login || ''),
  }
}

async function bitbucketWorkspace(token: string, account: string) {
  const data = (await providerFetch('https://api.bitbucket.org/2.0/workspaces?role=member&pagelen=50', {
    headers: bitbucketHeaders(token),
  }, 'Bitbucket')) as { values?: Array<{ slug?: string }> }
  const slug = data.values?.find((item) => item.slug)?.slug
  return String(slug || account || '')
}

export async function createRemoteRepo(provider: RepoProvider, token: string, name: string, account = '') {
  const slug = repoSlug(name)
  if (provider === 'github') return createGithubRepo(token, slug)
  if (provider === 'gitlab') {
    const data = (await providerFetch('https://gitlab.com/api/v4/projects', {
      method: 'POST',
      headers: { ...gitlabHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: slug,
        path: slug,
        visibility: 'private',
        initialize_with_readme: true,
        description: 'Created from Code Tinder',
      }),
    }, 'GitLab')) as { path_with_namespace?: string; web_url?: string; default_branch?: string; namespace?: { path?: string } }
    return {
      fullName: String(data.path_with_namespace),
      url: String(data.web_url),
      defaultBranch: String(data.default_branch || 'main'),
      account: String(data.namespace?.path || account),
    }
  }
  const workspace = await bitbucketWorkspace(token, account)
  if (!workspace) throw badRequest('Bitbucket workspace is missing')
  const data = (await providerFetch(`https://api.bitbucket.org/2.0/repositories/${encodeURIComponent(workspace)}/${encodeURIComponent(slug)}`, {
    method: 'POST',
    headers: { ...bitbucketHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ scm: 'git', is_private: true, description: 'Created from Code Tinder' }),
  }, 'Bitbucket')) as { full_name?: string; links?: { html?: { href?: string } }; mainbranch?: { name?: string } }
  return {
    fullName: String(data.full_name || `${workspace}/${slug}`),
    url: String(data.links?.html?.href || `https://bitbucket.org/${workspace}/${slug}`),
    defaultBranch: String(data.mainbranch?.name || 'main'),
    account: workspace,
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

const SOURCE_FILE = /\.(js|mjs|cjs|ts|tsx|jsx|py|go|java|rs|json|md|css|html|txt)$/i
const SKIP_PATH = /(^|\/)(node_modules|dist|build|\.git|vendor|coverage)(\/|$)/

export interface RepoFile {
  path: string
  type: 'file' | 'dir'
}

function keepRepoPath(path: string) {
  return Boolean(path) && !SKIP_PATH.test(path) && (path.endsWith('/') || SOURCE_FILE.test(path) || !path.includes('.'))
}

export async function listRepoFiles(provider: RepoProvider, fullName: string, token: string | null | undefined, branch: string): Promise<RepoFile[]> {
  const ref = parseRepoRef(provider, fullName)
  if (provider === 'github') {
    const data = (await providerFetch(
      `https://api.github.com/repos/${ref.owner}/${ref.name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: githubHeaders(token) },
      'GitHub',
    )) as { tree?: Array<{ path?: string; type?: string }> }
    return (data.tree || [])
      .filter((item) => item.type === 'blob' && item.path && keepRepoPath(item.path) && SOURCE_FILE.test(item.path))
      .slice(0, 200)
      .map((item) => ({ path: String(item.path), type: 'file' as const }))
  }
  if (provider === 'gitlab') {
    const project = encodeURIComponent(ref.fullName)
    const files: RepoFile[] = []
    for (let page = 1; page <= 5 && files.length < 200; page += 1) {
      const data = (await providerFetch(
        `https://gitlab.com/api/v4/projects/${project}/repository/tree?ref=${encodeURIComponent(branch)}&recursive=true&per_page=100&page=${page}`,
        { headers: gitlabHeaders(token) },
        'GitLab',
      )) as Array<{ path?: string; type?: string }>
      if (!Array.isArray(data) || !data.length) break
      for (const item of data) {
        if (item.type === 'blob' && item.path && SOURCE_FILE.test(item.path) && keepRepoPath(item.path)) {
          files.push({ path: item.path, type: 'file' })
        }
      }
      if (data.length < 100) break
    }
    return files.slice(0, 200)
  }
  const files: RepoFile[] = []
  const queue = ['']
  while (queue.length && files.length < 200) {
    const dir = queue.shift() || ''
    const url = dir
      ? `https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/src/${encodeURIComponent(branch)}/${dir}?pagelen=100`
      : `https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/src/${encodeURIComponent(branch)}/?pagelen=100`
    const data = (await providerFetch(url, { headers: bitbucketHeaders(token) }, 'Bitbucket')) as {
      values?: Array<{ path?: string; type?: string }>
    }
    for (const item of data.values || []) {
      const path = String(item.path || '')
      if (!keepRepoPath(path)) continue
      if (item.type === 'commit_directory') queue.push(path)
      else if (SOURCE_FILE.test(path)) files.push({ path, type: 'file' })
    }
  }
  return files.slice(0, 200)
}

export async function readRepoFile(provider: RepoProvider, fullName: string, token: string | null | undefined, branch: string, path: string) {
  const cleaned = safeRepoPath(path)
  const ref = parseRepoRef(provider, fullName)
  if (provider === 'github') {
    const data = (await providerFetch(
      `https://api.github.com/repos/${ref.owner}/${ref.name}/contents/${cleaned.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`,
      { headers: githubHeaders(token) },
      'GitHub',
    )) as { type?: string; encoding?: string; content?: string }
    if (data.type && data.type !== 'file') throw badRequest('That path is not a file')
    const raw = data.encoding === 'base64' ? Buffer.from(String(data.content || '').replace(/\n/g, ''), 'base64').toString('utf8') : String(data.content || '')
    return raw.slice(0, 200_000)
  }
  if (provider === 'gitlab') {
    const project = encodeURIComponent(ref.fullName)
    const data = await providerText(
      `https://gitlab.com/api/v4/projects/${project}/repository/files/${encodeURIComponent(cleaned)}/raw?ref=${encodeURIComponent(branch)}`,
      { headers: gitlabHeaders(token) },
      'GitLab',
    )
    return data.slice(0, 200_000)
  }
  const data = await providerText(
    `https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/src/${encodeURIComponent(branch)}/${cleaned}`,
    { headers: bitbucketHeaders(token) },
    'Bitbucket',
  )
  return data.slice(0, 200_000)
}

export async function openChangeRequest(input: {
  provider: RepoProvider
  fullName: string
  token: string
  title: string
  body: string
  head: string
  base: string
}) {
  const ref = parseRepoRef(input.provider, input.fullName)
  if (input.provider === 'github') {
    try {
      const created = (await providerFetch(`https://api.github.com/repos/${ref.owner}/${ref.name}/pulls`, {
        method: 'POST',
        headers: { ...githubHeaders(input.token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: input.title, body: input.body, head: input.head, base: input.base }),
      }, 'GitHub')) as { html_url?: string; number?: number }
      if (!created.html_url) throw new HttpError(502, 'PROVIDER_ERROR', 'GitHub did not return a pull request URL')
      return { url: created.html_url, number: Number(created.number || 0), kind: 'pr' as const }
    } catch (err) {
      if (!(err instanceof HttpError) || err.status !== 422) throw err
      const existing = (await providerFetch(
        `https://api.github.com/repos/${ref.owner}/${ref.name}/pulls?head=${encodeURIComponent(`${ref.owner}:${input.head}`)}&state=open`,
        { headers: githubHeaders(input.token) },
        'GitHub',
      )) as Array<{ html_url?: string; number?: number }>
      const found = Array.isArray(existing) ? existing[0] : null
      if (!found?.html_url) throw err
      return { url: found.html_url, number: Number(found.number || 0), kind: 'pr' as const }
    }
  }
  if (input.provider === 'gitlab') {
    const project = encodeURIComponent(ref.fullName)
    const created = (await providerFetch(`https://gitlab.com/api/v4/projects/${project}/merge_requests`, {
      method: 'POST',
      headers: { ...gitlabHeaders(input.token), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_branch: input.head,
        target_branch: input.base,
        title: input.title,
        description: input.body,
      }),
    }, 'GitLab')) as { web_url?: string; iid?: number }
    if (!created.web_url) throw new HttpError(502, 'PROVIDER_ERROR', 'GitLab did not return a merge request URL')
    return { url: created.web_url, number: Number(created.iid || 0), kind: 'mr' as const }
  }
  const created = (await providerFetch(`https://api.bitbucket.org/2.0/repositories/${ref.owner}/${ref.name}/pullrequests`, {
    method: 'POST',
    headers: { ...bitbucketHeaders(input.token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      description: input.body,
      source: { branch: { name: input.head } },
      destination: { branch: { name: input.base } },
    }),
  }, 'Bitbucket')) as { links?: { html?: { href?: string } }; id?: number }
  const url = created.links?.html?.href
  if (!url) throw new HttpError(502, 'PROVIDER_ERROR', 'Bitbucket did not return a pull request URL')
  return { url, number: Number(created.id || 0), kind: 'pr' as const }
}

export async function identifyAccount(provider: RepoProvider, token: string) {
  if (!token) throw unauthorized('Save a provider token before identifying the account')
  if (provider === 'github') return githubViewer(token)
  if (provider === 'gitlab') {
    const data = (await providerFetch('https://gitlab.com/api/v4/user', { headers: gitlabHeaders(token) }, 'GitLab')) as {
      username?: string
    }
    if (!data.username) throw unauthorized('GitLab token did not identify an account')
    return data.username
  }
  const data = (await providerFetch('https://api.bitbucket.org/2.0/user', { headers: bitbucketHeaders(token) }, 'Bitbucket')) as {
    username?: string
    nickname?: string
    display_name?: string
  }
  const account = data.username || data.nickname || data.display_name
  if (!account) throw unauthorized('Bitbucket token did not identify an account')
  return account
}
