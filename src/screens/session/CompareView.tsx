import { useState } from 'react'
import { useStore } from '../../state/store'
import type { Candidate, Route, Session } from '../../lib/types'
import CodeBlock from '../../components/CodeBlock'
import PixelIcon from '../../components/PixelIcon'
import { Button, Chip, DecisionBadge, EmptyState, OutcomeBadge, Readability, SimulatedTag } from '../../components/ui'

/** Side-by-side comparison. Shows validation outcomes only when a report actually exists. */
export default function CompareView({ ids, session, back }: { ids?: string[]; session?: Session; back?: Route }) {
  const { state, go, dispatch } = useStore()
  const pool: Candidate[] = session
    ? session.rounds.flatMap((r) => r.candidateIds.map((id) => state.candidates[id])).filter(Boolean)
    : (ids ?? []).map((id) => state.candidates[id]).filter(Boolean)
  const [selected, setSelected] = useState<string[]>(() => {
    const base = (ids ?? []).filter((id) => state.candidates[id])
    if (base.length >= 2 || !session) return base.slice(0, 3)
    const r = session.rounds[session.rounds.length - 1]
    const extra = r.candidateIds.filter((id) => !base.includes(id) && r.decisions[id] === 'like')
    return [...base, ...extra, ...r.candidateIds.filter((id) => !base.includes(id) && !extra.includes(id))].slice(0, 2)
  })
  const list = selected.map((id) => state.candidates[id]).filter(Boolean)
  const toggle = (id: string) => setSelected((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id].slice(-3)))
  const info = (c: Candidate) => {
    const s = state.sessions[c.sessionId]
    const r = s?.rounds[c.roundIndex]
    return { decision: r?.decisions[c.id], report: r?.reports[c.id], validated: r?.status === 'validated', round: r }
  }
  const anyReport = list.some((c) => info(c).report)
  const returnTo = () => (session ? go({ name: 'session', sessionId: session.id, stage: 'review' }) : back ? go(back) : go({ name: 'saved' }))
  const cols = list.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'

  return (
    <div className="space-y-5">
      <div className="soft-card flex flex-wrap items-center gap-3 rounded-[26px] p-4">
        <Button variant="ghost" size="sm" icon="chevron" onClick={returnTo} className="[&>svg]:rotate-180">
          Back
        </Button>
        <div className="flex-1">
          <h2 className="text-xl font-black">Side-by-side comparison</h2>
          <p className="text-sm text-ink-soft">
            {anyReport ? 'Includes validation results where they exist.' : 'Before validation: only approach, structure and trade-offs are shown.'}
          </p>
        </div>
        {!anyReport && (
          <Chip tone="violet" icon="lock">
            Outcomes hidden until validation
          </Chip>
        )}
      </div>

      {pool.length > 0 && (
        <div className="scrollbar-soft flex gap-2 overflow-x-auto pb-1" aria-label="Choose candidates to compare">
          {pool.map((c) => {
            const on = selected.includes(c.id)
            return (
              <button
                key={c.id}
                onClick={() => toggle(c.id)}
                aria-pressed={on}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-extrabold transition ${on ? 'bg-violet text-white' : 'bg-white/70 text-ink-soft hover:bg-white'}`}
              >
                <span className="font-pixel text-xs opacity-70">R{c.roundIndex + 1}</span>
                {c.title}
              </button>
            )
          })}
        </div>
      )}

      {list.length < 2 ? (
        <EmptyState icon="compare" title="Pick at least two" body="Choose two or three implementations above to compare them side by side." />
      ) : (
        <div className={`grid gap-4 ${cols}`}>
          {list.map((c) => {
            const { decision, report, round } = info(c)
            return (
              <div key={c.id} className="soft-card flex min-w-0 flex-col rounded-[28px] p-5">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Chip tone="violet">{c.family}</Chip>
                  <DecisionBadge decision={decision} size="sm" />
                </div>
                <h3 className="text-xl font-black">{c.title}</h3>
                <p className="mt-1 min-h-[44px] text-sm text-ink-soft">{c.summary}</p>

                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <Row label="Time" value={<span className="font-mono font-semibold">{c.time}</span>} />
                  <Row label="Space" value={<span className="font-mono font-semibold">{c.space}</span>} />
                  <Row label="Lines" value={c.code.split('\n').length} />
                  <Row label="Readability" value={<Readability value={c.readability} />} />
                  <div className="col-span-2">
                    <Row label="Structure" value={<span className="font-mono text-xs">{c.structure}</span>} />
                  </div>
                </dl>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div>
                    <div className="mb-1 font-black text-mint-deep">Advantages</div>
                    <ul className="space-y-1">
                      {c.strengths.map((s) => (
                        <li key={s} className="flex gap-1.5">
                          <PixelIcon name="plus" size={8} className="mt-1.5 text-mint" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1 font-black text-[#b4532a]">Disadvantages</div>
                    <ul className="space-y-1">
                      {c.tradeoffs.map((s) => (
                        <li key={s} className="flex gap-1.5">
                          <span className="mt-2 h-1 w-2 shrink-0 bg-peach" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl bg-lav-100 p-3">
                  <div className="mb-1 flex items-center gap-2 text-xs font-extrabold tracking-wide text-ink-faint uppercase">
                    Validation {report && <SimulatedTag />}
                  </div>
                  {report ? (
                    <div>
                      <OutcomeBadge outcome={report.outcome} />
                      <p className="mt-1.5 text-sm">{report.summary}</p>
                    </div>
                  ) : round?.status === 'validated' ? (
                    <p className="text-sm text-ink-soft">Not selected for validation.</p>
                  ) : (
                    <p className="flex items-center gap-2 text-sm text-ink-soft">
                      <PixelIcon name="lock" size={12} /> Hidden until validation
                    </p>
                  )}
                </div>

                <CodeBlock code={c.code} size="sm" className="mt-4" />
                <Button variant="ghost" size="sm" icon="eye" className="mt-3 self-start" onClick={() => dispatch({ type: 'DETAIL', id: c.id })}>
                  Full details
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2">
      <dt className="text-xs font-bold text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
