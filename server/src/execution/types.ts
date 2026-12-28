import type { Outcome } from '../../../src/lib/types.ts'

export type ExecutionMode = 'sprite-remote' | 'local-sandbox'
export type Verdict = Outcome

export interface ExecutionRequest {
  code: string
  filename?: string
  language?: string
  timeoutMs?: number
}

export interface ExecutionResult {
  verdict: Verdict
  mode: ExecutionMode
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number
  summary: string
  language: string
  createdAt: string
}

export interface ExecutionValidation extends ExecutionResult {
  id: string
  implementationId: string
}
