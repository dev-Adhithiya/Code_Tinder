// Service boundary for Code Tinder. Persistence is on the server.
// Generation requires a configured LLM. Validation runs the sandbox.
import type { Candidate, Challenge, Provider, ScenarioKey, Session, Shipment, ValidationReport } from '../lib/types'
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
  connectProvider(provider: Provider): Promise<{ account: string }>
  generate(req: GenerateRequest): Promise<Candidate[]>
  validate(candidate: Candidate, challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<ValidationReport>
  ship(session: Session, candidate: Candidate, target: Shipment['kind'], provider?: Provider): Promise<Shipment>
}

export const VALIDATION_STAGES = ['Sandbox', 'Existing tests', 'Edge cases', 'Execute', 'Quality', 'Seal']

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function matchProjectScenario(text: string): { scenario: ScenarioKey; matches: boolean } {
  return { scenario: 'landing', matches: /landing|habit|marketing|homepage/i.test(text) }
}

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
  async connectProvider() {
    throw new Error('Save a repository and access token on the ship screen before connecting a provider.')
  },
  async ship(session, candidate, target, provider) {
    if (target === 'zip') {
      downloadSource(candidate)
      const shipped = await api.ship(session.id, candidate.id, { kind: 'zip', label: candidate.filename || 'implementation.txt', url: '' })
      if (!shipped.shipped) throw new Error('The download was not recorded')
      return shipped.shipped
    }
    if (!provider) throw new Error('Choose GitHub, GitLab, or Bitbucket')
    const shipped = await api.ship(session.id, candidate.id, { kind: target, label: provider, url: '' }, provider)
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
    const logs = [
      'sandbox ready',
      'detecting language',
      'preparing isolated run',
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
