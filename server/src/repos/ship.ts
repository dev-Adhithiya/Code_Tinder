import { badRequest } from '../errors.ts'
import { getConnection } from './store.ts'
import { isRepoProvider, pushFile, type PushResult, type RepoProvider } from './provider.ts'

const LABELS: Record<RepoProvider, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
}

export function providerLabel(provider: RepoProvider) {
  return LABELS[provider]
}

export function requireRepoProvider(value: unknown): RepoProvider {
  if (!isRepoProvider(value)) throw badRequest('Choose GitHub, GitLab, or Bitbucket')
  return value
}

export function shipPath(filename: string) {
  const cleaned = filename
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part && part !== '.' && part !== '..')
    .join('/')
  return cleaned || 'implementation.txt'
}

export function shipBranch(sessionNumber: number, implementationId: string) {
  const suffix = implementationId.replace(/[^a-zA-Z0-9]/g, '').slice(-8) || 'code'
  return `codetinder/ship-${sessionNumber}-${suffix}`
}

export async function pushImplementation(input: {
  userId: string
  provider: RepoProvider
  sessionNumber: number
  implementationId: string
  title: string
  filename: string
  code: string
  branch?: string
  message?: string
  fullName?: string
  defaultBranch?: string
}): Promise<PushResult> {
  const label = providerLabel(input.provider)
  const connection = getConnection(input.userId, input.provider)
  if (!connection) throw badRequest(`${label} is not connected`)
  if (!connection.token) throw badRequest(`${label} access token is not saved`)
  const fullName = input.fullName || connection.fullName
  if (!fullName) throw badRequest(`Enter a ${label} repository or create a new one`)
  const pushed = await pushFile({
    provider: input.provider,
    fullName,
    token: connection.token,
    branch: input.branch || shipBranch(input.sessionNumber, input.implementationId),
    path: shipPath(input.filename),
    content: input.code,
    message: input.message || `Ship ${input.title} from Code Tinder`,
    startBranch: input.defaultBranch || connection.defaultBranch || 'main',
  })
  if (!pushed.url) throw badRequest(`${label} did not return a URL for the pushed file`)
  return pushed
}
