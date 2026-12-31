import { HttpError, badRequest } from '../errors.ts'
import { boxConfigured, getActiveBoxSettings } from './settings.ts'

const BOX_API = 'https://api.box.com/2.0'
const BOX_UPLOAD = 'https://upload.box.com/api/2.0'

export interface BoxAccount {
  id: string
  name: string
  login: string
}

export interface BoxUpload {
  id: string
  name: string
  url: string
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` }
}

async function boxFetch(url: string, init: RequestInit) {
  const settings = getActiveBoxSettings()
  if (!settings.accessToken) throw badRequest('Save a Box access token before using Box')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  try {
    const res = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: controller.signal,
      headers: { ...authHeaders(settings.accessToken), ...(init.headers || {}) },
    })
    const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { res, payload }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new HttpError(502, 'BOX_ERROR', 'Box request timed out')
    throw err
  } finally {
    clearTimeout(timer)
  }
}

function boxError(payload: Record<string, unknown>, status: number) {
  const message = typeof payload.message === 'string' ? payload.message : `Box request failed (${status})`
  return new HttpError(status === 401 || status === 403 ? 400 : 502, 'BOX_ERROR', message)
}

export function safeBoxFilename(name: string) {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()
  return (cleaned || 'implementation.txt').slice(0, 180)
}

export async function testBoxConnection(): Promise<BoxAccount> {
  if (!boxConfigured()) throw badRequest('Save a Box access token before testing the connection')
  const { res, payload } = await boxFetch(`${BOX_API}/users/me`, { method: 'GET' })
  if (!res.ok) throw boxError(payload, res.status)
  return {
    id: String(payload.id || ''),
    name: String(payload.name || ''),
    login: String(payload.login || ''),
  }
}

async function uploadOnce(url: string, filename: string, code: string, folderId: string) {
  const form = new FormData()
  form.append('attributes', JSON.stringify({ name: filename, parent: { id: folderId } }))
  form.append('file', new Blob([code], { type: 'text/plain' }), filename)
  return boxFetch(url, { method: 'POST', body: form })
}

export async function uploadImplementationToBox(filename: string, code: string): Promise<BoxUpload> {
  if (!boxConfigured()) throw badRequest('Save a Box access token before storing a file in Box')
  if (!code.trim()) throw badRequest('There is no code to store in Box')
  const settings = getActiveBoxSettings()
  const name = safeBoxFilename(filename)
  let { res, payload } = await uploadOnce(`${BOX_UPLOAD}/files/content`, name, code, settings.folderId)
  if (res.status === 409) {
    const conflicts = payload.context_info && typeof payload.context_info === 'object' ? (payload.context_info as { conflicts?: Array<{ id?: string }> }).conflicts : undefined
    const existingId = conflicts?.[0]?.id
    if (!existingId) throw boxError(payload, res.status)
    const version = new FormData()
    version.append('attributes', JSON.stringify({ name }))
    version.append('file', new Blob([code], { type: 'text/plain' }), name)
    ;({ res, payload } = await boxFetch(`${BOX_UPLOAD}/files/${existingId}/content`, { method: 'POST', body: version }))
  }
  if (!res.ok) throw boxError(payload, res.status)
  const entries = Array.isArray(payload.entries) ? payload.entries : []
  const file = (entries[0] || payload) as { id?: string; name?: string }
  if (!file.id) throw new HttpError(502, 'BOX_ERROR', 'Box did not return the uploaded file')
  return {
    id: String(file.id),
    name: String(file.name || name),
    url: `https://app.box.com/file/${file.id}`,
  }
}
