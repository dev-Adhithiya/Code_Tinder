import { useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import PixelIcon from '../../components/PixelIcon'
import Mascot from '../../components/Mascot'
import { Button, Checkbox, Chip, DecisionBadge, OutcomeBadge, SimulatedTag } from '../../components/ui'

export default function SelectValidation({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const round = latestRound(session)
  const cands = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean)
  const rank = { like: 0, save: 1, skip: 2, reject: 3 }
  const sorted = [...cands].sort((a, b) => rank[round.decisions[a.id] ?? 'skip'] - rank[round.decisions[b.id] ?? 'skip'])
  const fresh = cands.filter((c) => !round.reports[c.id])
  const [sel, setSel] = useState<string[]>(() => fresh.filter((c) => round.decisions[c.id] === 'like').map((c) => c.id))
  const toggle = (id: string) => setSel((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]))
  const notReady = round.status === 'swiping' || round.status === 'generating'

  const start = () => {
    dispatch({ type: 'START_VALIDATION', sessionId: session.id, roundIndex: round.index, ids: sel })
    go({ name: 'session', sessionId: session.id, stage: 'validating' })
  }

  if (notReady)
    return (
      <div className="soft-card rounded-[28px] p-10 text-center">
        <p className="font-bold">Finish swiping first — validation comes after your decisions.</p>
        <Button className="mt-4" icon="heart" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'swipe' })}>
          Back to swiping
        </Button>
      </div>
    )

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-3">
        <div className="mb-2">
          <div className="font-pixel text-sm text-violet">STEP 6 · SELECT</div>
          <h2 className="text-2xl font-black">Which implementations should face the tests?</h2>
          <p className="text-ink-soft">Only what you select will run. Liked candidates are pre-selected — change it freely.</p>
        </div>
        {sorted.map((c) => {
          const d = round.decisions[c.id]
          const report = round.reports[c.id]
          const on = sel.includes(c.id)
          return (
            <div
              key={c.id}
              className={`flex items-center gap-4 rounded-[24px] border-2 p-4 transition ${
                report ? 'border-transparent bg-white/40' : on ? 'border-violet bg-white shadow-[0_12px_24px_-16px_rgba(91,61,216,0.6)]' : 'border-transparent bg-white/70'
              }`}
            >
              {report ? (
                <span className="grid h-6 w-6 place-items-center text-mint-deep">
                  <PixelIcon name="check" size={14} />
                </span>
              ) : (
                <Checkbox checked={on} onChange={() => toggle(c.id)} label={`Validate ${c.title}`} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black">{c.title}</span>
                  {d === 'like' && (
                    <Chip tone="pink" icon="heart">
                      Preferred
                    </Chip>
                  )}
                </div>
                <div className="text-sm text-ink-soft">
                  {c.family} · {c.time}
                </div>
              </div>
              {report ? <OutcomeBadge outcome={report.outcome} size="sm" /> : <DecisionBadge decision={d} size="sm" />}
              <button onClick={() => dispatch({ type: 'DETAIL', id: c.id })} className="text-ink-faint hover:text-violet" aria-label={`Inspect ${c.title}`}>
                <PixelIcon name="eye" size={16} />
              </button>
            </div>
          )
        })}
      </div>

      <aside className="space-y-4">
        <div className="soft-card rounded-[28px] p-5">
          <h3 className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="flask" size={16} className="text-mint-deep" /> Sprite sandbox
          </h3>
          <ul className="space-y-2 text-sm text-ink-soft">
            {['Run your provided examples', 'Generate edge-case tests from constraints', 'Compare expected vs actual output', 'Capture execution errors & timeouts', 'Light code-quality checks'].map((x) => (
              <li key={x} className="flex gap-2">
                <PixelIcon name="check" size={11} className="mt-1 text-mint" /> {x}
              </li>
            ))}
          </ul>
          <div className="mt-3 rounded-xl bg-lav-100 px-3 py-2 font-mono text-xs text-ink-soft">python 3.12 · 10s timeout · 256 MB · no network</div>
          <div className="mt-3">
            <SimulatedTag label="Execution is simulated in Phase 1" />
          </div>
        </div>
        <div className="soft-card rounded-[28px] p-5">
          <Mascot size={70} message={sel.length ? `${sel.length} ready for testing.` : 'Pick at least one.'} />
          <Button size="lg" icon="play" className="mt-4 w-full" disabled={!sel.length} onClick={start}>
            Start validation
          </Button>
          <p className="mt-2 text-center text-xs text-ink-faint">Saved items stay saved whatever you choose.</p>
        </div>
      </aside>
    </div>
  )
}
