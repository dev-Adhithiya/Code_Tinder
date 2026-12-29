import type { Candidate, Challenge, Session, ValidationReport } from '../lib/types'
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

export const VALIDATION_STAGES = ['Execute', 'Record']

export const service = {
  async generate({ session, roundIndex }: GenerateRequest): Promise<Candidate[]> {
    const { candidates } = await api.generate(session.id, roundIndex)
    return candidates
  },
  async validate(candidate: Candidate, _challenge: Challenge, onProgress: (p: ValidationProgress) => void): Promise<ValidationReport> {
    onProgress({ stage: 0, log: 'Executing this implementation' })
    const result = await api.executeValidation(candidate.id)
    onProgress({ stage: VALIDATION_STAGES.length, log: result.validation.summary })
    return result.report
  },
}
