import { afterEach, describe, expect, it } from 'vitest'
import { classifyExecution } from '../src/execution/classify.ts'
import { detectLanguage } from '../src/execution/language.ts'
import { executeSnippet } from '../src/execution/index.ts'
import { pickDeckSize } from '../src/deck.ts'
import { resetSpriteSettingsForTests } from '../src/execution/settings.ts'
import { handleProviderRequest } from './helpers.ts'

const originalTimeout = process.env.SPRITE_TIMEOUT_MS
const originalSprite = process.env.SPRITE_API_URL
const originalSpriteKey = process.env.SPRITE_API_KEY
const originalFetch = globalThis.fetch

afterEach(() => {
  if (originalTimeout === undefined) delete process.env.SPRITE_TIMEOUT_MS
  else process.env.SPRITE_TIMEOUT_MS = originalTimeout
  if (originalSprite === undefined) delete process.env.SPRITE_API_URL
  else process.env.SPRITE_API_URL = originalSprite
  if (originalSpriteKey === undefined) delete process.env.SPRITE_API_KEY
  else process.env.SPRITE_API_KEY = originalSpriteKey
  resetSpriteSettingsForTests()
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

describe('sprite remote execution', () => {
  it('refuses to run when Sprite is not configured', async () => {
    delete process.env.SPRITE_API_URL
    delete process.env.SPRITE_API_KEY
    resetSpriteSettingsForTests()
    await expect(executeSnippet({ code: 'console.log("nope")', filename: 'nope.js' })).rejects.toMatchObject({
      status: 503,
      code: 'SPRITE_NOT_CONFIGURED',
    })
  })

  it('uses the remote Sprite backend when SPRITE_API_URL is configured', async () => {
    process.env.SPRITE_API_URL = 'https://sprite.test/v1'
    process.env.SPRITE_API_KEY = 'sprite-test-key'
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

  it('returns Sprite verdicts for failures, timeouts, HTML, and Python payloads', async () => {
    process.env.SPRITE_API_URL = 'https://sprite.test/v1'
    process.env.SPRITE_API_KEY = 'sprite-test-key'
    globalThis.fetch = async (input, init) => {
      const handled = await handleProviderRequest(input, init)
      if (handled) return handled
      return originalFetch(input, init)
    }
    const syntax = await executeSnippet({ code: 'function {', filename: 'bad.js' })
    expect(syntax.verdict).toBe('BROKE')
    const timeout = await executeSnippet({ code: 'while (true) {}', filename: 'loop.js', timeoutMs: 300 })
    expect(timeout.verdict).toBe('BROKE')
    expect(timeout.summary).toMatch(/timed out/i)
    const html = await executeSnippet({ code: '<main><h1>Hi</h1></main>', filename: 'index.html' })
    expect(html.verdict).toBe('UNCLEAR')
    const python = await executeSnippet({ code: 'print("py-ok")\nassert 1 + 1 == 2\n', filename: 'ok.py' })
    expect(python.verdict).toBe('SURVIVED')
    expect(python.stdout).toContain('py-ok')
  })

  it('runs JavaScript on Fly Sprites through the exec API', async () => {
    process.env.SPRITE_API_URL = 'https://api.sprites.dev/v1'
    process.env.SPRITE_API_KEY = 'fm2_test_sprites_token'
    const calls: string[] = []
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      calls.push(`${init?.method || 'GET'} ${url}`)
      if (url.endsWith('/sprites/code-tinder') && (init?.method || 'GET') === 'GET') {
        return new Response(JSON.stringify({ name: 'code-tinder', generation: 'sprites_2' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      if (url.includes('/fs/write')) return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } })
      if (url.endsWith('/exec')) {
        const headers = new Headers(init?.headers)
        expect(headers.get('Authorization')).toBe('Bearer fm2_test_sprites_token')
        expect(headers.get('Sprites-Api-Version')).toBe('2026-12-01')
        const body = JSON.parse(String(init?.body || '{}')) as { argv?: string[] }
        expect(body.argv?.[0]).toBe('node')
        return new Response('{"type":"exec","stdout":"sprite-ok\\n","stderr":"","exit_status":0}\n', {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        })
      }
      return originalFetch(input, init)
    }
    const result = await executeSnippet({ code: 'console.log("sprite-ok")', filename: 'sprite-check.js' })
    expect(result.verdict).toBe('SURVIVED')
    expect(result.stdout).toContain('sprite-ok')
    expect(calls.some((call) => call.includes('/execute'))).toBe(false)
  })

  it('does not substitute a local engine when Sprite fails', async () => {
    process.env.SPRITE_API_URL = 'https://sprite.test/v1'
    process.env.SPRITE_API_KEY = 'sprite-test-key'
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'sprite down' }), { status: 503, headers: { 'content-type': 'application/json' } })
    await expect(executeSnippet({ code: 'console.log("remote")', filename: 'remote.js' })).rejects.toThrow(/sprite down/)
  })
})

describe('deck size', () => {
  it('defaults to 3 and accepts a settings override', () => {
    delete process.env.DECK_SIZE
    expect(pickDeckSize()).toBe(3)
    process.env.DECK_SIZE = '2'
    expect(pickDeckSize()).toBe(2)
    process.env.DECK_SIZE = '6'
    expect(pickDeckSize()).toBe(6)
    delete process.env.DECK_SIZE
  })
})
