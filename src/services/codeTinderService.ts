// Service boundary for Code Tinder. Phase 1 ships a MOCK implementation only:
// no LLM is called and no code is executed. A future backend implementation
// should satisfy the same `CodeTinderService` interface.
import type { Candidate, Challenge, ScenarioKey, Session, ValidationReport } from '../lib/types'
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
  generate(req: GenerateRequest): Promise<Candidate[]>
  validate(candidate: Candidate, challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<ValidationReport>
}

export const VALIDATION_STAGES = [
  'Provision sandbox',
  'Run examples',
  'Generate edge cases',
  'Execute tests',
  'Quality checks',
  'Collect results',
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Picks the closest mock scenario for a free-text challenge. */
export function matchScenario(text: string): { scenario: ScenarioKey; matches: boolean } {
  const t = text.toLowerCase()
  if (/substring|repeat/.test(t)) return { scenario: 'substring', matches: true }
  if (/two ?sum/.test(t)) return { scenario: 'twoSum', matches: true }
  if (/interval/.test(t)) return { scenario: 'intervals', matches: true }
  if (/paren|bracket/.test(t)) return { scenario: 'parens', matches: true }
  return { scenario: 'substring', matches: false }
}

export { SCENARIO_META }

const mockService: CodeTinderService = {
  mode: 'mock',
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
      `sprite:boot  python:3.12 sandbox ready (simulated)`,
      `examples     running ${tpl.tests.filter((t) => t.kind === 'example').length} provided examples`,
      `edge-gen     derived ${tpl.tests.filter((t) => t.kind === 'edge').length} edge cases from constraints`,
      `exec         running edge + stress suite`,
      `quality      purity, determinism, input mutation`,
      `collect      sealing report`,
    ]
    for (let i = 0; i < VALIDATION_STAGES.length; i++) {
      onProgress({ stage: i, log: logs[i] })
      await wait(i === 3 ? 1300 : 650)
    }
    onProgress({ stage: VALIDATION_STAGES.length, log: `done         ${candidate.title}: result sealed` })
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

export const service: CodeTinderService = mockService
