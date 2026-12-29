export function spriteApiUrl() {
  return (process.env.SPRITE_API_URL || '').trim().replace(/\/+$/, '')
}

export function spriteApiKey() {
  return (process.env.SPRITE_API_KEY || '').trim()
}

export function spriteRemoteEnabled() {
  return Boolean(spriteApiUrl())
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

export function executionMode(): 'sprite-remote' | 'local-sandbox' {
  return spriteRemoteEnabled() ? 'sprite-remote' : 'local-sandbox'
}
