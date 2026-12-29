import { HttpError } from '../errors.ts'
import { spriteRemoteEnabled } from './config.ts'
import { runSpriteRemote } from './sprite.ts'
import type { ExecutionRequest, ExecutionResult } from './types.ts'

export { classifyExecution } from './classify.ts'
export { detectLanguage } from './language.ts'
export { executionMode, spriteRemoteEnabled } from './config.ts'
export type { ExecutionMode, ExecutionRequest, ExecutionResult, ExecutionValidation, Verdict } from './types.ts'

export async function executeSnippet(req: ExecutionRequest): Promise<ExecutionResult> {
  if (!spriteRemoteEnabled()) {
    throw new HttpError(503, 'SPRITE_NOT_CONFIGURED', 'Add a Sprite API URL before running validation')
  }
  return runSpriteRemote(req)
}
