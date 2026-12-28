import { useEffect } from 'react'
import { latestRound, useStore } from '../../state/store'
import { service, VALIDATION_STAGES } from '../../services/codeTinderService'
import type { Session } from '../../lib/types'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, DecisionBadge, SimulatedTag } from '../../components/ui'

const running = new Set<string>()

export default function Validating({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const round = latestRound(session)
  const ids = round.selectedIds
  const pending = ids.filter((id) => !round.reports[id])
  const done = round.status === 'validated'
  const currentId = pending[0]

  useEffect(() => {
    if (round.status !== 'validating') return
    const key = `${session.id}:${round.index}`
    if (running.has(key)) return
    running.add(key)
    ;(async () => {
      for (const id of pending) {
        const c = state.candidates[id]
        const report = await service.validate(c, session.challenge, (p) => dispatch({ type: 'PROGRESS', candidateId: id, stage: p.stage, log: p.log }))
        dispatch({ type: 'REPORT', sessionId: session.id, roundIndex: round.index, report })
      }
      running.delete(key)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.status, session.id, round.index])

  const logs = ids.flatMap((id) => (state.progress[id]?.logs ?? []).map((l) => ({ id, l })))

  if (!ids.length)
    return (
      <div className="soft-card rounded-[28px] p-10 text-center">
        <p className="font-bold">Nothing selected for validation yet.</p>
        <Button className="mt-4" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'select' })}>
          Select implementations
        </Button>
      </div>
    )

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-3">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-pixel text-sm text-violet">STEP 7 · VALIDATE</div>
            <h2 className="text-2xl font-black">{done ? 'Validation complete' : 'Running in the Sprite sandbox'}</h2>
            <p className="text-ink-soft">Results are sealed until the reveal so you see them next to your original choices.</p>
          </div>
          <SimulatedTag label="Simulated execution" />
        </div>
        {ids.map((id) => {
          const c = state.candidates[id]
          const finished = !!round.reports[id]
          const isCurrent = id === currentId && !done
          const stage = finished ? VALIDATION_STAGES.length : (state.progress[id]?.stage ?? 0)
          return (
            <div key={id} className={`soft-card rounded-[24px] p-4 transition ${isCurrent ? 'ring-2 ring-violet' : ''}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${finished ? 'bg-ink text-white' : isCurrent ? 'bg-violet text-white' : 'bg-lav-100 text-ink-faint'}`}>
                  <PixelIcon name={finished ? 'lock' : isCurrent ? 'flask' : 'clock'} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-black">{c?.title}</div>
                  <div className="text-xs font-bold text-ink-soft">
                    {finished ? 'Result sealed — reveal to see it' : isCurrent ? `Now: ${VALIDATION_STAGES[Math.min(stage, VALIDATION_STAGES.length - 1)]}` : 'Queued'}
                  </div>
                </div>
                <DecisionBadge decision={round.decisions[id]} size="sm" />
              </div>
              <div className="mt-3 grid grid-cols-6 gap-1.5">
                {VALIDATION_STAGES.map((s, i) => (
                  <div key={s} className="min-w-0">
                    <div
                      className={`h-2.5 rounded-sm transition-colors ${
                        i < stage ? 'bg-violet' : i === stage && isCurrent ? 'animate-blink bg-violet/60' : 'bg-lav-200'
                      }`}
                    />
                    <div className="mt-1 hidden truncate text-[10px] font-bold text-ink-faint md:block">{s}</div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
        {done && (
          <div className="soft-card animate-pop flex flex-col items-center gap-4 rounded-[28px] p-6 text-center sm:flex-row sm:text-left">
            <Mascot size={86} mood="cheer" />
            <div className="flex-1">
              <h3 className="text-xl font-black">All results are in.</h3>
              <p className="text-ink-soft">Ready to see how your taste held up?</p>
            </div>
            <Button size="lg" icon="eye" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'reveal' })}>
              Reveal the match
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-col overflow-hidden rounded-[26px] bg-code shadow-xl lg:sticky lg:top-24 lg:max-h-[560px]">
        <div className="flex items-center gap-2 border-b border-white/5 bg-code-2 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b81]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffc94d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#4fd69c]" />
          <span className="ml-2 font-mono text-xs text-white/50">sprite — validation log (simulated)</span>
        </div>
        <div className="scrollbar-soft min-h-[260px] flex-1 overflow-y-auto p-4 font-mono text-[12px] leading-relaxed">
          {logs.map(({ id, l }, i) => (
            <div key={i} className="text-[#cfc9f5]">
              <span className="text-[#8fd0ff]">[{state.candidates[id]?.title.split(' ')[0].toLowerCase()}]</span> {l}
            </div>
          ))}
          {!done && <span className="inline-block h-4 w-2 animate-blink bg-mint align-middle" />}
          {done && logs.length === 0 && <div className="text-white/40">Validation finished in an earlier visit.</div>}
        </div>
      </div>
    </div>
  )
}
