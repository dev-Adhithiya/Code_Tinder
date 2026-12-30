import { capOutput, classifyExecution } from './classify.ts'
import { executionOutputLimit, executionTimeoutMs, spriteApiKey, spriteApiUrl } from './config.ts'
import { detectLanguage, isRunnable, unclearReason } from './language.ts'
import type { ExecutionRequest, ExecutionResult } from './types.ts'
import { nowIso } from '../ids.ts'

const API_VERSION = '2026-12-01'
const DEFAULT_SPRITE = 'code-tinder'

interface FlyTarget {
  apiBase: string
  spriteName: string
}

interface ExecOutcome {
  stdout: string
  stderr: string
  exitCode: number | null
  timedOut: boolean
}

export function isFlySpritesUrl(raw: string) {
  try {
    return new URL(raw).hostname === 'api.sprites.dev'
  } catch {
    return false
  }
}

function flyTarget(raw: string): FlyTarget {
  const url = new URL(raw)
  const parts = url.pathname.split('/').filter(Boolean)
  const spriteIndex = parts.indexOf('sprites')
  const spriteName = spriteIndex >= 0 && parts[spriteIndex + 1] ? parts[spriteIndex + 1] : process.env.SPRITE_NAME?.trim() || DEFAULT_SPRITE
  return { apiBase: `${url.origin}/v1`, spriteName }
}

function safeFilename(filename: string | undefined, language: string) {
  const base = (filename || '').split(/[/\\]/).pop() || ''
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '')
  if (cleaned && cleaned !== '.' && cleaned !== '..') return cleaned
  if (language === 'python') return 'snippet.py'
  if (language === 'typescript') return 'snippet.ts'
  return 'snippet.js'
}

function commandFor(language: string, path: string) {
  if (language === 'python') return ['python3', path]
  if (language === 'typescript') return ['node', '--experimental-strip-types', path]
  return ['node', path]
}

function flyTimeoutMs(requested: number) {
  return Math.min(120_000, Math.max(requested, 30_000))
}

async function readError(res: Response) {
  const text = await res.text()
  try {
    const data = JSON.parse(text) as { error?: unknown; message?: unknown }
    if (typeof data.error === 'string' && data.error.trim()) return data.error
    if (data.error && typeof data.error === 'object' && 'message' in data.error) return String((data.error as { message: unknown }).message)
    if (typeof data.message === 'string' && data.message.trim()) return data.message
  } catch {
    if (text.trim()) return text.slice(0, 300)
  }
  return `Sprite request failed (${res.status})`
}

async function flyFetch(target: FlyTarget, path: string, init: RequestInit, versioned: boolean, signal: AbortSignal) {
  const key = spriteApiKey()
  if (!key) throw new Error('Save a Sprite API key before running on Fly Sprites')
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${key}`)
  if (versioned) headers.set('Sprites-Api-Version', API_VERSION)
  return fetch(`${target.apiBase}${path}`, { ...init, headers, signal })
}

async function ensureSprite(target: FlyTarget, versioned: boolean, signal: AbortSignal) {
  const existing = await flyFetch(target, `/sprites/${encodeURIComponent(target.spriteName)}`, { method: 'GET' }, versioned, signal)
  if (existing.ok) {
    const body = (await existing.json().catch(() => ({}))) as { generation?: unknown }
    return body.generation === 'sprites_1' ? false : versioned
  }
  if (existing.status !== 404) throw new Error(await readError(existing))

  const created = await flyFetch(
    target,
    '/sprites',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: target.spriteName }),
    },
    versioned,
    signal,
  )
  if (created.ok || created.status === 409) return versioned
  throw new Error(await readError(created))
}

async function writeSnippet(target: FlyTarget, path: string, code: string, versioned: boolean, signal: AbortSignal) {
  const query = new URLSearchParams({ path, mkdirParents: 'true' })
  const res = await flyFetch(
    target,
    `/sprites/${encodeURIComponent(target.spriteName)}/fs/write?${query}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: code,
    },
    versioned,
    signal,
  )
  if (!res.ok) throw new Error(await readError(res))
}

function parseSprites2Exec(text: string): ExecOutcome {
  let stdout = ''
  let stderr = ''
  let exitCode: number | null = null
  let timedOut = false
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    let event: Record<string, unknown>
    try {
      event = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    if (event.type === 'stdout' && typeof event.data === 'string') stdout += event.data
    if (event.type === 'stderr' && typeof event.data === 'string') stderr += event.data
    if (event.type === 'exec') {
      if (typeof event.stdout === 'string') stdout = event.stdout
      if (typeof event.stderr === 'string') stderr = event.stderr
      if (typeof event.exit_status === 'number') exitCode = event.exit_status
    }
    if (event.type === 'error') {
      const error = event.error && typeof event.error === 'object' ? (event.error as { code?: unknown; message?: unknown }) : null
      const code = typeof error?.code === 'string' ? error.code : ''
      const message = typeof error?.message === 'string' ? error.message : 'Sprite exec failed'
      if (code === 'exec_timeout') {
        timedOut = true
        stderr = stderr || message
      } else {
        throw new Error(message)
      }
    }
  }
  return { stdout, stderr, exitCode, timedOut }
}

