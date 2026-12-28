import { useStore, defaultStage, latestRound, timeAgo } from '../state/store'
import Mascot from '../components/Mascot'
import PixelIcon, { type IconName } from '../components/PixelIcon'
import { Button, Chip, OutcomeBadge, PixelHill, PixelPlus, SectionTitle } from '../components/ui'
import RightRail from './RightRail'
import CodeBlock from '../components/CodeBlock'
import { SCENARIOS } from '../mock/scenarios'

const LOOP: { label: string; icon: IconName; tone: string }[] = [
  { label: 'Create', icon: 'plus', tone: 'bg-lav-100 text-violet' },
  { label: 'Generate', icon: 'sparkle', tone: 'bg-sun-soft text-sun-deep' },
  { label: 'Swipe', icon: 'heart', tone: 'bg-pink-soft text-pink' },
  { label: 'Review', icon: 'list', tone: 'bg-sky-soft text-sky-deep' },
  { label: 'Validate', icon: 'flask', tone: 'bg-mint-soft text-mint-deep' },
  { label: 'Reveal', icon: 'eye', tone: 'bg-peach-soft text-[#b4532a]' },
  { label: 'Learn', icon: 'star', tone: 'bg-lav-100 text-violet' },
  { label: 'Improve', icon: 'loop', tone: 'bg-mint-soft text-mint-deep' },
]

const stageLabel = { generating: 'Generating', swiping: 'Swiping', reviewing: 'Reviewing', validating: 'Validating', validated: 'Results ready' }

