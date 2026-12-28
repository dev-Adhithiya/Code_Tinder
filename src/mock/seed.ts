// MOCK DATA — pre-existing sessions so History, Saved and Insights have content.
import type { Candidate, Decision, Round, SavedItem, Session, ValidationReport } from '../lib/types'
import { MOCK_ENVIRONMENT, MOCK_REPORTS, SCENARIO_META, SCENARIOS } from './scenarios'
import type { ScenarioKey } from '../lib/types'

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString()

function build(
  id: string,
  number: number,
  scenario: ScenarioKey,
  title: string,
  createdAt: string,
  decisions: Decision[],
  validate: number[],
  status: Round['status'],
  sessionStatus: Session['status'],
  finalIndex?: number,
) {
  const meta = SCENARIO_META[scenario]
  const candidates: Candidate[] = SCENARIOS[scenario].initial.map(({ parentKey: _p, ...t }, i) => ({
    ...t,
    id: `${id}-r0-${i}`,
    sessionId: id,
    roundIndex: 0,
  }))
  const decisionMap: Record<string, Decision> = {}
  decisions.forEach((d, i) => (decisionMap[candidates[i].id] = d))
  const reports: Record<string, ValidationReport> = {}
  validate.forEach((i) => {
    const c = candidates[i]
    const tpl = MOCK_REPORTS[c.mockKey]
    reports[c.id] = { ...tpl, candidateId: c.id, environment: MOCK_ENVIRONMENT, simulated: true, finishedAt: createdAt }
  })
  const session: Session = {
    id,
    number,
    challenge: {
      title,
      description: meta.description,
      language: 'python',
      entryPath: 'idea',
      examples: meta.examples,
      constraints: meta.constraints,
      expectedBehaviour: meta.expected,
      scenario,
      matchesScenario: true,
    },
    rounds: [
      {
        index: 0,
        kind: 'initial',
        candidateIds: candidates.map((c) => c.id),
        decisions: decisionMap,
        selectedIds: validate.map((i) => candidates[i].id),
        reports,
        status,
        createdAt,
      },
    ],
    createdAt,
    updatedAt: createdAt,
    status: sessionStatus,
    finalCandidateId: finalIndex !== undefined ? candidates[finalIndex].id : undefined,
  }
  return { session, candidates }
}

export function seedState() {
  const parens = build('s-past-9', 9, 'parens', 'Valid Parentheses', daysAgo(15), ['save', 'like'], [0, 1], 'validated', 'completed', 0)
  const twoSum = build('s-past-10', 10, 'twoSum', 'Two Sum', daysAgo(9), ['like', 'reject', 'save'], [0, 1, 2], 'validated', 'completed', 2)
  const intervals = build('s-past-11', 11, 'intervals', 'Merge Intervals', daysAgo(2, 3), ['like'], [], 'swiping', 'active')

  const all = [parens, twoSum, intervals]
  const sessions: Record<string, Session> = {}
  const candidates: Record<string, Candidate> = {}
  all.forEach(({ session, candidates: cs }) => {
    sessions[session.id] = session
    cs.forEach((c) => (candidates[c.id] = c))
  })
  const saved: SavedItem[] = [
    { candidateId: 's-past-9-r0-0', savedAt: daysAgo(15), via: 'swipe' },
    { candidateId: 's-past-10-r0-2', savedAt: daysAgo(9), via: 'swipe' },
  ]
  return { sessions, candidates, saved, sessionOrder: ['s-past-11', 's-past-10', 's-past-9'] }
}
