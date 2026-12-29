import type { Language } from './types'

const LANGUAGES: Language[] = ['python', 'typescript', 'javascript', 'go', 'java', 'rust']

export function languageFromRepo(value: string | undefined): Language | null {
  const raw = String(value || '').trim().toLowerCase()
  if (LANGUAGES.includes(raw as Language)) return raw as Language
  if (raw === 'golang') return 'go'
  return null
}
