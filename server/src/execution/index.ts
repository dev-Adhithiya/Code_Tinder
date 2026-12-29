import { spriteRemoteEnabled } from './config.ts'
import { runLocalSandbox } from './sandbox.ts'
import { runSpriteRemote } from './sprite.ts'
import type { ExecutionRequest, ExecutionResult } from './types.ts'

export { classifyExecution } from './classify.ts'
export { detectLanguage } from './language.ts'
export { executionMode, spriteRemoteEnabled } from './config.ts'
export type { ExecutionMode, ExecutionRequest, ExecutionResult, ExecutionValidation, Verdict } from './types.ts'

export async function executeSnippet(req: ExecutionRequest): Promise<ExecutionResult> {
  if (spriteRemoteEnabled()) return runSpriteRemote(req)
  return runLocalSandbox(req)
}
