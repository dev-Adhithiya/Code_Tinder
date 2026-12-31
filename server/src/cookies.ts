import type { IncomingMessage, ServerResponse } from 'node:http'
import { config } from './config.ts'

export function parseCookies(req: IncomingMessage) {
  const header = req.headers.cookie
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (!k) continue
    try {
      out[k] = decodeURIComponent(v)
    } catch {
      // Ignore a malformed cookie value instead of failing the request.
    }
  }
  return out
}

export function setSessionCookie(res: ServerResponse, token: string, maxAgeSec: number) {
  const parts = [
    `${config.cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (config.isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

export function clearSessionCookie(res: ServerResponse) {
  const parts = [`${config.cookieName}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (config.isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}
