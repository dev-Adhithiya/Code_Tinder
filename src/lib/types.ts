// Core domain types for Code Tinder. These mirror the shapes a future backend
// (generation, Sprite validation, learning profile) is expected to return.

export type Decision = 'like' | 'reject' | 'save' | 'skip'
export type Outcome = 'BROKE' | 'SURVIVED' | 'UNCLEAR'
export type Language = 'python' | 'typescript' | 'javascript' | 'go' | 'java' | 'rust'

export interface Example {
  input: string
  output: string
}

export type Workflow = 'project' | 'pr'
export type Provider = 'github' | 'gitlab' | 'bitbucket'

export interface Repo {
  provider: Provider
  fullName: string
  defaultBranch: string
  language: string
}

export interface Issue {
  number: number
  title: string
  body: string
  labels: string[]
}

export interface Challenge {
  kind: Workflow
  title: string
  description: string
  language: Language
  stack?: string
  repo?: Repo
  issue?: Issue
  examples: Example[]
  constraints?: string
  expectedBehaviour?: string
  /** Which mock template set the simulated generator uses. */
  scenario: ScenarioKey
  /** False when the user typed a custom brief but the mock served the demo set. */
  matchesScenario: boolean
}

export type ScenarioKey = 'landing' | 'cartNaN' | 'dashboard' | 'discount' | 'paginate'

export interface Candidate {
  id: string
  sessionId: string
  roundIndex: number
  mockKey: string
  title: string
  family: string
  summary: string
  difference: string
  code: string
  filename: string
  codeLang: 'tsx' | 'diff' | 'html'
  stats: { label: string; value: string }[]
  tags: string[]
  strengths: string[]
  tradeoffs: string[]
  parentId?: string
  /** Internal risk pattern id. Used only after decisions for past-mistake matching. */
  pattern?: string
}

export type TestKind = 'example' | 'existing' | 'edge' | 'stress' | 'quality'
export type TestStatus = 'pass' | 'fail' | 'error' | 'timeout'

export interface TestCase {
  name: string
  kind: TestKind
  input: string
  expected: string
  actual?: string
  status: TestStatus
  error?: string
  ms?: number
}

export interface ValidationReport {
  candidateId: string
  outcome: Outcome
  tests: TestCase[]
  summary: string
  improvementHint?: string
  environment: string
  simulated: true
  finishedAt: string
}

export type RoundStatus = 'generating' | 'swiping' | 'reviewing' | 'validating' | 'validated'

export interface Round {
  index: number
  kind: 'initial' | 'improvement'
  prompt?: string
  candidateIds: string[]
  decisions: Record<string, Decision>
  selectedIds: string[]
  reports: Record<string, ValidationReport>
  status: RoundStatus
  createdAt: string
}

export interface Session {
  id: string
  number: number
  challenge: Challenge
  rounds: Round[]
  createdAt: string
  updatedAt: string
  status: 'active' | 'completed'
  finalCandidateId?: string
  shipped?: Shipment
}

export interface Shipment {
  kind: 'pr' | 'mr' | 'zip' | 'repo'
  label: string
  url: string
  branch?: string
  at: string
}

export interface PastMistake {
  pattern: string
  name: string
  sessionTitle: string
  candidateTitle: string
  whyItBroke: string
  failingInput: string
  reviewHint: string
}

export interface SavedItem {
  candidateId: string
  savedAt: string
  via: 'swipe' | 'details'
}

export interface Achievement {
  id: string
  title: string
  description: string
  tone: 'sun' | 'mint' | 'pink' | 'sky' | 'violet' | 'peach'
  icon: 'trophy' | 'star' | 'heart' | 'bug' | 'flask' | 'bolt' | 'pr' | 'sparkle'
}

export type Stage =
  | 'overview'
  | 'generating'
  | 'swipe'
  | 'review'
  | 'compare'
  | 'validating'
  | 'reveal'
  | 'improve'
  | 'ship'
  | 'versions'

export type Route =
  | { name: 'home' }
  | { name: 'explore'; workflow?: Workflow }
  | { name: 'saved' }
  | { name: 'history' }
  | { name: 'insights' }
  | { name: 'profile' }
  | { name: 'compare'; ids: string[]; back: Route }
  | { name: 'session'; sessionId: string; stage?: Stage; compare?: string[]; pick?: string }
