// Development fixtures for Phase 2. These are NOT model-generated implementations
// and NOT real execution results. They exist so the product loop can be exercised
// until Phase 3 replaces generation and validation with live systems.
import { MOCK_ENVIRONMENT, MOCK_REPORTS, SCENARIO_META, SCENARIOS, type CandidateTemplate } from '../../src/mock/scenarios.ts'
import type { Challenge, ScenarioKey, ValidationReport } from '../../src/lib/types.ts'
import { takeDeck } from './deck.ts'

export function matchProjectScenario(text: string): { scenario: ScenarioKey; matches: boolean } {
  return { scenario: 'landing', matches: /landing|habit|marketing|homepage/i.test(text) }
}

export function scenarioFor(challenge: Pick<Challenge, 'kind' | 'description' | 'scenario' | 'issue'>): { scenario: ScenarioKey; matches: boolean } {
  if (challenge.scenario && challenge.scenario in SCENARIOS) {
    return { scenario: challenge.scenario, matches: true }
  }
  if (challenge.kind === 'pr') return { scenario: 'cartNaN', matches: false }
  if (challenge.kind === 'code') return { scenario: 'landing', matches: false }
  return matchProjectScenario(challenge.description)
}

export function fixtureCandidates(scenario: ScenarioKey, improving: boolean, size = 6, rank?: (tpl: CandidateTemplate) => number) {
  const set = SCENARIOS[scenario]
  const pool = improving ? [...(set.improved ?? []), ...set.initial] : set.initial
  const seen = new Set<string>()
  const unique = pool.filter((tpl) => {
    if (seen.has(tpl.mockKey)) return false
    seen.add(tpl.mockKey)
    return true
  })
  const ordered = rank ? [...unique].sort((a, b) => rank(b) - rank(a) || a.mockKey.localeCompare(b.mockKey)) : unique
  const templates = rank ? ordered.slice(0, size) : takeDeck(unique, size)
  return { templates, usedImproved: Boolean(improving && templates.some((tpl) => tpl.parentKey)) }
}

export function fixtureReport(mockKey: string, candidateId: string, finishedAt: string): ValidationReport {
  const tpl = MOCK_REPORTS[mockKey] ?? {
    outcome: 'UNCLEAR' as const,
    summary: 'No fixture report exists for this implementation. This is a simulated placeholder, not a real test run.',
    tests: [],
  }
  return {
    ...tpl,
    tests: tpl.tests.map((t) => ({ ...t })),
    candidateId,
    environment: MOCK_ENVIRONMENT,
    simulated: true,
    finishedAt,
  }
}

export { SCENARIO_META, MOCK_ENVIRONMENT }
