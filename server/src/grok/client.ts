import { grokApiKey, grokBaseUrl, grokModel } from '../config.ts'
import { HttpError } from '../errors.ts'

export interface GrokMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface OutputItem {
  type?: string
  content?: Array<{ type?: string; text?: string }>
  text?: string
}

function stripFence(text: string) {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return fenced ? fenced[1] : trimmed
}

function extractText(payload: { output_text?: string; output?: OutputItem[] }) {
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

export async function grokJson<T>(messages: GrokMessage[], schema: { name: string; schema: Record<string, unknown> }): Promise<T> {
  const apiKey = grokApiKey()
  if (!apiKey) throw new HttpError(503, 'GROK_UNAVAILABLE', 'Grok is not configured')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 180_000)
  try {
    const res = await fetch(`${grokBaseUrl()}/responses`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: grokModel(),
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
      }),
    })
    const payload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string }
      output_text?: string
      output?: OutputItem[]
    }
    if (!res.ok) {
      throw new HttpError(502, 'GROK_ERROR', payload.error?.message || `Grok request failed (${res.status})`)
    }
    const text = extractText(payload)
    if (!text) throw new HttpError(502, 'GROK_ERROR', 'Grok returned an empty response')
    try {
      return JSON.parse(stripFence(text)) as T
    } catch {
      throw new HttpError(502, 'GROK_ERROR', 'Grok returned invalid JSON')
    }
  } catch (err) {
    if (err instanceof HttpError) throw err
    if (err instanceof Error && err.name === 'AbortError') throw new HttpError(504, 'GROK_TIMEOUT', 'Grok generation timed out')
    throw new HttpError(502, 'GROK_ERROR', 'Could not reach Grok')
  } finally {
    clearTimeout(timer)
  }
}
