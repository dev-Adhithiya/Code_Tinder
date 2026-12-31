// Core domain types for Code Tinder. These mirror the shapes a future backend
// (generation, Sprite validation, learning profile) is expected to return.

export type Decision = 'like' | 'reject' | 'save' | 'skip'
export type Outcome = 'BROKE' | 'SURVIVED' | 'UNCLEAR'
export type Language = 'python' | 'typescript' | 'javascript' | 'go' | 'java' | 'rust'

export interface Example {
  input: string
  output: string
}

export type Workflow = 'project' | 'pr' | 'code'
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
  /** Existing source for a feature change. Present when kind is `code`. */
  sourceCode?: string
  sourceFilename?: string
}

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
  /** `user` is submitted source. `generated` is LLM output. */
  origin?: 'user' | 'generated'
  /** `sample` is a short sketch. `full` is the complete implementation written after a like or save. */
  codeStage?: 'sample' | 'full'
  currentVersion?: number
  latestValidation?: ExecutionValidation
  tasteMatch?: TasteMatch
}

export interface TasteMatch {
  score: number
  reason: string
  matchedMemoryCount: number
}

export type MemoryBackendMode = 'pinecone' | 'unconfigured'

export interface TasteProfile {
  preferredTraits: string[]
  avoidedTraits: string[]
  languages: string[]
  prCount: number
  swipeCount: number
  memoryCount: number
  backendMode: MemoryBackendMode
}

export interface TasteMemoryEntry {
  id: string
  source: 'swipe' | 'validation' | 'pr'
  outcome: string
  polarity: 'positive' | 'negative' | 'neutral'
  language: string | null
  title: string
  summary: string
  traits: string[]
  tags: string[]
  createdAt: string
  updatedAt: string
}

export type ExecutionMode = 'sprite-remote'

export interface ExecutionValidation {
  id: string
  implementationId: string
  verdict: Outcome
  mode: ExecutionMode
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number
  summary: string
  language?: string
  createdAt: string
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
  simulated: boolean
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

export interface SessionContext {
  brief: string
  boxUrl?: string
  updatedAt: string
}

export interface SessionMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export interface Session {
  id: string
  number: number
  challengeId?: string
  challenge: Challenge
  rounds: Round[]
  createdAt: string
  updatedAt: string
  status: 'active' | 'paused' | 'completed'
  finalCandidateId?: string
  shipped?: Shipment
  stage?: Stage
  context?: SessionContext
  messages?: SessionMessage[]
}

export interface Shipment {
  kind: 'pr' | 'mr' | 'zip' | 'repo' | 'box'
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
  | 'context'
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
  | { name: 'explore'; workflow?: Workflow; provider?: Provider; repo?: string }
  | { name: 'issue'; provider: Provider; repo: string; number: number }
  | { name: 'saved' }
  | { name: 'history' }
  | { name: 'insights' }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'compare'; ids: string[]; back: Route }
  | { name: 'session'; sessionId: string; stage?: Stage; compare?: string[]; pick?: string }
