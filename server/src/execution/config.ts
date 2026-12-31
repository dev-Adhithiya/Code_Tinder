import { getActiveSpriteSettings } from './settings.ts'

export function spriteApiUrl() {
  return getActiveSpriteSettings().apiUrl
}

export function spriteApiKey() {
  return getActiveSpriteSettings().apiKey
}

export function spriteRemoteEnabled() {
  const settings = getActiveSpriteSettings()
  return Boolean(settings.apiUrl && settings.apiKey)
}

export function executionTimeoutMs() {
  const raw = Number(process.env.SPRITE_TIMEOUT_MS || 3000)
  if (!Number.isFinite(raw)) return 3000
  return Math.min(30_000, Math.max(200, Math.floor(raw)))
}

export function executionOutputLimit() {
  const raw = Number(process.env.SPRITE_OUTPUT_LIMIT || 16_384)
  if (!Number.isFinite(raw)) return 16_384
  return Math.min(200_000, Math.max(256, Math.floor(raw)))
}

export function executionMode(): 'sprite-remote' | 'unconfigured' {
  return spriteRemoteEnabled() ? 'sprite-remote' : 'unconfigured'
}
