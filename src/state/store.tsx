import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import type { Candidate, Challenge, Decision, Provider, Route, Round, SavedItem, Session, Shipment, ValidationReport } from '../lib/types'
import { seedState } from '../mock/seed'
import { ACHIEVEMENTS, computeAchievements } from '../lib/achievements'

export interface Toast {
  id: number
  kind: 'achievement' | 'info' | 'warning'
  title: string
  body?: string
}

export interface Settings {
  name: string
  mascot: boolean
  pokes: number
  connected: Partial<Record<Provider, string>>
}

export interface State {
  route: Route
  sessions: Record<string, Session>
  sessionOrder: string[]
  candidates: Record<string, Candidate>
  saved: SavedItem[]
  achievements: Record<string, string>
  settings: Settings
  // Runtime-only (not persisted)
  toasts: Toast[]
  detailId: string | null
  progress: Record<string, { stage: number; logs: string[] }>
}

type Action =
  | { type: 'NAVIGATE'; route: Route }
  | { type: 'CREATE_SESSION'; session: Session }
  | { type: 'CANDIDATES_READY'; sessionId: string; roundIndex: number; candidates: Candidate[] }
  | { type: 'DECIDE'; sessionId: string; roundIndex: number; candidateId: string; decision: Decision }
  | { type: 'START_VALIDATION'; sessionId: string; roundIndex: number; ids: string[] }
  | { type: 'PROGRESS'; candidateId: string; stage: number; log: string }
  | { type: 'REPORT'; sessionId: string; roundIndex: number; report: ValidationReport }
  | { type: 'START_IMPROVEMENT'; sessionId: string; prompt: string }
  | { type: 'SET_FINAL'; sessionId: string; candidateId: string }
  | { type: 'SHIP'; sessionId: string; candidateId: string; shipment: Shipment }
  | { type: 'SAVE'; candidateId: string; via: SavedItem['via'] }
  | { type: 'UNSAVE'; candidateId: string }
  | { type: 'UNLOCK'; ids: string[] }
  | { type: 'TOAST'; toast: Omit<Toast, 'id'> }
  | { type: 'DISMISS'; id: number }
  | { type: 'DETAIL'; id: string | null }
  | { type: 'SETTINGS'; settings: Partial<Settings> }
  | { type: 'RESET' }

const STORAGE_KEY = 'code-tinder:v2'
let toastId = 1
const now = () => new Date().toISOString()

function initialState(): State {
  const seed = seedState()
  const unlocked = computeAchievements(seed.sessions, seed.candidates)
  const achievements: Record<string, string> = {}
  unlocked.forEach((id) => (achievements[id] = seed.sessions['s-past-10'].createdAt))
  return {
    route: { name: 'home' },
    ...seed,
    achievements,
    settings: { name: 'Alex Rivera', mascot: true, pokes: 0, connected: {} },
    toasts: [],
    detailId: null,
    progress: {},
  }
}

function load(): State {
  const base = initialState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const saved = JSON.parse(raw)
    return { ...base, ...saved, settings: { ...base.settings, ...saved.settings }, toasts: [], detailId: null, progress: {} }
  } catch {
    return base
  }
}

function updateRound(state: State, sessionId: string, roundIndex: number, fn: (r: Round) => Round): State {
  const s = state.sessions[sessionId]
  if (!s) return state
  return {
    ...state,
    sessions: {
      ...state.sessions,
      [sessionId]: { ...s, updatedAt: now(), rounds: s.rounds.map((r) => (r.index === roundIndex ? fn(r) : r)) },
    },
  }
}

