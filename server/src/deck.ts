export const DECK_SIZES = [5, 6] as const
export type DeckSize = (typeof DECK_SIZES)[number]

export function pickDeckSize(random = Math.random): DeckSize {
  const forced = Number(process.env.DECK_SIZE)
  if (forced === 5 || forced === 6) return forced
  return random() < 0.5 ? 5 : 6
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
