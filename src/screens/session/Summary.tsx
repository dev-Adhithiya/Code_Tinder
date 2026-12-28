import { useMemo, useState } from 'react'
import { useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import { ACHIEVEMENTS } from '../../lib/achievements'
import { entries, judgementPatterns, preferenceScores, preferenceStatements } from '../../lib/insights'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import CodeBlock from '../../components/CodeBlock'
import { Button, Chip, DecisionBadge, OutcomeBadge, SectionTitle, Stat } from '../../components/ui'

export default function Summary({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const list = useMemo(() => entries(state.sessions, state.candidates, session.id), [state.sessions, state.candidates, session.id])
  const survivors = list.filter((e) => e.outcome === 'SURVIVED')
  const [pick, setPick] = useState(session.finalCandidateId ?? survivors[survivors.length - 1]?.candidate.id)
  const final = session.finalCandidateId ? state.candidates[session.finalCandidateId] : null
  const count = (fn: (e: (typeof list)[number]) => boolean) => list.filter(fn).length
  const earned = ACHIEVEMENTS.filter((a) => state.achievements[a.id] && state.achievements[a.id] >= session.createdAt)
  const lessons = [
    ...judgementPatterns(list).map((p) => p.title),
    ...preferenceStatements(preferenceScores(list)).slice(0, 2),
  ]

  return (
    <div className="space-y-5">
      <div className="soft-card pixel-grid relative flex flex-col items-center gap-5 overflow-hidden rounded-[32px] p-6 text-center md:flex-row md:text-left">
        <Mascot size={120} mood={final ? 'cheer' : 'happy'} message={final ? `Final pick: ${final.title}. Great session!` : 'Choose your final implementation.'} />
        <div className="flex-1">
          <div className="font-pixel text-sm text-violet">SESSION SUMMARY</div>
          <h2 className="text-3xl font-black tracking-tight">{session.challenge.title}</h2>
          <p className="text-ink-soft">
            {session.rounds.length} round{session.rounds.length > 1 ? 's' : ''} · {list.length} implementations explored
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        <Stat icon="heart" value={count((e) => e.decision === 'like')} label="Liked" tone="pink" />
        <Stat icon="x" value={count((e) => e.decision === 'reject')} label="Rejected" tone="ink" />
        <Stat icon="bookmark" value={count((e) => e.decision === 'save')} label="Saved" tone="violet" />
        <Stat icon="skip" value={count((e) => e.decision === 'skip')} label="Skipped" tone="sky" />
        <Stat icon="check" value={count((e) => e.outcome === 'SURVIVED')} label="Survived" tone="mint" />
        <Stat icon="bug" value={count((e) => e.outcome === 'BROKE')} label="Broke" tone="pink" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="soft-card rounded-[28px] p-5">
          <SectionTitle title="Final implementation" eyebrow="YOUR PICK" />
          {survivors.length === 0 ? (
            <p className="text-sm text-ink-soft">No implementation has survived validation yet. Improve and try again to find one.</p>
          ) : (
            <>
              <div className="space-y-2" role="radiogroup" aria-label="Final implementation">
                {survivors.map((e) => (
                  <button
                    key={e.candidate.id}
                    role="radio"
                    aria-checked={pick === e.candidate.id}
                    onClick={() => setPick(e.candidate.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${pick === e.candidate.id ? 'border-violet bg-white' : 'border-transparent bg-white/60'}`}
                  >
                    <span className={`grid h-5 w-5 place-items-center rounded-full border-2 ${pick === e.candidate.id ? 'border-violet' : 'border-lav-300'}`}>
                      {pick === e.candidate.id && <span className="h-2.5 w-2.5 rounded-full bg-violet" />}
                    </span>
                    <span className="flex-1 font-black">{e.candidate.title}</span>
                    <span className="text-xs font-bold text-ink-faint">Round {e.roundIndex + 1}</span>
                    <DecisionBadge decision={e.decision} size="sm" />
                    {session.finalCandidateId === e.candidate.id && (
                      <Chip tone="sun" icon="trophy">
                        Final
                      </Chip>
                    )}
                  </button>
                ))}
              </div>
              {pick && <CodeBlock code={state.candidates[pick].code} size="sm" className="mt-4" />}
              <Button
                className="mt-4"
                icon="trophy"
                disabled={!pick || pick === session.finalCandidateId}
                onClick={() => {
                  dispatch({ type: 'SET_FINAL', sessionId: session.id, candidateId: pick! })
                  dispatch({ type: 'TOAST', toast: { kind: 'info', title: 'Final implementation recorded', body: state.candidates[pick!].title } })
                }}
              >
                {session.finalCandidateId ? (pick === session.finalCandidateId ? 'Final selected' : 'Change final') : 'Mark as final & complete'}
              </Button>
            </>
          )}
        </section>

        <section className="space-y-5">
          <div className="soft-card rounded-[28px] p-5">
            <SectionTitle title="Lessons" eyebrow="WHAT TO REMEMBER" className="!mb-3" />
            <ul className="space-y-2 text-sm">
              {lessons.map((l) => (
                <li key={l} className="flex gap-2 rounded-xl bg-white/70 px-3 py-2 font-bold">
                  <PixelIcon name="star" size={12} className="mt-0.5 text-sun" /> {l}
                </li>
              ))}
            </ul>
          </div>
          {earned.length > 0 && (
            <div className="soft-card rounded-[28px] p-5">
              <SectionTitle title="Achievements earned" className="!mb-3" />
              <div className="flex flex-wrap gap-2">
                {earned.map((a) => (
                  <Chip key={a.id} tone={a.tone} icon="trophy">
                    {a.title}
                  </Chip>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="soft-card rounded-[28px] p-5">
        <SectionTitle title="Decision timeline" eyebrow="EVERY ROUND" />
        <div className="space-y-5">
          {session.rounds.map((r) => (
            <div key={r.index}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-ink px-2.5 py-0.5 font-pixel text-sm text-white">Round {r.index + 1}</span>
                {r.prompt && <span className="text-sm text-ink-soft">"{r.prompt}"</span>}
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {r.candidateIds.map((id) => (
                  <button key={id} onClick={() => dispatch({ type: 'DETAIL', id })} className="rounded-2xl bg-white/80 p-3 text-left hover:bg-white">
                    <div className="truncate font-black">{state.candidates[id]?.title}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <DecisionBadge decision={r.decisions[id]} size="sm" />
                      {r.reports[id] ? <OutcomeBadge outcome={r.reports[id].outcome} size="sm" /> : <Chip className="!py-0.5">Not validated</Chip>}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button icon="rocket" onClick={() => go({ name: 'explore' })}>
          New challenge
        </Button>
        <Button variant="soft" icon="loop" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'improve' })}>
          Keep improving
        </Button>
        <Button variant="soft" icon="chart" onClick={() => go({ name: 'insights' })}>
          View insights
        </Button>
      </div>
    </div>
  )
}