function parseSprites1Exec(buffer: Buffer): ExecOutcome {
  let stdout = ''
  let stderr = ''
  let exitCode: number | null = null
  let offset = 0
  while (offset < buffer.length) {
    const stream = buffer[offset]
    offset += 1
    if (stream === 3) {
      exitCode = buffer[offset] ?? null
      break
    }
    if (stream !== 1 && stream !== 2) break
    const next = buffer.indexOf(3, offset)
    const end = next === -1 ? buffer.length : next
    const chunk = buffer.subarray(offset, end).toString('utf8')
    if (stream === 1) stdout += chunk
    else stderr += chunk
    offset = end
  }
  return { stdout, stderr, exitCode, timedOut: false }
}

async function execSprites2(target: FlyTarget, argv: string[], timeoutMs: number, signal: AbortSignal): Promise<ExecOutcome> {
  const res = await flyFetch(
    target,
    `/sprites/${encodeURIComponent(target.spriteName)}/exec`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ argv, timeout_ms: timeoutMs, stream: false }),
    },
    true,
    signal,
  )
  const text = await res.text()
  if (!res.ok) {
    try {
      const data = JSON.parse(text) as { error?: unknown; message?: unknown }
      throw new Error(typeof data.message === 'string' ? data.message : typeof data.error === 'string' ? data.error : `Sprite request failed (${res.status})`)
    } catch (err) {
      if (err instanceof Error && err.message !== text) throw err
      throw new Error(text.slice(0, 300) || `Sprite request failed (${res.status})`)
    }
  }
  return parseSprites2Exec(text)
}

async function execSprites1(target: FlyTarget, argv: string[], signal: AbortSignal): Promise<ExecOutcome> {
  const query = new URLSearchParams()
  query.set('path', argv[0])
  for (const arg of argv) query.append('cmd', arg)
  const res = await flyFetch(
    target,
    `/sprites/${encodeURIComponent(target.spriteName)}/exec?${query}`,
    { method: 'POST' },
    false,
    signal,
  )
  if (!res.ok) throw new Error(await readError(res))
  return parseSprites1Exec(Buffer.from(await res.arrayBuffer()))
}

export async function runFlySprite(req: ExecutionRequest): Promise<ExecutionResult> {
  const base = spriteApiUrl()
  if (!base) throw new Error('SPRITE_API_URL is not configured')
  const target = flyTarget(base)
  const timeoutMs = flyTimeoutMs(req.timeoutMs ?? executionTimeoutMs())
  const outputLimit = executionOutputLimit()
  const createdAt = nowIso()
  const language = detectLanguage(req)
  const started = Date.now()

  if (!isRunnable(language)) {
    const classified = classifyExecution({ unsupported: true, exitCode: null })
    return {
      verdict: classified.verdict,
      mode: 'sprite-remote',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: Date.now() - started,
      summary: unclearReason(language),
      language,
      createdAt,
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs + 20_000)
  try {
    let versioned = true
    try {
      versioned = await ensureSprite(target, true, controller.signal)
    } catch (err) {
      const retry = await flyFetch(target, `/sprites/${encodeURIComponent(target.spriteName)}`, { method: 'GET' }, false, controller.signal)
      if (!retry.ok && retry.status !== 404) throw err
      versioned = false
      if (retry.status === 404) await ensureSprite(target, false, controller.signal)
    }

    const filename = safeFilename(req.filename, language)
    const remotePath = `/home/sprite/code-tinder/${Date.now()}-${filename}`
    await writeSnippet(target, remotePath, req.code, versioned, controller.signal)
    const argv = commandFor(language, remotePath)
    const ran = versioned
      ? await execSprites2(target, argv, timeoutMs, controller.signal)
      : await execSprites1(target, argv, controller.signal)

    const stdout = capOutput(ran.stdout, outputLimit)
    const stderr = capOutput(ran.stderr, outputLimit)
    const missingRuntime = /(?:^|\n).*(?:node|python3?): (?:command )?not found/i.test(stderr)
    const classified = classifyExecution({
      timedOut: ran.timedOut,
      missingRuntime,
      exitCode: ran.exitCode,
      stderr,
      stdout,
    })
    return {
      verdict: classified.verdict,
      mode: 'sprite-remote',
      stdout,
      stderr,
      exitCode: ran.exitCode,
      durationMs: Date.now() - started,
      summary: classified.summary,
      language,
      createdAt,
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new Error('Sprite execution timed out')
    throw err
  } finally {
    clearTimeout(timer)
  }
}
