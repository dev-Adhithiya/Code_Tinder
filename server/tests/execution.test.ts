import { afterEach, describe, expect, it } from 'vitest'
import { classifyExecution } from '../src/execution/classify.ts'
import { detectLanguage } from '../src/execution/language.ts'
import { executeSnippet } from '../src/execution/index.ts'
import { runLocalSandbox } from '../src/execution/sandbox.ts'
import { pickDeckSize } from '../src/deck.ts'

const originalTimeout = process.env.SPRITE_TIMEOUT_MS
const originalSprite = process.env.SPRITE_API_URL
const originalFetch = globalThis.fetch

afterEach(() => {
  if (originalTimeout === undefined) delete process.env.SPRITE_TIMEOUT_MS
  else process.env.SPRITE_TIMEOUT_MS = originalTimeout
  if (originalSprite === undefined) delete process.env.SPRITE_API_URL
  else process.env.SPRITE_API_URL = originalSprite
  globalThis.fetch = originalFetch
})

describe('execution classification', () => {
  it('maps clean runs, failures, timeouts, and unsupported languages', () => {
    expect(classifyExecution({ exitCode: 0 }).verdict).toBe('SURVIVED')
    expect(classifyExecution({ exitCode: 1, stderr: 'SyntaxError: Unexpected token' }).verdict).toBe('BROKE')
    expect(classifyExecution({ exitCode: 1, stderr: 'AssertionError: expected 1' }).verdict).toBe('BROKE')
    expect(classifyExecution({ timedOut: true, exitCode: null }).verdict).toBe('BROKE')
    expect(classifyExecution({ unsupported: true, exitCode: null }).verdict).toBe('UNCLEAR')
    expect(classifyExecution({ missingRuntime: true, exitCode: null }).verdict).toBe('UNCLEAR')
  })

  it('detects runnable and non-runnable languages', () => {
    expect(detectLanguage({ code: 'console.log(1)', filename: 'add.js' })).toBe('javascript')
    expect(detectLanguage({ code: 'print(1)', filename: 'add.py' })).toBe('python')
    expect(detectLanguage({ code: '<main></main>', filename: 'index.html' })).toBe('html')
    expect(detectLanguage({ code: 'export function App(){ return <div /> }', filename: 'App.tsx' })).toBe('tsx')
  })
})

describe('local sandbox', () => {
  it('returns SURVIVED for a clean JavaScript snippet', async () => {
    const result = await runLocalSandbox({
      code: 'const n = 2 + 2\nif (n !== 4) throw new Error("bad")\nconsole.log("ok")\n',
      filename: 'add.js',
    })
    expect(result.mode).toBe('local-sandbox')
    expect(result.verdict).toBe('SURVIVED')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('ok')
    expect(result.durationMs).toBeGreaterThanOrEqual(0)
    expect(result.createdAt).toBeTruthy()
  })

  it('returns BROKE for a syntax error and a failed assertion', async () => {
    const syntax = await runLocalSandbox({ code: 'function {', filename: 'bad.js' })
    expect(syntax.verdict).toBe('BROKE')
    expect(syntax.exitCode).not.toBe(0)

    const asserted = await runLocalSandbox({
      code: 'const assert = require("node:assert/strict")\nassert.equal(1, 2)\n',
      filename: 'assert.js',
    })
    expect(asserted.verdict).toBe('BROKE')
  })

  it('returns BROKE when a snippet exceeds the timeout', async () => {
    process.env.SPRITE_TIMEOUT_MS = '300'
    const result = await runLocalSandbox({ code: 'while (true) {}', filename: 'loop.js', timeoutMs: 300 })
    expect(result.verdict).toBe('BROKE')
    expect(result.summary).toMatch(/timed out/i)
  })

  it('returns UNCLEAR for HTML and TSX', async () => {
    const html = await runLocalSandbox({ code: '<main><h1>Hi</h1></main>', filename: 'index.html' })
    expect(html.verdict).toBe('UNCLEAR')
    const tsx = await runLocalSandbox({ code: 'export default function App(){ return <main /> }', filename: 'App.tsx' })
    expect(tsx.verdict).toBe('UNCLEAR')
  })

  it('runs Python when the runtime is available', async () => {
    const result = await runLocalSandbox({ code: 'print("py-ok")\nassert 1 + 1 == 2\n', filename: 'ok.py' })
    expect(result.verdict).toBe('SURVIVED')
    expect(result.stdout).toContain('py-ok')
  })
})

describe('sprite remote fallback', () => {
  it('uses the remote Sprite backend when SPRITE_API_URL is configured', async () => {
    process.env.SPRITE_API_URL = 'https://sprite.test/v1'
    globalThis.fetch = async (input, init) => {
      expect(String(input)).toBe('https://sprite.test/v1/execute')
      const body = JSON.parse(String(init?.body || '{}'))
      expect(body.code).toContain('remote')
      return new Response(JSON.stringify({ stdout: 'remote-ok', stderr: '', exitCode: 0, durationMs: 12 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    const result = await executeSnippet({ code: 'console.log("remote")', filename: 'remote.js' })
    expect(result.mode).toBe('sprite-remote')
    expect(result.verdict).toBe('SURVIVED')
    expect(result.stdout).toBe('remote-ok')
  })

  it('surfaces Sprite errors instead of falling back to the local sandbox', async () => {
    process.env.SPRITE_API_URL = 'https://sprite.test/v1'
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: 'sprite unavailable' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      })
    await expect(executeSnippet({ code: 'console.log("remote")', filename: 'remote.js' })).rejects.toThrow(/sprite unavailable/i)
  })
})

describe('deck size', () => {
  it('only returns 5 or 6', () => {
    expect([5, 6]).toContain(pickDeckSize(() => 0.1))
    expect([5, 6]).toContain(pickDeckSize(() => 0.9))
    process.env.DECK_SIZE = '5'
    expect(pickDeckSize()).toBe(5)
    process.env.DECK_SIZE = '6'
    expect(pickDeckSize()).toBe(6)
    delete process.env.DECK_SIZE
  })
})
