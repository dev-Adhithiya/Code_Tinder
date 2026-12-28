import { useEffect } from 'react'
import { useStore } from '../state/store'
import CodeBlock from './CodeBlock'
import PixelIcon from './PixelIcon'
import { Button, Chip, DecisionBadge, DECISIONS, OutcomeBadge, Readability, SimulatedTag } from './ui'
import TestTable from './TestTable'
import type { Decision } from '../lib/types'

/** Full implementation view. Validation evidence appears only once a report exists. */
export default function CandidateDetail() {
  const { state, dispatch, go } = useStore()
  const c = state.detailId ? state.candidates[state.detailId] : null
  useEffect(() => {
    if (!c) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dispatch({ type: 'DETAIL', id: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [c, dispatch])
  if (!c) return null
  const session = state.sessions[c.sessionId]
  const round = session?.rounds[c.roundIndex]
  const decision = round?.decisions[c.id]
  const report = round?.reports[c.id]
  const saved = state.saved.some((s) => s.candidateId === c.id)
  const parent = c.parentId ? state.candidates[c.parentId] : null
  const canChange = round && (round.status === 'reviewing') && decision
  const close = () => dispatch({ type: 'DETAIL', id: null })

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        onClick={(e) => e.stopPropagation()}
        className="animate-rise scrollbar-soft max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-t-[32px] bg-lav-50 p-5 shadow-2xl sm:rounded-[32px] sm:p-7"
      >
        <div className="mb-5 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Chip tone="violet">{c.family}</Chip>
              <Chip>
                {session?.challenge.title.length > 40 ? `Session #${session.number}` : session?.challenge.title} · Round {c.roundIndex + 1}
              </Chip>
              {decision && <DecisionBadge decision={decision} />}
              {report && <OutcomeBadge outcome={report.outcome} />}
            </div>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">{c.title}</h2>
            <p className="mt-1 text-ink-soft">{c.summary}</p>
          </div>
          <button onClick={close} className="soft-card grid h-11 w-11 place-items-center rounded-full" aria-label="Close details">
            <PixelIcon name="x" size={12} />
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="min-w-0 space-y-4">
            <CodeBlock code={c.code} />
            {report && (
              <div className="soft-card rounded-3xl p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h3 className="font-black">Validation report</h3>
                  <OutcomeBadge outcome={report.outcome} />
                  <SimulatedTag />
                </div>
                <p className="mb-3 text-sm text-ink-soft">{report.summary}</p>
                <TestTable tests={report.tests} />
              </div>
            )}
          </div>
          <div className="space-y-4">
            <div className="soft-card rounded-3xl p-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <Metric label="Time" value={c.time} />
                <Metric label="Space" value={c.space} />
                <Metric label="Lines" value={String(c.code.split('\n').length)} />
              </div>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="font-bold text-ink-soft">Structure</span>
                <span className="font-mono text-xs font-semibold">{c.structure}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="font-bold text-ink-soft">Readability (est.)</span>
                <Readability value={c.readability} />
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {c.tags.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            </div>
            <div className="soft-card rounded-3xl p-5">
              <h3 className="mb-1 font-black">What makes it different</h3>
              <p className="text-sm text-ink-soft">{c.difference}</p>
              <h4 className="mt-4 mb-2 text-sm font-black text-mint-deep">Strengths</h4>
              <ul className="space-y-1.5 text-sm">
                {c.strengths.map((s) => (
                  <li key={s} className="flex gap-2">
                    <PixelIcon name="plus" size={9} className="mt-1.5 text-mint" />
                    {s}
                  </li>
                ))}
              </ul>
              <h4 className="mt-4 mb-2 text-sm font-black text-[#b4532a]">Trade-offs</h4>
              <ul className="space-y-1.5 text-sm">
                {c.tradeoffs.map((s) => (
                  <li key={s} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-2 shrink-0 bg-peach" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            {parent && (
              <button onClick={() => dispatch({ type: 'DETAIL', id: parent.id })} className="soft-card flex w-full items-center gap-3 rounded-3xl p-4 text-left">
                <PixelIcon name="branch" size={18} className="text-violet" />
                <span className="flex-1 text-sm">
                  <span className="block font-black">Improved from {parent.title}</span>
                  <span className="text-ink-soft">Round {parent.roundIndex + 1} · previous version preserved</span>
                </span>
                <PixelIcon name="chevron" size={11} className="text-ink-faint" />
              </button>
            )}
            {!report && round && round.status !== 'validated' && (
              <div className="flex gap-3 rounded-3xl border-2 border-dashed border-lav-300 p-4 text-sm text-ink-soft">
                <PixelIcon name="lock" size={16} className="mt-0.5 text-violet" />
                Test results stay hidden until you validate, so your judgement stays independent.
              </div>
            )}
            {canChange && (
              <div className="soft-card rounded-3xl p-4">
                <div className="mb-2 text-sm font-black">Change your decision</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(DECISIONS) as Decision[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => dispatch({ type: 'DECIDE', sessionId: session.id, roundIndex: round.index, candidateId: c.id, decision: d })}
                      className={`flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-extrabold ${decision === d ? 'bg-ink text-white' : 'bg-white text-ink-soft hover:text-ink'}`}
                    >
                      <PixelIcon name={DECISIONS[d].icon} size={13} />
                      {DECISIONS[d].verb}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant={saved ? 'soft' : 'primary'}
                icon="bookmark"
                onClick={() => dispatch(saved ? { type: 'UNSAVE', candidateId: c.id } : { type: 'SAVE', candidateId: c.id, via: 'details' })}
              >
                {saved ? 'Saved' : 'Save'}
              </Button>
              {session && (
                <Button variant="soft" icon="compare" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'compare', compare: [c.id] })}>
                  Compare
                </Button>
              )}
              {session && state.route.name !== 'session' && (
                <Button variant="ghost" iconRight="chevron" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'versions' })}>
                  Open session
                </Button>
              )}
            </div>
            {saved && <p className="text-xs text-ink-faint">Saving keeps it handy. It does not mean it is approved or correct.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-lav-100 py-2.5">
      <div className="font-mono text-base font-semibold text-violet-deep">{value}</div>
      <div className="text-[11px] font-bold text-ink-soft">{label}</div>
    </div>
  )
}
