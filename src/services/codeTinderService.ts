// Service boundary for Code Tinder. Persistence is on the server.
// Generation requires a configured LLM. Validation requires Sprite.
import type { Candidate, Challenge, Provider, Session, Shipment, ValidationReport } from '../lib/types'
import { api } from '../api/client'

export interface GenerateRequest {
  session: Session
  roundIndex: number
  prompt?: string
  previous: Candidate[]
}

export interface ValidationProgress {
  stage: number
  log: string
}

export interface CodeTinderService {
  mode: 'live'
  connectProvider(provider: Provider, repo: string, token?: string): Promise<{ account: string; fullName: string }>
  generate(req: GenerateRequest): Promise<Candidate[]>
  validate(candidate: Candidate, challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<{ report: ValidationReport; implementation: Candidate }>
  ship(
    session: Session,
    candidate: Candidate,
    target: Shipment['kind'],
    provider?: Provider,
    extras?: { createNew?: boolean; repo?: string; repoName?: string },
  ): Promise<Shipment>
}

export const VALIDATION_STAGES = ['Sprite', 'Result']

function downloadSource(candidate: Candidate) {
  const blob = new Blob([candidate.code], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = candidate.filename || 'implementation.txt'
  link.click()
  URL.revokeObjectURL(url)
}

const liveService: CodeTinderService = {
  mode: 'live',
  async connectProvider(provider, repo, token) {
    const result = await api.connectRepo(provider, { repo, token })
    return { account: result.connection?.account || result.repo.account, fullName: result.repo.fullName }
  },
  async ship(session, candidate, target, provider, extras) {
    if (target === 'box') {
      const shipped = await api.ship(session.id, candidate.id, { kind: 'box', label: candidate.filename || 'implementation.txt', url: '' })
      if (!shipped.shipped?.url || !/^https:\/\//.test(shipped.shipped.url)) {
        throw new Error('Box did not return a file URL')
      }
      return shipped.shipped
    }
    if (target === 'zip') {
      downloadSource(candidate)
      const shipped = await api.ship(session.id, candidate.id, { kind: 'zip', label: candidate.filename || 'implementation.txt', url: '' })
      if (!shipped.shipped) throw new Error('The download was not recorded')
      return shipped.shipped
    }
    const chosen = provider ?? session.challenge.repo?.provider
    if (!chosen) throw new Error('Choose GitHub, GitLab, or Bitbucket')
    const shipped = await api.ship(session.id, candidate.id, { kind: target, label: chosen, url: '' }, chosen, extras)
    if (!shipped.shipped?.url || !/^https:\/\//.test(shipped.shipped.url)) {
      throw new Error('The provider did not return a URL for this push')
    }
    return shipped.shipped
  },
  async generate({ session, roundIndex }) {
    const { candidates } = await api.generate(session.id, roundIndex)
    return candidates
  },
  async validate(candidate, _challenge, onProgress) {
    onProgress({ stage: 0, log: candidate.codeStage === 'sample' ? 'Writing the full implementation, then sending it to Sprite' : 'Sending the snippet to Sprite' })
    const result = await api.executeValidation(candidate.id)
    onProgress({ stage: VALIDATION_STAGES.length, log: `${result.validation.verdict} in ${result.validation.durationMs}ms` })
    return result
  },
}

export const service: CodeTinderService = liveService
