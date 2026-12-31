import { Agent, fetch as undiciFetch } from 'undici'
import { HttpError } from '../errors.ts'
import { getActiveLlmSettings, type LlmSettings } from '../llm/settings.ts'

export interface GrokMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface OutputItem {
  type?: string
  content?: Array<{ type?: string; text?: string }>
  text?: string
}

interface ChatContentPart {
  type?: string
  text?: string
}

interface ChatChoice {
  message?: {
    content?: string | ChatContentPart[] | null
    reasoning_content?: string | null
    reasoning?: string | null
  }
  text?: string
}

export interface JsonSchemaSpec {
  name: string
  schema: Record<string, unknown>
}

function stripFence(text: string) {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return fenced ? fenced[1] : trimmed
}

function extractResponsesText(payload: { output_text?: string; output?: OutputItem[] }) {
  if (payload.output_text) return payload.output_text
  const chunks: string[] = []
  for (const item of payload.output ?? []) {
    if (item.text) chunks.push(item.text)
    for (const part of item.content ?? []) {
      if (part.text) chunks.push(part.text)
    }
  }
  return chunks.join('\n').trim()
}

function extractChatText(payload: { choices?: ChatChoice[]; output_text?: string; output?: OutputItem[] }) {
  const choice = payload.choices?.[0]
  const content = choice?.message?.content
  if (typeof content === 'string' && content.trim()) return content.trim()
  if (Array.isArray(content)) {
    const joined = content.map((part) => part.text || '').join('\n').trim()
    if (joined) return joined
  }
  if (choice?.text) return choice.text.trim()
  const reasoning = choice?.message?.reasoning_content || choice?.message?.reasoning
  if (typeof reasoning === 'string' && reasoning.trim()) return reasoning.trim()
  return extractResponsesText(payload)
}

export function parseJsonPayload<T>(text: string): T {
  const stripped = stripFence(text)
  try {
    return JSON.parse(stripped) as T
  } catch {
    const start = stripped.indexOf('{')
    const end = stripped.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1)) as T
    }
    throw new Error('invalid json')
  }
}

