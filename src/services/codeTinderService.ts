// Service boundary for Code Tinder. Persistence is on the server.
// Generation goes through the API: Grok bots when configured, labelled fixtures otherwise.
// Shipping still uses development fixtures. Validation runs the Phase 4 sandbox.
import type { Candidate, Challenge, Provider, ScenarioKey, Session, Shipment, ValidationReport } from '../lib/types'
import { MOCK_ENVIRONMENT, MOCK_REPORTS, SCENARIO_META, SCENARIOS } from '../mock/scenarios'

export interface GenerateRequest {
  session: Session
  roundIndex: number
  /** Improvement prompt, plus prior candidates + findings in a real backend. */
  prompt?: string
  previous: Candidate[]
}

export interface ValidationProgress {
  stage: number
  log: string
}

export interface CodeTinderService {
  mode: 'mock' | 'live'
  connectProvider(provider: Provider): Promise<{ account: string }>
  generate(req: GenerateRequest): Promise<Candidate[]>
  validate(candidate: Candidate, challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<ValidationReport>
  ship(session: Session, candidate: Candidate, target: Shipment['kind']): Promise<Omit<Shipment, 'at'>>
}

export const VALIDATION_STAGES = ['Sandbox', 'Existing tests', 'Edge cases', 'Execute', 'Quality', 'Seal']

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Picks the closest mock scenario for a free-text project brief. */
export function matchProjectScenario(text: string): { scenario: ScenarioKey; matches: boolean } {
  return { scenario: 'landing', matches: /landing|habit|marketing|homepage/i.test(text) }
}

export { SCENARIO_META }

const mockService: CodeTinderService = {
  mode: 'mock',
  async connectProvider() {
    await wait(900)
    return { account: 'alex-dev' }
  },
  async ship(session, candidate, target) {
    await wait(1400)
    const n = session.challenge.issue?.number ?? 0
    const slug = candidate.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    if (target === 'pr' || target === 'mr')
      return { kind: target, label: `${target === 'mr' ? 'MR !' : 'PR #'}${151 + session.number}`, url: '#', branch: `codetinder/fix-${n}-${slug}` }
    if (target === 'repo') return { kind: 'repo', label: `alex-dev/streaky-${slug}`, url: '#' }
    return { kind: 'zip', label: `streaky-${slug}.zip`, url: '#' }
  },
  async generate({ session, roundIndex, previous }) {
    await wait(3200)
    const set = SCENARIOS[session.challenge.scenario]
    const improving = roundIndex > 0
    const templates = improving && set.improved ? set.improved : set.initial
    return templates.map(({ parentKey, ...t }, i) => {
      // Link improved candidates back to the earliest prior candidate built from the parent template.
      const parentId = parentKey ? previous.find((c) => c.mockKey === parentKey)?.id : undefined
      return {
        ...t,
        title: improving && !set.improved ? `Refined ${t.title}` : t.title,
        id: `${session.id}-r${roundIndex}-${i}`,
        sessionId: session.id,
        roundIndex,
        parentId,
      }
    })
  },
  async validate(candidate, _challenge, onProgress) {
    const tpl = MOCK_REPORTS[candidate.mockKey]
    const logs = [
      `sandbox ready (simulated)`,
      `running existing tests & examples`,
      `generating ${tpl.tests.filter((t) => t.kind === 'edge').length} edge cases`,
      `executing the suite`,
      `quality checks`,
      `sealing report`,
    ]
    for (let i = 0; i < VALIDATION_STAGES.length; i++) {
      onProgress({ stage: i, log: logs[i] })
      await wait(i === 3 ? 1300 : 650)
    }
    onProgress({ stage: VALIDATION_STAGES.length, log: 'result sealed' })
    return {
      ...tpl,
      tests: tpl.tests.map((t) => ({ ...t })),
      candidateId: candidate.id,
      environment: MOCK_ENVIRONMENT,
      simulated: true,
      finishedAt: new Date().toISOString(),
    }
  },
}

import { api } from '../api/client'

/** Live persistence. Generation is Grok or a labelled fixture fallback. Validation executes in the sandbox. */
const liveService: CodeTinderService = {
  mode: 'live',
  async connectProvider(provider) {
    return mockService.connectProvider(provider)
  },
  async ship(session, candidate, target) {
    return mockService.ship(session, candidate, target)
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