export default function Home() {
  const { state, go } = useStore()
  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean)
  const active = sessions.filter((s) => s.status === 'active')
  const recent = sessions.slice(0, 4)
  const savedPreview = state.saved.slice(0, 2).map((s) => state.candidates[s.candidateId]).filter(Boolean)
  const sample = SCENARIOS.substring.initial[0]

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6">
        {/* Hero */}
        <section className="soft-card relative overflow-hidden rounded-[32px] p-6 sm:p-8">
          <PixelPlus className="top-6 right-[44%] h-6 w-6" />
          <PixelPlus className="bottom-10 left-[46%] h-4 w-4" color="#b9a6ff" />
          <PixelHill className="-right-2 -bottom-2 h-16 w-40 opacity-90" />
          <div className="relative grid items-center gap-6 md:grid-cols-[1.1fr_1fr]">
            <div>
              <Chip tone="violet" icon="sparkle">
                AI coding exploration
              </Chip>
              <h1 className="mt-4 text-4xl leading-[1.02] font-black tracking-tight sm:text-5xl">
                Don't just generate code.
                <span className="block bg-gradient-to-r from-violet to-pink bg-clip-text text-transparent">Let it compete.</span>
              </h1>
              <p className="mt-4 max-w-md text-[17px] text-ink-soft">
                Get several genuinely different implementations, swipe on the ones you like, then let testing reveal which choices actually hold up.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button size="lg" icon="rocket" onClick={() => go({ name: 'explore' })}>
                  Start a new challenge
                </Button>
                {active[0] && (
                  <Button size="lg" variant="soft" icon="play" onClick={() => go({ name: 'session', sessionId: active[0].id, stage: defaultStage(active[0]) })}>
                    Continue #{active[0].number}
                  </Button>
                )}
              </div>
            </div>
            <div className="relative hidden h-[300px] md:block">
              <div className="absolute top-6 left-6 w-[78%] rotate-[-8deg] rounded-3xl bg-white/80 p-3 opacity-70 shadow-lg">
                <div className="h-3 w-24 rounded bg-lav-200" />
                <div className="mt-3 h-28 rounded-2xl bg-code/90" />
              </div>
              <div className="absolute top-0 right-2 w-[80%] rotate-[4deg] rounded-3xl bg-white p-3.5 shadow-[0_24px_40px_-18px_rgba(91,61,216,0.55)]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-black">{sample.title}</span>
                  <Chip tone="sun" icon="bolt">
                    {sample.time}
                  </Chip>
                </div>
                <CodeBlock code={sample.code} maxLines={7} size="sm" chrome={false} />
              </div>
              <Mascot size={118} message="Swipe right on code you love." className="absolute -bottom-2 -left-4" bubble="right" />
            </div>
          </div>
        </section>

        {/* Loop */}
        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-black">How a session flows</h2>
            <span className="font-pixel text-xs text-ink-faint">REPEAT UNTIL IT SURVIVES</span>
          </div>
          <ol className="scrollbar-soft flex gap-2 overflow-x-auto pb-1">
            {LOOP.map((s, i) => (
              <li key={s.label} className="flex shrink-0 items-center gap-2">
                <div className="flex w-[86px] flex-col items-center gap-1.5 rounded-2xl bg-white/70 py-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${s.tone}`}>
                    <PixelIcon name={s.icon} size={16} />
                  </span>
                  <span className="text-xs font-extrabold">{s.label}</span>
                </div>
                {i < LOOP.length - 1 && <PixelIcon name="chevron" size={9} className="text-lav-300" />}
              </li>
            ))}
          </ol>
        </section>

        {/* Continue */}
        {active.length > 0 && (
          <section>
            <SectionTitle eyebrow="PICK UP WHERE YOU LEFT OFF" title="Continue a session" />
            <div className="grid gap-4 md:grid-cols-2">
              {active.map((s) => {
                const r = latestRound(s)
                const decided = Object.keys(r.decisions).length
                const pct = r.candidateIds.length ? Math.round((decided / r.candidateIds.length) * 100) : 0
                return (
                  <button
                    key={s.id}
                    onClick={() => go({ name: 'session', sessionId: s.id, stage: defaultStage(s) })}
                    className="soft-card group rounded-[26px] p-5 text-left transition hover:-translate-y-1"
                  >
                    <div className="flex items-center gap-2">
                      <Chip tone="sun">Session #{s.number}</Chip>
                      <Chip tone="sky">{stageLabel[r.status]}</Chip>
                      <span className="ml-auto text-xs text-ink-faint">{timeAgo(s.updatedAt)}</span>
                    </div>
                    <div className="mt-3 text-lg leading-snug font-black">{s.challenge.title}</div>
                    <div className="mt-4 flex items-center gap-3">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-lav-200">
                        <div className="h-full rounded-full bg-gradient-to-r from-violet to-pink" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs font-extrabold text-ink-soft">
                        Round {r.index + 1} · {decided}/{r.candidateIds.length || '…'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <section>
            <SectionTitle
              title="Recent sessions"
              action={
                <button onClick={() => go({ name: 'history' })} className="text-sm font-extrabold text-violet">
                  View all
                </button>
              }
            />
            <div className="soft-card divide-y divide-lav-200 rounded-[26px] px-2">
              {recent.map((s) => {
                const outcomes = s.rounds.flatMap((r) => Object.values(r.reports).map((x) => x.outcome))
                return (
                  <button
                    key={s.id}
                    onClick={() => go({ name: 'session', sessionId: s.id, stage: s.status === 'completed' ? 'summary' : defaultStage(s) })}
                    className="flex w-full items-center gap-3 px-3 py-3.5 text-left"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 font-pixel text-violet">#{s.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{s.challenge.title}</span>
                      <span className="text-xs text-ink-faint">
                        {s.status === 'completed' ? 'Completed' : 'In progress'} · {timeAgo(s.updatedAt)}
                      </span>
                    </span>
                    <span className="hidden gap-1 sm:flex">
                      {outcomes.slice(0, 3).map((o, i) => (
                        <OutcomeBadge key={i} outcome={o} size="sm" />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
          <section>
            <SectionTitle
              title="Saved implementations"
              action={
                <button onClick={() => go({ name: 'saved' })} className="text-sm font-extrabold text-violet">
                  Open collection
                </button>
              }
            />
            <div className="space-y-3">
              {savedPreview.map((c) => (
                <button
                  key={c.id}
                  onClick={() => go({ name: 'saved' })}
                  className="soft-card flex w-full items-center gap-3 rounded-[22px] p-3.5 text-left"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 text-violet">
                    <PixelIcon name="bookmark" size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold">{c.title}</span>
                    <span className="text-xs text-ink-faint">
                      {state.sessions[c.sessionId]?.challenge.title} · {c.time}
                    </span>
                  </span>
                </button>
              ))}
              <button
                onClick={() => go({ name: 'insights' })}
                className="flex w-full items-center gap-3 rounded-[22px] border-2 border-dashed border-lav-300 p-3.5 text-left text-sm font-bold text-ink-soft hover:border-violet hover:text-violet"
              >
                <PixelIcon name="chart" size={16} /> Explore your coding preferences and history
              </button>
            </div>
          </section>
        </div>
      </div>
      <div className="hidden xl:block">
        <RightRail />
      </div>
    </div>
  )
}
