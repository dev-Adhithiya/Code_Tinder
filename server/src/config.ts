import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

export const config = {
  port: Number(process.env.API_PORT || 8787),
  host: process.env.API_HOST || '127.0.0.1',
  dbPath: process.env.DATABASE_PATH || path.join(root, 'data', 'code-tinder.sqlite'),
  cookieName: 'ct_session',
  sessionTtlMs: 30 * 24 * 60 * 60 * 1000,
  passwordMin: 8,
  passwordMax: 128,
  jsonLimit: 1_000_000,
  isProd: process.env.NODE_ENV === 'production',
  root,
}

export function grokApiKey() {
  return process.env.XAI_API_KEY || ''
}

export function grokBaseUrl() {
  return process.env.XAI_BASE_URL || 'https://api.grok.com/v1'
}

export function grokModel() {
  return process.env.XAI_MODEL || 'grok-4.7'
}

export function grokEnabled() {
  return Boolean(grokApiKey())
}
