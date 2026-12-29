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

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <section className="flex flex-col items-center gap-4 pt-1 text-center sm:flex-row sm:items-end sm:text-left">
        <div className="relative shrink-0 px-4 pb-3">
          <span className="absolute bottom-0 left-1/2 h-16 w-[118%] -translate-x-1/2 rounded-[50%] bg-white shadow-[0_10px_24px_-12px_rgba(91,61,216,0.25)]" aria-hidden />
          <span className="absolute bottom-6 left-[-8%] h-12 w-20 rounded-full bg-white/90" aria-hidden />
          <span className="absolute right-[-6%] bottom-7 h-10 w-16 rounded-full bg-white/90" aria-hidden />
          <Mascot size={176} pose="laptop" bubble="none" dialogSide="right" />
        </div>
        <div className="pb-2">
          <div className="font-pixel text-sm tracking-wide text-violet">
            HEY THERE!<span className="hey-caret">_</span>
          </div>
          <h1 className="mt-1 text-4xl leading-[1.02] font-black tracking-tight text-[#24224f] sm:text-5xl">
            What are we
            <br />
            <span className="text-violet">shipping</span> today?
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
          className="flex w-full items-center gap-4 rounded-[22px] border border-white/80 bg-white/85 p-3.5 text-left shadow-[0_16px_30px_-22px_rgba(91,61,216,0.55)] transition hover:-translate-y-0.5"
        >
          {active.challenge.repo ? (
            <ProviderBadge provider={active.challenge.repo.provider} size={40} />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 text-violet">
              <PixelIcon name="folder" size={18} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-extrabold text-ink-faint">CONTINUE · ROUND {latestRound(active).index + 1}</span>
            <span className="block truncate font-black">{active.challenge.title}</span>
          </span>
          <span className="flex items-center gap-2 rounded-xl bg-violet px-4 py-2 text-sm font-extrabold text-white">
            Resume <PixelIcon name="play" size={9} />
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