function joinUrl(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/+$/, '')}${path}`
}

function extraHeaders(settings: LlmSettings): Record<string, string> {
  if (settings.provider !== 'openrouter') return {}
  return {
    'HTTP-Referer': 'https://code-tinder.local',
    'X-Title': 'Code Tinder',
  }
}

function errorMessage(payload: { error?: { message?: string } | string }, status: number) {
  if (typeof payload.error === 'string' && payload.error.trim()) return payload.error
  if (payload.error && typeof payload.error === 'object' && payload.error.message) return payload.error.message
  return `LLM request failed (${status})`
}

/** NVIDIA Nemotron can spend several minutes reasoning before the sample JSON is ready. */
export const LLM_GENERATION_TIMEOUT_MS = 600_000

function looksLikeFormatRejection(status: number, message: string) {
  if (status !== 400 && status !== 404 && status !== 422) return false
  return /response_format|json_schema|json_object|structured|unknown field|unsupported/i.test(message)
}

const llmAgent = new Agent({
  headersTimeout: LLM_GENERATION_TIMEOUT_MS,
  bodyTimeout: LLM_GENERATION_TIMEOUT_MS,
  connectTimeout: 30_000,
})

async function postJson(settings: LlmSettings, path: string, body: unknown, timeoutMs: number) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const request = {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        'Content-Type': 'application/json',
        ...extraHeaders(settings),
      },
      signal: controller.signal,
      body: JSON.stringify(body),
    }
    const res = process.env.VITEST
      ? await fetch(joinUrl(settings.baseUrl, path), request)
      : await undiciFetch(joinUrl(settings.baseUrl, path), { ...request, dispatcher: llmAgent })
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { res, payload }
  } finally {
    clearTimeout(timer)
  }
}

async function responsesJson<T>(settings: LlmSettings, messages: GrokMessage[], schema: JsonSchemaSpec): Promise<T> {
  const { res, payload } = await postJson(
    settings,
    '/responses',
    {
      model: settings.model,
      store: false,
      input: messages,
      text: {
        format: {
          type: 'json_schema',
          name: schema.name,
          schema: schema.schema,
          strict: true,
        },
      },
    },
    LLM_GENERATION_TIMEOUT_MS,
  )
  const typed = payload as { error?: { message?: string } | string; output_text?: string; output?: OutputItem[] }
  if (!res.ok) throw new HttpError(502, 'GROK_ERROR', errorMessage(typed, res.status))
  const text = extractResponsesText(typed)
  if (!text) throw new HttpError(502, 'GROK_ERROR', 'LLM returned an empty response')
  try {
    return parseJsonPayload<T>(text)
  } catch {
    throw new HttpError(502, 'GROK_ERROR', 'LLM returned invalid JSON')
  }
}

async function chatCompletionsJson<T>(settings: LlmSettings, messages: GrokMessage[], schema: JsonSchemaSpec): Promise<T> {
  const attempts: Array<Record<string, unknown> | undefined> = [
    {
      type: 'json_schema',
      json_schema: { name: schema.name, schema: schema.schema, strict: true },
    },
    { type: 'json_object' },
    undefined,
  ]

  let lastError = 'LLM request failed'
  for (const responseFormat of attempts) {
    const body: Record<string, unknown> = {
      model: settings.model,
      messages,
    }
    if (responseFormat) body.response_format = responseFormat
    const { res, payload } = await postJson(settings, '/chat/completions', body, LLM_GENERATION_TIMEOUT_MS)
    const typed = payload as {
      error?: { message?: string } | string
      choices?: ChatChoice[]
      output_text?: string
      output?: OutputItem[]
    }
    if (!res.ok) {
      lastError = errorMessage(typed, res.status)
      if (responseFormat && looksLikeFormatRejection(res.status, lastError)) continue
      throw new HttpError(502, 'GROK_ERROR', lastError)
    }
    const text = extractChatText(typed)
    if (!text) throw new HttpError(502, 'GROK_ERROR', 'LLM returned an empty response')
    try {
      return parseJsonPayload<T>(text)
    } catch {
      lastError = 'LLM returned invalid JSON'
      if (responseFormat) continue
      throw new HttpError(502, 'GROK_ERROR', lastError)
    }
  }
  throw new HttpError(502, 'GROK_ERROR', lastError)
}

export async function grokJson<T>(messages: GrokMessage[], schema: JsonSchemaSpec): Promise<T> {
  const settings = getActiveLlmSettings()
  if (!settings.apiKey) throw new HttpError(503, 'GROK_UNAVAILABLE', 'LLM is not configured')
  try {
    if (settings.protocol === 'chat_completions') return await chatCompletionsJson<T>(settings, messages, schema)
    return await responsesJson<T>(settings, messages, schema)
  } catch (err) {
    if (err instanceof HttpError) throw err
    if (err instanceof Error && err.name === 'AbortError') throw new HttpError(504, 'GROK_TIMEOUT', 'LLM generation timed out')
    const detail = err instanceof Error ? err.message : 'Could not reach the LLM provider'
    const cause = err instanceof Error && err.cause instanceof Error ? err.cause.message : ''
    throw new HttpError(502, 'GROK_ERROR', cause ? `${detail}: ${cause}` : detail || 'Could not reach the LLM provider')
  }
}

export async function testLlmConnection(settings = getActiveLlmSettings()) {
  if (!settings.apiKey) throw new HttpError(400, 'BAD_REQUEST', 'Save an API key before testing the connection')
  if (settings.baseUrl.includes('<ACCOUNT_ID>')) throw new HttpError(400, 'BAD_REQUEST', 'Replace <ACCOUNT_ID> in the Cloudflare base URL')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(joinUrl(settings.baseUrl, '/models'), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        ...extraHeaders(settings),
      },
      signal: controller.signal,
    })
    const payload = (await res.json().catch(() => ({}))) as { error?: { message?: string } | string; data?: unknown[] }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(payload, res.status),
      }
    }
    const count = Array.isArray(payload.data) ? payload.data.length : undefined
    return {
      ok: true,
      status: res.status,
      message: count != null ? `Connected. Provider listed ${count} models.` : 'Connected to the provider.',
      model: settings.model,
      provider: settings.provider,
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, status: 504, message: 'The provider did not respond in time' }
    }
    return { ok: false, status: 502, message: 'Could not reach the LLM provider' }
  } finally {
    clearTimeout(timer)
  }
}
