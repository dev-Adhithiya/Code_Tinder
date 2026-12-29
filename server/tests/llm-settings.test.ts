import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Server } from 'node:http'
import { grokJson, parseJsonPayload } from '../src/grok/client.ts'
import { LLM_PRESETS, listLlmPresets } from '../src/llm/presets.ts'
import { bindLlmSettings, getActiveLlmSettings, maskApiKey, publicLlmSettings, resolveEnvLlmSettings, updateLlmSettings } from '../src/llm/settings.ts'
import { openDb } from '../src/db.ts'
import { Client, enablePineconeEnv, handleProviderRequest, installProviderFetch, resetProviderMocks, startTestServer, stopTestServer } from './helpers.ts'
import { resetPineconeSettingsForTests } from '../src/memory/settings.ts'

const ENV_KEYS = ['XAI_API_KEY', 'XAI_BASE_URL', 'XAI_MODEL', 'LLM_PROVIDER', 'LLM_BASE_URL', 'LLM_API_KEY', 'LLM_MODEL', 'LLM_PROTOCOL'] as const
const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]))
const originalFetch = globalThis.fetch

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

function clearLlmEnv() {
  for (const key of ENV_KEYS) delete process.env[key]
}

let server: Server
let base: string

beforeEach(async () => {
  clearLlmEnv()
  enablePineconeEnv()
  resetPineconeSettingsForTests()
  resetProviderMocks()
  installProviderFetch(originalFetch)
  const started = await startTestServer()
  server = started.server
  base = started.base
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  restoreEnv()
  delete process.env.PINECONE_API_KEY
  delete process.env.PINECONE_HOST
  resetPineconeSettingsForTests()
  resetProviderMocks()
  await stopTestServer(server)
})

async function register(client: Client) {
  const res = await client.post('/api/auth/register', { email: 'llm@example.com', password: 'password1', name: 'Llm' })
  expect(res.status).toBe(200)
}

describe('LLM presets and env fallback', () => {
  it('exposes the required provider presets and defaults', () => {
    const ids = listLlmPresets().map((preset) => preset.id)
    expect(ids).toEqual(['xai', 'nvidia-nim', 'gemini', 'groq', 'openrouter', 'cloudflare', 'zai', 'custom'])
    expect(LLM_PRESETS.xai.defaultModel).toBe('grok-4.7')
    expect(LLM_PRESETS.xai.protocol).toBe('responses')
    expect(LLM_PRESETS.xai.defaultBaseUrl).toBe('https://api.grok.com/v1')
    expect(LLM_PRESETS['nvidia-nim'].defaultBaseUrl).toBe('https://integrate.api.nvidia.com/v1')
    expect(LLM_PRESETS['nvidia-nim'].suggestedModels).toEqual([
      'nvidia/nemotron-3.5-lightning-30b-a3b',
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'moonshotai/kimi-k3.1-pro',
      'z-ai/glm-5.3-flash',
    ])
    expect(LLM_PRESETS.gemini.defaultBaseUrl).toBe('https://generativelanguage.googleapis.com/v1beta/openai')
    expect(LLM_PRESETS.groq.defaultBaseUrl).toBe('https://api.groq.com/openai/v1')
    expect(LLM_PRESETS.openrouter.defaultBaseUrl).toBe('https://openrouter.ai/api/v1')
    expect(LLM_PRESETS.cloudflare.defaultBaseUrl).toBe('https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1')
    expect(LLM_PRESETS.zai.defaultBaseUrl).toBe('https://api.z.ai/api/paas/v4')
    expect(LLM_PRESETS.custom.protocol).toBe('chat_completions')
  })

  it('falls back to legacy XAI_* env vars', () => {
    process.env.XAI_API_KEY = 'xai-legacy-key-1234'
    process.env.XAI_BASE_URL = 'https://api.x.ai/v1'
    process.env.XAI_MODEL = 'grok-4.5'
    const settings = resolveEnvLlmSettings()
    expect(settings.provider).toBe('xai')
    expect(settings.baseUrl).toBe('https://api.x.ai/v1')
    expect(settings.model).toBe('grok-4.5')
    expect(settings.protocol).toBe('responses')
    expect(settings.apiKey).toBe('xai-legacy-key-1234')
    expect(settings.source).toBe('env')
  })

  it('prefers LLM_* env vars over legacy XAI_* values', () => {
    process.env.XAI_API_KEY = 'xai-legacy-key-1234'
    process.env.XAI_BASE_URL = 'https://api.grok.com/v1'
    process.env.XAI_MODEL = 'grok-4.7'
    process.env.LLM_PROVIDER = 'groq'
    process.env.LLM_BASE_URL = 'https://api.groq.com/openai/v1'
    process.env.LLM_API_KEY = 'gsk-runtime-key-9876'
    process.env.LLM_MODEL = 'llama-3.1-8b-instant'
    process.env.LLM_PROTOCOL = 'chat_completions'
    const settings = resolveEnvLlmSettings()
    expect(settings.provider).toBe('groq')
    expect(settings.baseUrl).toBe('https://api.groq.com/openai/v1')
    expect(settings.model).toBe('llama-3.1-8b-instant')
    expect(settings.protocol).toBe('chat_completions')
    expect(settings.apiKey).toBe('gsk-runtime-key-9876')
  })

  it('masks stored API keys', () => {
    expect(maskApiKey('nvapi-secret-abcd')).toBe('nvapi-...abcd')
    expect(maskApiKey('')).toBeNull()
  })
})

