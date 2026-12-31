export const SAMPLE_COUNTS = [2, 3, 4, 5, 6] as const
export type SampleCount = (typeof SAMPLE_COUNTS)[number]
export type SampleCountSetting = SampleCount | 'dynamic'
export const DEFAULT_SAMPLE_COUNT: SampleCount = 3

export function isSampleCount(value: unknown): value is SampleCount {
  return SAMPLE_COUNTS.includes(Number(value) as SampleCount)
}

export function parseSampleCountSetting(value: unknown, fallback: SampleCountSetting = DEFAULT_SAMPLE_COUNT): SampleCountSetting {
  if (value == null || value === '') return fallback
  if (value === 'dynamic') return 'dynamic'
  const count = Number(value)
  if (isSampleCount(count)) return count
  throw new Error('sampleCount is invalid')
}

export function resolveSamplePlan(setting: SampleCountSetting = DEFAULT_SAMPLE_COUNT) {
  const forced = (process.env.DECK_SIZE || '').trim()
  const chosen = forced === 'dynamic' || isSampleCount(forced) ? parseSampleCountSetting(forced) : setting
  if (chosen === 'dynamic') return { mode: 'dynamic' as const, min: 2, max: 6, target: null }
  return { mode: 'fixed' as const, min: chosen, max: chosen, target: chosen }
}

export function pickDeckSize(random = Math.random): SampleCount {
  const plan = resolveSamplePlan()
  if (plan.mode === 'fixed' && plan.target) return plan.target
  const span = plan.max - plan.min + 1
  return (plan.min + Math.floor(random() * span)) as SampleCount
}

export function takeDeck<T>(items: T[], size: number, random = Math.random): T[] {
  if (items.length <= size) return [...items]
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, size)
}
