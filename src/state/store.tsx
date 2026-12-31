import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import type { Candidate, Challenge, Decision, Provider, Route, Round, SavedItem, Session, Shipment, ValidationReport } from '../lib/types'
import { ACHIEVEMENTS, computeAchievements } from '../lib/achievements'
import { api, type AuthUser, type Bootstrap } from '../api/client'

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
  user: AuthUser | null
  toasts: Toast[]
  detailId: string | null
  progress: Record<string, { stage: number; logs: string[] }>
}

type Action =
  | { type: 'NAVIGATE'; route: Route }
  | { type: 'HYDRATE'; data: Bootstrap }
  | { type: 'CREATE_SESSION'; session: Session }
  | { type: 'REPLACE_SESSION'; session: Session }
  | { type: 'CANDIDATES_READY'; sessionId: string; roundIndex: number; candidates: Candidate[] }
  | { type: 'UPSERT_CANDIDATE'; candidate: Candidate }
  | { type: 'DECIDE'; sessionId: string; roundIndex: number; candidateId: string; decision: Decision }
  | { type: 'START_VALIDATION'; sessionId: string; roundIndex: number; ids: string[] }
  | { type: 'PROGRESS'; candidateId: string; stage: number; log: string }
  | { type: 'REPORT'; sessionId: string; roundIndex: number; report: ValidationReport }
  | { type: 'START_IMPROVEMENT'; sessionId: string; prompt: string; session?: Session }
  | { type: 'SET_FINAL'; sessionId: string; candidateId: string }
  | { type: 'SHIP'; sessionId: string; candidateId: string; shipment: Shipment }
  | { type: 'SAVE'; candidateId: string; via: SavedItem['via'] }
  | { type: 'UNSAVE'; candidateId: string }
  | { type: 'UNLOCK'; ids: string[] }
  | { type: 'TOAST'; toast: Omit<Toast, 'id'> }
  | { type: 'DISMISS'; id: number }
  | { type: 'DETAIL'; id: string | null }
  | { type: 'SETTINGS'; settings: Partial<Settings> }
  | { type: 'PAUSE'; sessionId: string }
  | { type: 'RESUME'; sessionId: string }
  | { type: 'RESET' }

let toastId = 1
const now = () => new Date().toISOString()

function emptyState(): State {
  return {
    route: { name: 'home' },
    sessions: {},
    sessionOrder: [],
    candidates: {},
    saved: [],
    achievements: {},
    settings: { name: 'Developer', mascot: true, pokes: 0, connected: {} },
    user: null,
    toasts: [],
    detailId: null,
    progress: {},
  }
}

const ROUTE_KEY = 'code-tinder:route'

function readRoute(): Route {
  try {
    const raw = sessionStorage.getItem(ROUTE_KEY)
    if (!raw) return { name: 'home' }
    return JSON.parse(raw) as Route
  } catch {
    return { name: 'home' }
  }
}

function fromBootstrap(data: Bootstrap): State {
  return {
    ...emptyState(),
    route: readRoute(),
    user: data.user,
    sessions: data.sessions,
    sessionOrder: data.sessionOrder,
    candidates: data.candidates,
    saved: data.saved,
    achievements: data.achievements,
    settings: {
      name: data.preferences.name,
      mascot: data.preferences.mascot,
      pokes: data.preferences.pokes,
      connected: data.preferences.connected as Settings['connected'],
    },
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
    case 'HYDRATE':
      return { ...fromBootstrap(a.data), route: state.route, toasts: state.toasts }
    case 'CREATE_SESSION':
      return {
        ...state,
        sessions: { ...state.sessions, [a.session.id]: a.session },
        sessionOrder: [a.session.id, ...state.sessionOrder.filter((id) => id !== a.session.id)],
        route: { name: 'session', sessionId: a.session.id, stage: a.session.stage === 'context' ? 'context' : 'generating' },
      }
    case 'REPLACE_SESSION':
      return { ...state, sessions: { ...state.sessions, [a.session.id]: a.session } }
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
    case 'UPSERT_CANDIDATE':
      return { ...state, candidates: { ...state.candidates, [a.candidate.id]: a.candidate } }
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
      if (a.session) {
        const next = a.session
        return {
          ...state,
          sessions: { ...state.sessions, [next.id]: next },
          sessionOrder: [next.id, ...state.sessionOrder.filter((id) => id !== next.id)],
          route: { name: 'session', sessionId: next.id, stage: 'generating' },
        }
      }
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
    case 'PAUSE': {
      const s = state.sessions[a.sessionId]
      if (!s) return state
      return { ...state, sessions: { ...state.sessions, [s.id]: { ...s, status: 'paused', updatedAt: now() } } }
    }
    case 'RESUME': {
      const s = state.sessions[a.sessionId]
      if (!s || s.status === 'completed') return state
      return { ...state, sessions: { ...state.sessions, [s.id]: { ...s, status: 'active', updatedAt: now() } } }
    }
    case 'RESET':
      return { ...emptyState(), user: state.user, settings: state.settings }
  }
}

