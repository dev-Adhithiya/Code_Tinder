import { useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Decision, Session } from '../../lib/types'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, Checkbox, Chip, DECISIONS, OutcomeBadge, SectionTitle } from '../../components/ui'

const ORDER: Decision[] = ['like', 'save', 'reject', 'skip']

export default function Review({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const round = latestRound(session)
  const cands = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean)
  const locked = round.status === 'validating' || round.status === 'validated'
  const undecided = cands.filter((c) => !round.decisions[c.id])
  const liked = cands.filter((c) => round.decisions[c.id] === 'like')
  const [compare, setCompare] = useState<string[]>(liked.map((c) => c.id).slice(0, 3))
  const toggle = (id: string) => setCompare((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id].slice(-3)))
  const prev = session.rounds.slice(0, -1)

  return (
    <div className="space-y-5">
      <div className="soft-card flex flex-col items-start gap-5 rounded-[30px] p-6 md:flex-row md:items-center">
        <Mascot size={92} mood="happy" />
        <div className="flex-1">
          <div className="font-pixel text-sm text-violet">STEP 5 · REVIEW</div>
          <h2 className="text-2xl font-black">Here's how you decided</h2>
          <p className="text-ink-soft">
            {locked
              ? 'Validation has started, so these decisions are locked as your original judgement.'
              : 'Revisit candidates, compare favourites and change any decision before validating.'}
          </p>
        </div>
        <div className="grid w-full grid-cols-4 gap-2 md:w-auto">
          {ORDER.map((d) => (
            <div key={d} className="flex min-w-[72px] flex-col items-center rounded-2xl bg-white/80 px-3 py-2.5">
              <span style={{ color: DECISIONS[d].color }}>
                <PixelIcon name={DECISIONS[d].icon} size={16} />
              </span>
              <span className="text-xl font-black">{Object.values(round.decisions).filter((x) => x === d).length}</span>
              <span className="text-[11px] font-bold text-ink-soft">{DECISIONS[d].label}</span>
            </div>
          ))}
        </div>
      </div>

      {undecided.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-sun-soft px-4 py-3 text-sm font-bold text-sun-deep">
          <PixelIcon name="warn" size={14} />
          {undecided.length} candidate{undecided.length > 1 ? 's are' : ' is'} still undecided.
          <button className="ml-auto underline" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'swipe' })}>
            Keep swiping
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {cands.map((c) => {
          const d = round.decisions[c.id]
          const report = round.reports[c.id]
          return (
            <div key={c.id} className="soft-card rounded-[26px] p-4">
              <div className="flex items-start gap-3">
                {!locked && <Checkbox checked={compare.includes(c.id)} onChange={() => toggle(c.id)} label={`Compare ${c.title}`} />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black">{c.title}</h3>
                    <Chip tone="violet">{c.family}</Chip>
                    {report && <OutcomeBadge outcome={report.outcome} size="sm" />}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-soft">{c.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Chip tone="sun" icon="bolt">
                      {c.time}
                    </Chip>
                    {c.tags.slice(0, 2).map((t) => (
                      <Chip key={t}>{t}</Chip>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <div className="grid flex-1 grid-cols-4 gap-1 rounded-2xl bg-lav-100 p-1" role="radiogroup" aria-label={`Decision for ${c.title}`}>
                  {ORDER.map((opt) => {
                    const on = d === opt
                    return (
                      <button
                        key={opt}
                        role="radio"
                        aria-checked={on}
                        disabled={locked && !on}
                        onClick={() => !locked && dispatch({ type: 'DECIDE', sessionId: session.id, roundIndex: round.index, candidateId: c.id, decision: opt })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                          on ? 'bg-white shadow-sm' : 'text-ink-faint hover:text-ink disabled:opacity-40'
                        }`}
                        style={on ? { color: DECISIONS[opt].color } : undefined}
                      >
                        <PixelIcon name={DECISIONS[opt].icon} size={12} />
                        <span className={on ? 'text-ink' : ''}>{DECISIONS[opt].verb}</span>
                      </button>
                    )
                  })}
                </div>
                <Button variant="soft" size="sm" icon="eye" onClick={() => dispatch({ type: 'DETAIL', id: c.id })}>
                  Inspect
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      {prev.length > 0 && (
        <div className="soft-card rounded-[26px] p-5">
          <SectionTitle title="Earlier rounds" eyebrow="STILL AVAILABLE" className="!mb-3" />
          <div className="flex flex-wrap gap-2">
            {prev.flatMap((r) =>
              r.candidateIds.map((id) => {
                const c = state.candidates[id]
                const rep = r.reports[id]
                return (
                  <button key={id} onClick={() => dispatch({ type: 'DETAIL', id })} className="flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm font-bold hover:bg-white">
                    <span className="text-ink-faint">R{r.index + 1}</span> {c?.title}
                    {rep && <OutcomeBadge outcome={rep.outcome} size="sm" />}
                  </button>
                )
              }),
            )}
          </div>
        </div>
      )}

      <div className="soft-card sticky bottom-24 z-20 flex flex-wrap items-center gap-3 rounded-[24px] p-3 lg:bottom-4">
        {!locked && (
          <Button
            variant="soft"
            icon="compare"
            disabled={compare.length < 2}
            onClick={() => go({ name: 'session', sessionId: session.id, stage: 'compare', compare })}
          >
            Compare {compare.length >= 2 ? compare.length : ''} selected
          </Button>
        )}
        <span className="hidden text-sm text-ink-faint md:inline">{locked ? 'Decisions locked after validation started.' : 'Tick up to 3 candidates to compare.'}</span>
        <Button
          className="ml-auto"
          icon="flask"
          disabled={undecided.length > 0}
          onClick={() => go({ name: 'session', sessionId: session.id, stage: locked ? 'reveal' : 'select' })}
        >
          {locked ? 'Go to results' : 'Proceed to validation'}
        </Button>
      </div>
    </div>
  )
}