describe('LLM settings API', () => {
  it('requires authentication and never returns a raw API key', async () => {
    process.env.XAI_API_KEY = 'xai-secret-key-zzzz'
    const anon = new Client(base)
    expect((await anon.get('/api/settings/llm')).status).toBe(401)

    const user = new Client(base)
    await register(user)
    const got = await user.get('/api/settings/llm')
    expect(got.status).toBe(200)
    expect(got.data.hasApiKey).toBe(true)
    expect(got.data.apiKeyPreview).toBe('xai-...zzzz')
    expect(JSON.stringify(got.data)).not.toContain('xai-secret-key-zzzz')
    expect(got.data.presets).toHaveLength(8)
  })

  it('persists runtime settings, keeps an empty key, and masks the stored secret', async () => {
    const user = new Client(base)
    await register(user)

    const saved = await user.put('/api/settings/llm', {
      provider: 'nvidia-nim',
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      protocol: 'chat_completions',
      apiKey: 'nvapi-local-test-abcd',
    })
    expect(saved.status).toBe(200)
    expect(saved.data.provider).toBe('nvidia-nim')
    expect(saved.data.protocol).toBe('chat_completions')
    expect(saved.data.hasApiKey).toBe(true)
    expect(saved.data.apiKeyPreview).toBe('nvapi-...abcd')
    expect(saved.data.source).toBe('runtime')
    expect(JSON.stringify(saved.data)).not.toContain('nvapi-local-test-abcd')

    const kept = await user.put('/api/settings/llm', {
      provider: 'nvidia-nim',
      model: 'z-ai/glm-5.3-flash',
      apiKey: '',
    })
    expect(kept.status).toBe(200)
    expect(kept.data.model).toBe('z-ai/glm-5.3-flash')
    expect(kept.data.hasApiKey).toBe(true)
    expect(kept.data.apiKeyPreview).toBe('nvapi-...abcd')

    const health = await user.get('/api/health')
    expect(health.data.generation).toBe('grok')
    expect(health.data.provider).toBe('nvidia-nim')
    expect(health.data.model).toBe('z-ai/glm-5.3-flash')

    const cleared = await user.put('/api/settings/llm', { clearApiKey: true })
    expect(cleared.data.hasApiKey).toBe(false)
    expect(cleared.data.apiKeyPreview).toBeNull()
    expect((await user.get('/api/health')).data.generation).toBe('unconfigured')
  })

  it('rejects invalid provider settings and Cloudflare placeholders', async () => {
    const user = new Client(base)
    await register(user)
    expect((await user.put('/api/settings/llm', { provider: 'not-a-provider' })).status).toBe(400)
    expect((await user.put('/api/settings/llm', { protocol: 'grpc' })).status).toBe(400)
    expect((await user.put('/api/settings/llm', { baseUrl: 'ftp://example.com/v1' })).status).toBe(400)
    const cloudflare = await user.put('/api/settings/llm', {
      provider: 'cloudflare',
      baseUrl: 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1',
      model: '@cf/meta/llama-3.1-8b-instruct',
    })
    expect(cloudflare.status).toBe(400)
  })
})