async function persist(action: Action, state: State) {
  switch (action.type) {
    case 'DECIDE':
      await api.decide(action.sessionId, action.roundIndex, action.candidateId, action.decision)
      break
    case 'START_VALIDATION':
      await api.startValidation(action.sessionId, action.roundIndex, action.ids)
      break
    case 'REPORT':
      break
    case 'UPSERT_CANDIDATE':
      break
    case 'SAVE':
      await api.save(action.candidateId, action.via)
      break
    case 'UNSAVE':
      await api.unsave(action.candidateId)
      break
    case 'SETTINGS':
      await api.updateMe({
        name: action.settings.name,
        mascot: action.settings.mascot,
        pokes: action.settings.pokes,
        connected: action.settings.connected,
      })
      break
    case 'UNLOCK': {
      const achievements = { ...state.achievements }
      action.ids.forEach((id) => {
        if (!achievements[id]) achievements[id] = new Date().toISOString()
      })
      await api.achievements(achievements)
      break
    }
    case 'PAUSE':
      await api.patchSession(action.sessionId, { status: 'paused' })
      break
    case 'RESUME':
      await api.patchSession(action.sessionId, { status: 'active' })
      break
    case 'SHIP':
      break
    case 'SET_FINAL':
      await api.patchSession(action.sessionId, { status: 'completed', finalCandidateId: action.candidateId })
      break
    case 'RESET':
      await api.reset()
      break
    default:
      break
  }
}

interface Ctx {
  state: State
  dispatch: React.Dispatch<Action>
  go: (route: Route) => void
  reload: () => Promise<void>
}

const StoreContext = createContext<Ctx | null>(null)

export function StoreProvider({ children, bootstrap }: { children: ReactNode; bootstrap: Bootstrap }) {
  const [state, dispatch] = useReducer(reducer, bootstrap, fromBootstrap)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    sessionStorage.setItem(ROUTE_KEY, JSON.stringify(state.route))
  }, [state.route])

  const wrapped = useMemo(() => {
    let hydrateSeq = 0
    const run: React.Dispatch<Action> = (action) => {
      dispatch(action)
      void persist(action, stateRef.current)
        .then(async () => {
          if (action.type !== 'DECIDE' && action.type !== 'SAVE') return
          const seq = ++hydrateSeq
          const data = await api.bootstrap()
          if (seq !== hydrateSeq) return
          dispatch({ type: 'HYDRATE', data })
        })
        .catch((err) => {
          dispatch({ type: 'TOAST', toast: { kind: 'warning', title: 'Could not save', body: err instanceof Error ? err.message : 'Please retry' } })
          if (action.type === 'DECIDE' || action.type === 'SAVE') {
            const seq = ++hydrateSeq
            void api.bootstrap().then((data) => {
              if (seq !== hydrateSeq) return
              dispatch({ type: 'HYDRATE', data })
            }).catch(() => undefined)
          }
        })
    }
    return run
  }, [])

  const first = useRef(true)
  useEffect(() => {
    const unlocked = computeAchievements(state.sessions, state.candidates)
    const fresh = [...unlocked].filter((id) => !state.achievements[id])
    if (!fresh.length) return
    wrapped({ type: 'UNLOCK', ids: fresh })
    if (first.current && fresh.length > 3) return
    fresh.forEach((id) => {
      const a = ACHIEVEMENTS.find((x) => x.id === id)!
      wrapped({ type: 'TOAST', toast: { kind: 'achievement', title: a.title, body: a.description } })
    })
  }, [state.sessions, state.candidates, state.achievements, wrapped])
  useEffect(() => {
    first.current = false
  }, [])

  const value = useMemo(
    () => ({
      state,
      dispatch: wrapped,
      go: (route: Route) => {
        wrapped({ type: 'NAVIGATE', route })
        window.scrollTo({ top: 0 })
      },
      reload: async () => {
        const data = await api.bootstrap()
        dispatch({ type: 'HYDRATE', data })
      },
    }),
    [state, wrapped],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore outside provider')
  return ctx
}

export function useOptionalStore() {
  return useContext(StoreContext)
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
    rounds: [{ index: 0, kind: 'initial', candidateIds: [], decisions: {}, selectedIds: [], reports: {}, status: 'generating', createdAt: t }],
  }
}

export function defaultStage(s: Session) {
  if (s.status === 'completed') return 'ship' as const
  if (s.stage && s.stage !== 'generating') return s.stage
  const r = latestRound(s)
  return ({ generating: 'generating', swiping: 'swipe', reviewing: 'review', validating: 'validating', validated: 'reveal' } as const)[r.status]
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
