import { badRequest } from './errors.ts'

export const LANGUAGES = ['python', 'typescript', 'javascript', 'go', 'java', 'rust'] as const
export const DECISIONS = ['like', 'reject', 'save', 'skip'] as const
export const WORKFLOWS = ['project', 'pr', 'code'] as const
export const SESSION_STATUSES = ['active', 'paused', 'completed'] as const

export function str(value: unknown, name: string, opts: { min?: number; max?: number } = {}) {
  if (typeof value !== 'string') throw badRequest(`${name} is required`)
  const v = value.trim()
  if (opts.min && v.length < opts.min) throw badRequest(`${name} is too short`)
  if (opts.max && v.length > opts.max) throw badRequest(`${name} is too long`)
  return v
}

export function optionalStr(value: unknown, name: string, max = 4000) {
  if (value == null || value === '') return null
  if (typeof value !== 'string') throw badRequest(`${name} must be text`)
  if (value.length > max) throw badRequest(`${name} is too long`)
  return value
}

export function oneOf<T extends string>(value: unknown, name: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw badRequest(`${name} is invalid`)
  return value as T
}

export function email(value: unknown) {
  const v = str(value, 'email', { min: 5, max: 254 }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw badRequest('email is invalid')
  return v
}

export function asObject(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('JSON object required')
  return value as Record<string, unknown>
}
