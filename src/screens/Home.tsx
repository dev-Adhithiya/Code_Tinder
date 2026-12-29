import { useStore, defaultStage, latestRound, timeAgo } from '../state/store'
import Mascot from '../components/Mascot'
import PixelIcon from '../components/PixelIcon'
import WorkflowCards from '../components/WorkflowCards'
import { OutcomeBadge, ProviderBadge } from '../components/ui'

export default function Home() {
  const { state, go, dispatch } = useStore()
  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean)
  const active = sessions.find((s) => s.status === 'active' || s.status === 'paused')
  const recent = sessions.filter((s) => s !== active).slice(0, 3)
  const first = state.settings.name.split(' ')[0]

  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      <section className="flex flex-col items-center gap-3 pt-1 text-center sm:flex-row sm:gap-4 sm:pt-2 sm:text-left">
        <span className="sm:hidden">
          <Mascot size={84} bubble="none" greet ambient dialogSide="right" />
        </span>
        <span className="hidden sm:block">
          <Mascot size={128} bubble="none" greet ambient dialogSide="right" />
        </span>
        <div>
          <div className="font-pixel text-sm text-violet">HEY {first.toUpperCase()}</div>
          <h1 className="mt-1 text-4xl leading-[1.05] font-black tracking-tight sm:text-5xl">
            What are we <span className="bg-gradient-to-r from-violet to-pink bg-clip-text text-transparent">shipping</span> today?
          </h1>
          <p className="mt-2 text-ink-soft">Get several solutions, swipe your favourites, ship the one that works.</p>
        </div>
      </section>

      <WorkflowCards onPick={(w) => go({ name: 'explore', workflow: w })} />

      {active && (
        <button
          onClick={() => {
            if (active.status === 'paused') dispatch({ type: 'RESUME', sessionId: active.id })
            go({ name: 'session', sessionId: active.id, stage: defaultStage(active) })
          }}
          className="soft-card flex w-full items-center gap-4 rounded-[24px] p-4 text-left transition hover:-translate-y-0.5"
        >
          {active.challenge.repo ? (
            <ProviderBadge provider={active.challenge.repo.provider} size={40} />
          ) : (
            <span className="pixel-corners grid h-10 w-10 place-items-center bg-lav-100 text-violet">
              <PixelIcon name="folder" size={18} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-extrabold text-ink-faint">CONTINUE · ROUND {latestRound(active).index + 1}</span>
            <span className="block truncate font-black">{active.challenge.title}</span>
          </span>
          <span className="pixel-corners flex items-center gap-2 bg-ink px-3 py-2 font-pixel text-xs text-white">
            RESUME <PixelIcon name="play" size={9} />
          </span>
        </button>
      )}

      {recent.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black">Recent</h2>
            <button onClick={() => go({ name: 'history' })} className="text-sm font-extrabold text-violet">
              All sessions
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recent.map((s) => {
              const outcome = s.rounds.flatMap((r) => Object.values(r.reports)).find((r) => r.candidateId === s.finalCandidateId)?.outcome
              return (
                <button
                  key={s.id}
                  onClick={() => go({ name: 'session', sessionId: s.id, stage: defaultStage(s) })}
                  className="rounded-[22px] bg-white/60 p-4 text-left transition hover:bg-white"
                >
                  <div className="flex items-center gap-2 text-ink-faint">
                    <PixelIcon name={s.challenge.kind === 'pr' ? 'pr' : 'folder'} size={13} />
                    <span className="text-xs font-bold">{timeAgo(s.updatedAt)}</span>
                    {outcome && (
                      <span className="ml-auto">
                        <OutcomeBadge outcome={outcome} size="sm" />
                      </span>
                    )}
                  </div>
                  <div className="mt-2 line-clamp-2 text-sm font-black">{s.challenge.title}</div>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
