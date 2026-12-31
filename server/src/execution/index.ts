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
    throw new HttpError(503, 'SPRITE_NOT_CONFIGURED', 'Add your Sprite API key in Settings before running validation')
  }
  try {
    return await runSpriteRemote(req)
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw new HttpError(502, 'SPRITE_ERROR', err instanceof Error ? err.message : 'Sprite execution failed')
  }
}
