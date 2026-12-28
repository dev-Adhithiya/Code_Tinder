// Derives two SEPARATE learning dimensions from local session data:
// 1) preference learning (what the developer likes) and
// 2) engineering judgement (how decisions compared with validation outcomes).
// Preference is never treated as evidence of correctness.
import type { Candidate, Decision, Outcome, Session } from './types'
import { PAST_MISTAKES } from '../mock/scenarios'

export interface Entry {
  candidate: Candidate
  session: Session
  roundIndex: number
  decision?: Decision
  outcome?: Outcome
}

export function entries(sessions: Record<string, Session>, candidates: Record<string, Candidate>, sessionId?: string): Entry[] {
  const out: Entry[] = []
  for (const s of Object.values(sessions)) {
    if (sessionId && s.id !== sessionId) continue
    for (const r of s.rounds) {
      for (const id of r.candidateIds) {
        const c = candidates[id]
        if (!c) continue
        out.push({ candidate: c, session: s, roundIndex: r.index, decision: r.decisions[id], outcome: r.reports[id]?.outcome })
      }
    }
  }
  return out
}

export interface TagScore {
  tag: string
  liked: number
  saved: number
  rejected: number
  score: number
}

export function preferenceScores(list: Entry[]): TagScore[] {
  const map = new Map<string, TagScore>()
  for (const e of list) {
    if (!e.decision || e.decision === 'skip') continue
    for (const tag of e.candidate.tags) {
      const t = map.get(tag) ?? { tag, liked: 0, saved: 0, rejected: 0, score: 0 }
      if (e.decision === 'like') (t.liked++, (t.score += 1))
      if (e.decision === 'save') (t.saved++, (t.score += 0.5))
      if (e.decision === 'reject') (t.rejected++, (t.score -= 1))
      map.set(tag, t)
    }
  }
  return [...map.values()].sort((a, b) => b.score - a.score)
}

export function preferenceStatements(scores: TagScore[]): string[] {
  const out: string[] = []
  const top = scores.filter((s) => s.score > 0).slice(0, 3)
  const bottom = scores.filter((s) => s.score < 0).slice(-2)
  top.forEach((s) => out.push(`Prefers ${s.tag.toLowerCase()} implementations`))
  bottom.forEach((s) => out.push(`Tends to reject ${s.tag.toLowerCase()} approaches`))
  if (!out.length) out.push('Not enough decisions yet to describe your preferences')
  return out
}

export type Matrix = Record<Decision, Record<Outcome, number>>

export function decisionOutcomeMatrix(list: Entry[]): Matrix {
  const blank = () => ({ SURVIVED: 0, BROKE: 0, UNCLEAR: 0 })
  const m: Matrix = { like: blank(), reject: blank(), save: blank(), skip: blank() }
  list.forEach((e) => e.decision && e.outcome && m[e.decision][e.outcome]++)
  return m
}

export interface JudgementPattern {
  tone: 'pink' | 'mint' | 'sun' | 'sky'
  title: string
  detail: string
}

export function judgementPatterns(list: Entry[]): JudgementPattern[] {
  const out: JudgementPattern[] = []
  const likedBroke = list.filter((e) => (e.decision === 'like' || e.decision === 'save') && e.outcome === 'BROKE')
  const rejectedSurvived = list.filter((e) => e.decision === 'reject' && e.outcome === 'SURVIVED')
  const likedSurvived = list.filter((e) => e.decision === 'like' && e.outcome === 'SURVIVED')
  const unclear = list.filter((e) => e.outcome === 'UNCLEAR')

  for (const pm of PAST_MISTAKES) {
    const hits = likedBroke.filter((e) => e.candidate.pattern === pm.pattern)
    if (hits.length >= 2)
      out.push({
        tone: 'pink',
        title: `Recurring: ${pm.name.toLowerCase()}`,
        detail: `Approved ${hits.length} implementations with this pattern that later broke (${hits.map((h) => h.candidate.title).join(', ')}).`,
      })
  }
  if (likedBroke.length)
    out.push({
      tone: 'pink',
      title: `Approved ${likedBroke.length} implementation${likedBroke.length > 1 ? 's' : ''} that broke`,
      detail: 'Concise, elegant code has been winning your approval even when it skips an edge case.',
    })
  if (rejectedSurvived.length)
    out.push({
      tone: 'sky',
      title: `Rejected ${rejectedSurvived.length} implementation${rejectedSurvived.length > 1 ? 's' : ''} that survived`,
      detail: `A rejection is a preference, not a verdict: ${rejectedSurvived.map((e) => e.candidate.title).join(', ')} passed all tested cases.`,
    })
  if (likedSurvived.length)
    out.push({
      tone: 'mint',
      title: `${likedSurvived.length} liked implementation${likedSurvived.length > 1 ? 's' : ''} survived`,
      detail: 'Your taste and the tests agreed on these. Survival covers tested cases only.',
    })
  if (unclear.length)
    out.push({
      tone: 'sun',
      title: `${unclear.length} unclear verdict${unclear.length > 1 ? 's' : ''}`,
      detail: 'Timeouts or unusable tests left these without a reliable result. They are not counted as passes.',
    })
  return out
}

export function matchRate(list: Entry[]) {
  const liked = list.filter((e) => e.decision === 'like' && e.outcome && e.outcome !== 'UNCLEAR')
  if (!liked.length) return null
  return Math.round((liked.filter((e) => e.outcome === 'SURVIVED').length / liked.length) * 100)
}

export function pastMistakeFor(c: Candidate) {
  return c.pattern ? PAST_MISTAKES.find((p) => p.pattern === c.pattern) : undefined
}

const decisionRank: Record<Decision, number> = { like: 0, save: 1, skip: 2, reject: 3 }

/** Passing options, best first: what you liked comes before what you saved, skipped or passed on. */
export function rankSurvivors(list: Entry[]) {
  return list
    .filter((e) => e.outcome === 'SURVIVED')
    .sort((a, b) => decisionRank[a.decision ?? 'skip'] - decisionRank[b.decision ?? 'skip'] || b.roundIndex - a.roundIndex)
}
