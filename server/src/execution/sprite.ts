import { capOutput, classifyExecution } from './classify.ts'
import { executionOutputLimit, executionTimeoutMs, spriteApiKey, spriteApiUrl } from './config.ts'
import { isFlySpritesUrl, runFlySprite } from './fly-sprites.ts'
import { detectLanguage } from './language.ts'
import type { ExecutionRequest, ExecutionResult, Verdict } from './types.ts'
import { nowIso } from '../ids.ts'

function asVerdict(value: unknown): Verdict | null {
  return value === 'SURVIVED' || value === 'BROKE' || value === 'UNCLEAR' ? value : null
}

export async function runSpriteRemote(req: ExecutionRequest): Promise<ExecutionResult> {
  const base = spriteApiUrl()
  if (!base) throw new Error('SPRITE_API_URL is not configured')
  if (isFlySpritesUrl(base)) return runFlySprite(req)
  const timeoutMs = req.timeoutMs ?? executionTimeoutMs()
  const outputLimit = executionOutputLimit()
  const createdAt = nowIso()
  const language = detectLanguage(req)
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs + 2000)
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const key = spriteApiKey()
    if (key) headers.Authorization = `Bearer ${key}`
    const res = await fetch(`${base}/execute`, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        language,
        code: req.code,
        filename: req.filename || null,
        timeoutMs,
      }),
    })
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      throw new Error(typeof payload.error === 'string' ? payload.error : `Sprite request failed (${res.status})`)
    }
    const stdout = capOutput(String(payload.stdout ?? ''), outputLimit)
    const stderr = capOutput(String(payload.stderr ?? ''), outputLimit)
    const exitCode = typeof payload.exitCode === 'number' ? payload.exitCode : payload.exitCode == null ? null : Number(payload.exitCode)
    const timedOut = payload.timedOut === true
    const classified = classifyExecution({
      timedOut,
      exitCode: Number.isFinite(exitCode as number) ? (exitCode as number) : null,
      stderr,
      stdout,
    })
    const verdict = asVerdict(payload.verdict) ?? classified.verdict
    return {
      verdict,
      mode: 'sprite-remote',
      stdout,
      stderr,
      exitCode: Number.isFinite(exitCode as number) ? (exitCode as number) : null,
      durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : Date.now() - started,
      summary: typeof payload.summary === 'string' && payload.summary.trim() ? payload.summary : classified.summary,
      language,
      createdAt,
    }
  } finally {
    clearTimeout(timer)
  }
}