describe('LLM client protocols', () => {
  const schema = { name: 'demo', schema: { type: 'object', properties: { ok: { type: 'boolean' } } } }

  it('parses Responses API output_text JSON', async () => {
    process.env.XAI_API_KEY = 'test-key'
    const db = openDb(':memory:')
    bindLlmSettings(db)
    const calls: string[] = []
    globalThis.fetch = async (input, init) => {
      calls.push(String(input))
      expect(String(input)).toContain('/responses')
      const body = JSON.parse(String(init?.body || '{}'))
      expect(body.model).toBe('grok-4.7')
      expect(body.store).toBe(false)
      expect(body.text.format.type).toBe('json_schema')
      return new Response(JSON.stringify({ output_text: '```json\n{"ok":true}\n```' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    await expect(grokJson( [{ role: 'user', content: 'hi' }], schema)).resolves.toEqual({ ok: true })
    expect(calls).toHaveLength(1)
  })

  it('parses chat/completions content and falls back when json_schema is rejected', async () => {
    const db = openDb(':memory:')
    bindLlmSettings(db)
    updateLlmSettings({
      provider: 'nvidia-nim',
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      protocol: 'chat_completions',
      apiKey: 'nvapi-local-test-abcd',
    })

    const formats: Array<string | undefined> = []
    globalThis.fetch = async (input, init) => {
      expect(String(input)).toBe('https://integrate.api.nvidia.com/v1/chat/completions')
      const body = JSON.parse(String(init?.body || '{}'))
      formats.push(body.response_format?.type)
      if (body.response_format?.type === 'json_schema') {
        return new Response(JSON.stringify({ error: { message: 'response_format json_schema is unsupported' } }), { status: 400 })
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Here you go:\n{"ok":true,"source":"nim"}' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }

    await expect(grokJson([{ role: 'user', content: 'hi' }], schema)).resolves.toEqual({ ok: true, source: 'nim' })
    expect(formats[0]).toBe('json_schema')
    expect(formats[1]).toBe('json_object')
  })

  it('reads runtime settings on each request without a restart', async () => {
    process.env.XAI_API_KEY = 'test-key'
    const user = new Client(base)
    await register(user)
    expect(getActiveLlmSettings().protocol).toBe('responses')

    await user.put('/api/settings/llm', {
      provider: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      model: 'llama-3.3-70b-versatile',
      protocol: 'chat_completions',
      apiKey: 'gsk-local-test-key',
    })

    const active = publicLlmSettings()
    expect(active.provider).toBe('groq')
    expect(active.model).toBe('llama-3.3-70b-versatile')
    expect(getActiveLlmSettings().apiKey).toBe('gsk-local-test-key')
    expect(getActiveLlmSettings().protocol).toBe('chat_completions')
  })

  it('extracts a JSON object from mixed model text', () => {
    expect(parseJsonPayload('prefix {"ok":true} suffix')).toEqual({ ok: true })
  })
})

describe('LLM generation through chat/completions', () => {
  it('generates implementations with a runtime OpenAI-compatible provider', async () => {
    const user = new Client(base)
    await register(user)
    const saved = await user.put('/api/settings/llm', {
      provider: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      model: 'llama-3.3-70b-versatile',
      protocol: 'chat_completions',
      apiKey: 'gsk-local-test-key',
    })
    expect(saved.status).toBe(200)

    globalThis.fetch = async (input, init) => {
      const url = String(input)
      const handled = await handleProviderRequest(input, init)
      if (handled) return handled
      if (!url.includes('/chat/completions')) return originalFetch(input, init)
      const body = JSON.parse(String(init?.body || '{}'))
      const prompt = JSON.stringify(body.messages)
      const payload = prompt.includes('director bot')
        ? {
            approaches: (prompt.includes('exactly 6')
              ? ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta']
              : ['alpha', 'beta', 'gamma', 'delta', 'epsilon']
            ).map((key) => ({
              key,
              title: `Approach ${key}`,
              family: key,
              summary: `${key} summary`,
              difference: `${key} is different`,
              filename: `${key}.ts`,
              tags: [key],
            })),
          }
        : {
            code: 'export function generated() { return true }\n',
            strengths: ['Clear'],
            tradeoffs: ['Short'],
            stats: [{ label: 'Lines', value: '1' }],
          }
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }

    const challenge = await user.post('/api/challenges', {
      kind: 'project',
      title: 'Timer',
      description: 'A tiny countdown timer component',
      language: 'typescript',
    })
    const session = await user.post('/api/sessions', { challengeId: challenge.data.id })
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 })
    expect(generated.status).toBe(200)
    expect(generated.data.fixture).toBe(false)
    expect(generated.data.source).toBe('grok')
    expect(generated.data.candidates.length).toBeGreaterThanOrEqual(5)
    expect(generated.data.candidates.length).toBeLessThanOrEqual(6)
  })
})
