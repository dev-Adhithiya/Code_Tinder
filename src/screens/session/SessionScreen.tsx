import { defaultStage, latestRound, useStore } from '../../state/store'
import type { Session, Stage } from '../../lib/types'
import PixelIcon, { type IconName } from '../../components/PixelIcon'
import { Chip } from '../../components/ui'
import Generating from './Generating'
import Swipe from './Swipe'
import Review from './Review'
import CompareView from './CompareView'
import SelectValidation from './SelectValidation'
import Validating from './Validating'
import Reveal from './Reveal'
import Learn from './Learn'
import Improve from './Improve'
import Summary from './Summary'
import Versions from './Versions'
import Overview from './Overview'

const STEPS: { id: Stage; label: string; icon: IconName; rank: number; also?: Stage[] }[] = [
  { id: 'overview', label: 'Challenge', icon: 'list', rank: 0 },
  { id: 'generating', label: 'Generate', icon: 'sparkle', rank: 1 },
  { id: 'swipe', label: 'Swipe', icon: 'heart', rank: 2 },
  { id: 'review', label: 'Review', icon: 'compare', rank: 3, also: ['compare'] },
  { id: 'select', label: 'Validate', icon: 'flask', rank: 3, also: ['validating'] },
  { id: 'reveal', label: 'Reveal', icon: 'eye', rank: 5 },
  { id: 'learn', label: 'Learn', icon: 'star', rank: 5 },
  { id: 'improve', label: 'Improve', icon: 'loop', rank: 5 },
]

const statusRank = { generating: 1, swiping: 2, reviewing: 3, validating: 4, validated: 5 }

function Stepper({ session, stage }: { session: Session; stage: Stage }) {
  const { go } = useStore()
  const rank = statusRank[latestRound(session).status]
  const currentIdx = STEPS.findIndex((s) => s.id === stage || s.also?.includes(stage))
  return (
    <nav aria-label="Session stages" className="scrollbar-soft -mx-1 overflow-x-auto px-1 pb-1">
      <ol className="flex min-w-max items-center gap-1.5">
        {STEPS.map((s, i) => {
          const reachable = s.rank <= rank
          const on = i === currentIdx
          const done = !on && reachable && (s.rank < rank || (s.id === 'select' && rank >= 4))
          return (
            <li key={s.id} className="flex items-center gap-1.5">
              <button
                disabled={!reachable}
                onClick={() => go({ name: 'session', sessionId: session.id, stage: s.id === 'select' && rank === 4 ? 'validating' : s.id })}
                aria-current={on ? 'step' : undefined}
                className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-extrabold transition ${
                  on
                    ? 'btn-3d bg-ink text-white [--btn-edge:#120e2c]'
                    : done
                      ? 'bg-white/80 text-ink hover:bg-white'
                      : reachable
                        ? 'bg-white/60 text-ink-soft hover:bg-white'
                        : 'bg-white/30 text-ink-faint/70'
                }`}
              >
                <span className={`grid h-5 w-5 place-items-center rounded-md ${on ? 'bg-white/15' : done ? 'bg-mint-soft text-mint-deep' : ''}`}>
                  <PixelIcon name={done ? 'check' : s.icon} size={11} />
                </span>
                {s.label}
              </button>
              {i < STEPS.length - 1 && <span className={`h-0.5 w-3 rounded ${s.rank < rank ? 'bg-violet/50' : 'bg-lav-300/60'}`} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export default function SessionScreen({ sessionId, stage: requested, compare }: { sessionId: string; stage?: Stage; compare?: string[] }) {
  const { state, go } = useStore()
  const session = state.sessions[sessionId]
  if (!session)
    return (
      <div className="py-20 text-center">
        <p className="font-bold">That session no longer exists.</p>
        <button className="mt-3 font-extrabold text-violet" onClick={() => go({ name: 'home' })}>
          Go home
        </button>
      </div>
    )
  const stage = requested ?? defaultStage(session)
  const round = latestRound(session)

  return (
    <div className="mx-auto max-w-[1400px] space-y-4">
      <div className="soft-card relative overflow-hidden rounded-[28px] px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <PixelIcon name="trophy" size={34} className="hidden text-sun drop-shadow-[0_3px_0_#a8740a] sm:block" />
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-violet px-2.5 py-0.5 text-xs font-extrabold text-white">Session #{session.number}</span>
              <Chip tone={round.kind === 'improvement' ? 'mint' : 'sky'} icon={round.kind === 'improvement' ? 'loop' : 'sparkle'}>
                Round {round.index + 1}
                {round.kind === 'improvement' ? ' · Improvement' : ''}
              </Chip>
              {session.status === 'completed' && (
                <Chip tone="mint" icon="check">
                  Completed
                </Chip>
              )}
            </div>
            <h1 className="truncate text-lg font-black sm:text-xl">{session.challenge.title}</h1>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-xl bg-white/80 px-3 py-2 text-sm font-extrabold sm:flex">
              <span className="h-3 w-3 rounded-sm bg-gradient-to-br from-sky to-sun" />
              {session.challenge.language[0].toUpperCase() + session.challenge.language.slice(1)}
            </span>
            <HeaderBtn icon="branch" label="Versions" on={stage === 'versions'} onClick={() => go({ name: 'session', sessionId, stage: 'versions' })} />
            <HeaderBtn icon="trophy" label="Summary" on={stage === 'summary'} onClick={() => go({ name: 'session', sessionId, stage: 'summary' })} />
            <HeaderBtn icon="logout" label="Leave" onClick={() => go({ name: 'home' })} title="Leave session — progress is saved" />
          </div>
        </div>
        <div className="mt-3">
          <Stepper session={session} stage={stage} />
        </div>
      </div>

      <div key={`${stage}-${round.index}`} className="animate-rise">
        {stage === 'overview' && <Overview session={session} />}
        {stage === 'generating' && <Generating session={session} />}
        {stage === 'swipe' && <Swipe session={session} />}
        {stage === 'review' && <Review session={session} />}
        {stage === 'compare' && <CompareView ids={compare} session={session} />}
        {stage === 'select' && <SelectValidation session={session} />}
        {stage === 'validating' && <Validating session={session} />}
        {stage === 'reveal' && <Reveal session={session} />}
        {stage === 'learn' && <Learn session={session} />}
        {stage === 'improve' && <Improve session={session} />}
        {stage === 'summary' && <Summary session={session} />}
        {stage === 'versions' && <Versions session={session} />}
      </div>
    </div>
  )
}

function HeaderBtn({ icon, label, onClick, on, title }: { icon: IconName; label: string; onClick: () => void; on?: boolean; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title ?? label}
      className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-extrabold transition ${on ? 'bg-violet text-white' : 'bg-white/80 text-ink-soft hover:text-ink'}`}
    >
      <PixelIcon name={icon} size={14} />
      <span className="hidden md:inline">{label}</span>
    </button>
  )
}
