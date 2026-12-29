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
  validate(candidate: Candidate, challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<ValidationReport>
  ship(session: Session, candidate: Candidate, target: Shipment['kind']): Promise<Omit<Shipment, 'at'>>
}

export const VALIDATION_STAGES = ['Sprite', 'Existing tests', 'Edge cases', 'Execute', 'Quality', 'Seal']

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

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
  async ship(session, candidate, target) {
    if (target === 'zip') downloadSource(candidate)
    const shipped = await api.ship(session.id, candidate.id, {
      kind: target,
      label: target === 'zip' ? candidate.filename || 'implementation.txt' : candidate.title,
      url: '',
    })
    if (!shipped.shipped) throw new Error('The server did not record the shipment')
    return { kind: shipped.shipped.kind, label: shipped.shipped.label, url: shipped.shipped.url, branch: shipped.shipped.branch }
  },
  async generate({ session, roundIndex }) {
    const { candidates } = await api.generate(session.id, roundIndex)
    return candidates
  },
  async validate(candidate, _challenge, onProgress) {
    const logs = [
      'checking Sprite',
      'detecting language',
      'preparing remote run',
      'executing the snippet',
      'classifying verdict',
      'sealing report',
    ]
    for (let i = 0; i < VALIDATION_STAGES.length; i++) {
      onProgress({ stage: i, log: logs[i] })
      await wait(i === 3 ? 200 : 80)
    }
    const result = await api.executeValidation(candidate.id)
    onProgress({ stage: VALIDATION_STAGES.length, log: `${result.validation.verdict} in ${result.validation.durationMs}ms` })
    return result.report
  },
}

export const service: CodeTinderService = liveService
