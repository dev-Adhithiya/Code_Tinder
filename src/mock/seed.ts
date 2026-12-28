// MOCK DATA — pre-existing sessions so History, Saved and Insights have content.
import type { Candidate, Challenge, Decision, Round, SavedItem, ScenarioKey, Session, Shipment, ValidationReport } from '../lib/types'
import { MOCK_ENVIRONMENT, MOCK_REPORTS, SCENARIO_META, SCENARIOS } from './scenarios'

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString()

interface Opts {
  id: string
  number: number
  scenario: ScenarioKey
  kind: Challenge['kind']
  createdAt: string
  decisions: Decision[]
  validate: number[]
  status: Round['status']
  sessionStatus: Session['status']
  finalIndex?: number
  repo?: Challenge['repo']
  issueNumber?: number
  shipped?: Omit<Shipment, 'at'>
}

function build(o: Opts) {
  const meta = SCENARIO_META[o.scenario]
  const candidates: Candidate[] = SCENARIOS[o.scenario].initial.map(({ parentKey: _p, ...tpl }, i) => ({
    ...tpl,
    id: `${o.id}-r0-${i}`,
    sessionId: o.id,
    roundIndex: 0,
  }))
  const decisions: Record<string, Decision> = {}
  o.decisions.forEach((d, i) => (decisions[candidates[i].id] = d))
  const reports: Record<string, ValidationReport> = {}
  o.validate.forEach((i) => {
    const c = candidates[i]
    reports[c.id] = { ...MOCK_REPORTS[c.mockKey], candidateId: c.id, environment: MOCK_ENVIRONMENT, simulated: true, finishedAt: o.createdAt }
  })
  const session: Session = {
    id: o.id,
    number: o.number,
    challenge: {
      kind: o.kind,
      title: meta.title,
      description: meta.description,
      language: o.scenario === 'paginate' ? 'python' : 'typescript',
      constraints: meta.constraints,
      expectedBehaviour: meta.expected,
      examples: [],
      repo: o.repo,
      issue: o.issueNumber ? { number: o.issueNumber, title: meta.title, body: meta.description, labels: ['bug'] } : undefined,
      stack: o.kind === 'project' ? 'React' : undefined,
      scenario: o.scenario,
      matchesScenario: true,
    },
    rounds: [
      {
        index: 0,
        kind: 'initial',
        candidateIds: candidates.map((c) => c.id),
        decisions,
        selectedIds: o.validate.map((i) => candidates[i].id),
        reports,
        status: o.status,
        createdAt: o.createdAt,
      },
    ],
    createdAt: o.createdAt,
    updatedAt: o.createdAt,
    status: o.sessionStatus,
    finalCandidateId: o.finalIndex !== undefined ? candidates[o.finalIndex].id : undefined,
    shipped: o.shipped ? { ...o.shipped, at: o.createdAt } : undefined,
  }
  return { session, candidates }
}

export function seedState() {
  const dashboard = build({
    id: 's-past-9', number: 9, scenario: 'dashboard', kind: 'project', createdAt: daysAgo(15),
    decisions: ['like', 'save'], validate: [0, 1], status: 'validated', sessionStatus: 'completed', finalIndex: 1,
    shipped: { kind: 'zip', label: 'analytics-dashboard.zip', url: '#' },
  })
  const discount = build({
    id: 's-past-10', number: 10, scenario: 'discount', kind: 'pr', createdAt: daysAgo(9),
    decisions: ['like', 'reject', 'save'], validate: [0, 1, 2], status: 'validated', sessionStatus: 'completed', finalIndex: 2,
    repo: { provider: 'github', fullName: 'acme/checkout-web', defaultBranch: 'main', language: 'TypeScript' }, issueNumber: 128,
    shipped: { kind: 'pr', label: 'PR #131', url: '#', branch: 'codetinder/fix-128-discount-blank' },
  })
  const paginate = build({
    id: 's-past-11', number: 11, scenario: 'paginate', kind: 'pr', createdAt: daysAgo(2, 3),
    decisions: ['like'], validate: [], status: 'swiping', sessionStatus: 'active',
    repo: { provider: 'gitlab', fullName: 'acme-group/orders-api', defaultBranch: 'develop', language: 'Python' }, issueNumber: 57,
  })
  const all = [dashboard, discount, paginate]
  const sessions: Record<string, Session> = {}
  const candidates: Record<string, Candidate> = {}
  all.forEach(({ session, candidates: cs }) => {
    sessions[session.id] = session
    cs.forEach((c) => (candidates[c.id] = c))
  })
  const saved: SavedItem[] = [
    { candidateId: 's-past-9-r0-1', savedAt: daysAgo(15), via: 'swipe' },
    { candidateId: 's-past-10-r0-2', savedAt: daysAgo(9), via: 'swipe' },
  ]
  return { sessions, candidates, saved, sessionOrder: ['s-past-11', 's-past-10', 's-past-9'] }
}