function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'NAVIGATE':
      return { ...state, route: a.route, detailId: null }
    case 'CREATE_SESSION':
      return {
        ...state,
        sessions: { ...state.sessions, [a.session.id]: a.session },
        sessionOrder: [a.session.id, ...state.sessionOrder],
        route: { name: 'session', sessionId: a.session.id, stage: 'generating' },
      }
    case 'CANDIDATES_READY': {
      const candidates = { ...state.candidates }
      a.candidates.forEach((c) => (candidates[c.id] = c))
      const next = updateRound(state, a.sessionId, a.roundIndex, (r) => ({
        ...r,
        candidateIds: a.candidates.map((c) => c.id),
        status: 'swiping',
      }))
      return { ...next, candidates }
    }
    case 'DECIDE': {
      let next = updateRound(state, a.sessionId, a.roundIndex, (r) => {
        const decisions = { ...r.decisions, [a.candidateId]: a.decision }
        const done = r.candidateIds.every((id) => decisions[id])
        return { ...r, decisions, status: r.status === 'swiping' && done ? 'reviewing' : r.status }
      })
      if (a.decision === 'save' && !state.saved.some((s) => s.candidateId === a.candidateId))
        next = { ...next, saved: [{ candidateId: a.candidateId, savedAt: now(), via: 'swipe' }, ...next.saved] }
      return next
    }
    case 'START_VALIDATION':
      return updateRound(state, a.sessionId, a.roundIndex, (r) => ({
        ...r,
        selectedIds: [...new Set([...r.selectedIds, ...a.ids])],
        status: 'validating',
      }))
    case 'PROGRESS': {
      const p = state.progress[a.candidateId] ?? { stage: 0, logs: [] }
      return { ...state, progress: { ...state.progress, [a.candidateId]: { stage: a.stage, logs: [...p.logs, a.log] } } }
    }
    case 'REPORT':
      return updateRound(state, a.sessionId, a.roundIndex, (r) => {
        const reports = { ...r.reports, [a.report.candidateId]: a.report }
        const done = r.selectedIds.every((id) => reports[id])
        return { ...r, reports, status: done ? 'validated' : r.status }
      })
    case 'START_IMPROVEMENT': {
      const s = state.sessions[a.sessionId]
      const round: Round = {
        index: s.rounds.length,
        kind: 'improvement',
        prompt: a.prompt,
        candidateIds: [],
        decisions: {},
        selectedIds: [],
        reports: {},
        status: 'generating',
        createdAt: now(),
      }
      return {
        ...state,
        sessions: { ...state.sessions, [s.id]: { ...s, status: 'active', updatedAt: now(), rounds: [...s.rounds, round] } },
        sessionOrder: [s.id, ...state.sessionOrder.filter((id) => id !== s.id)],
        route: { name: 'session', sessionId: s.id, stage: 'generating' },
      }
    }
    case 'SET_FINAL': {
      const s = state.sessions[a.sessionId]
      return {
        ...state,
        sessions: { ...state.sessions, [s.id]: { ...s, finalCandidateId: a.candidateId, status: 'completed', updatedAt: now() } },
      }
    }
    case 'SHIP': {
      const s = state.sessions[a.sessionId]
      return {
        ...state,
        sessions: { ...state.sessions, [s.id]: { ...s, finalCandidateId: a.candidateId, shipped: a.shipment, status: 'completed', updatedAt: now() } },
      }
    }
    case 'SAVE':
      if (state.saved.some((s) => s.candidateId === a.candidateId)) return state
      return { ...state, saved: [{ candidateId: a.candidateId, savedAt: now(), via: a.via }, ...state.saved] }
    case 'UNSAVE':
      return { ...state, saved: state.saved.filter((s) => s.candidateId !== a.candidateId) }
    case 'UNLOCK': {
      const achievements = { ...state.achievements }
      a.ids.forEach((id) => (achievements[id] = now()))
      return { ...state, achievements }
    }
    case 'TOAST':
      return { ...state, toasts: [...state.toasts, { ...a.toast, id: toastId++ }] }
    case 'DISMISS':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== a.id) }
    case 'DETAIL':
      return { ...state, detailId: a.id }
    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...a.settings } }
    case 'RESET':
      return initialState()
  }
}

interface Ctx {
  state: State
  dispatch: React.Dispatch<Action>
  go: (route: Route) => void
}

const StoreContext = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  // Persist durable state so a session can be left and resumed later.
  useEffect(() => {
    const { toasts: _t, detailId: _d, progress: _p, ...durable } = state
    localStorage.setItem(STORAGE_KEY, JSON.stringify(durable))
  }, [state])

  // Unlock achievements as session data changes.
  const first = useRef(true)
  useEffect(() => {
    const unlocked = computeAchievements(state.sessions, state.candidates)
    const fresh = [...unlocked].filter((id) => !state.achievements[id])
    if (!fresh.length) return
    dispatch({ type: 'UNLOCK', ids: fresh })
    if (first.current && fresh.length > 3) return
    fresh.forEach((id) => {
      const a = ACHIEVEMENTS.find((x) => x.id === id)!
      dispatch({ type: 'TOAST', toast: { kind: 'achievement', title: a.title, body: a.description } })
    })
  }, [state.sessions, state.candidates, state.achievements])
  useEffect(() => {
    first.current = false
  }, [])

  const value = useMemo(
    () => ({
      state,
      dispatch,
      go: (route: Route) => {
        dispatch({ type: 'NAVIGATE', route })
        window.scrollTo({ top: 0 })
      },
    }),
    [state],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore outside provider')
  return ctx
}

export const latestRound = (s: Session) => s.rounds[s.rounds.length - 1]

export function newSession(challenge: Challenge, number: number): Session {
  const id = `s-${Date.now().toString(36)}`
  const t = now()
  return {
    id,
    number,
    challenge,
    createdAt: t,
    updatedAt: t,
    status: 'active',
    rounds: [
      { index: 0, kind: 'initial', candidateIds: [], decisions: {}, selectedIds: [], reports: {}, status: 'generating', createdAt: t },
    ],
  }
}

/** The stage a session should open on, based on its latest round. */
export function defaultStage(s: Session) {
  if (s.status === 'completed') return 'ship' as const
  const r = latestRound(s)
  return ({ generating: 'generating', swiping: 'swipe', reviewing: 'review', validating: 'validating', validated: 'reveal' } as const)[
    r.status
  ]
}

export function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const m = Math.round(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  return `${d} day${d > 1 ? 's' : ''} ago`
}
