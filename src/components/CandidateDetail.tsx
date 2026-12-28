import { useEffect, useState } from 'react'
import { useStore } from '../state/store'
import { api, type ImplementationVersion } from '../api/client'
import CodeBlock from './CodeBlock'
import PixelIcon from './PixelIcon'
import { Button, Chip, DecisionBadge, OutcomeBadge, SimulatedTag } from './ui'
import TestTable from './TestTable'
import PreviewFrame from './Preview'

/** Full implementation view. Validation evidence appears only once a report exists. */
export default function CandidateDetail() {
  const { state, dispatch, go } = useStore()
  const c = state.detailId ? state.candidates[state.detailId] : null
  const [versions, setVersions] = useState<ImplementationVersion[]>([])
  useEffect(() => {
    if (!c) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dispatch({ type: 'DETAIL', id: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [c, dispatch])
  useEffect(() => {
    if (!c) {
      setVersions([])
      return
    }
    void api.versions(c.id).then((res) => setVersions(res.versions)).catch(() => setVersions([]))
  }, [c?.id, c?.code])
  if (!c) return null
  const session = state.sessions[c.sessionId]
  const round = session?.rounds[c.roundIndex]
  const decision = round?.decisions[c.id]
  const report = round?.reports[c.id]
  const saved = state.saved.some((s) => s.candidateId === c.id)
  const parent = c.parentId ? state.candidates[c.parentId] : null
  const close = () => dispatch({ type: 'DETAIL', id: null })

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 backdrop-blur-sm sm:items-center sm:p-6" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        onClick={(e) => e.stopPropagation()}
        className="animate-rise scrollbar-soft max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-[32px] bg-lav-50 p-5 shadow-2xl sm:rounded-[32px] sm:p-7"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Chip tone="violet">{c.family}</Chip>
              {decision && <DecisionBadge decision={decision} size="sm" />}
              {report && <OutcomeBadge outcome={report.outcome} size="sm" />}
            </div>
            <h2 className="text-2xl font-black tracking-tight">{c.title}</h2>
            <p className="mt-1 text-ink-soft">{c.summary}</p>
          </div>
          <button onClick={close} className="pixel-corners grid h-10 w-10 place-items-center bg-white" aria-label="Close details">
            <PixelIcon name="x" size={11} />
          </button>
        </div>

        <PreviewFrame candidate={c} height={280} devices className="mt-5" />
        <CodeBlock code={c.code} lang={c.codeLang} filename={c.filename} className="mt-4" />
        <details className="mt-3 rounded-[22px] bg-white/70 p-4">
          <summary className="cursor-pointer font-black">Edit and snapshot</summary>
          <textarea
            key={`${c.id}-${c.currentVersion ?? 1}-${c.code.length}`}
            defaultValue={c.code}
            rows={8}
            aria-label="Edit implementation source"
            className="mt-3 w-full rounded-2xl bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-2 focus:ring-violet"
            onBlur={async (e) => {
              if (e.target.value === c.code) return
              const res = await api.updateImplementation(c.id, e.target.value)
              dispatch({ type: 'UPSERT_CANDIDATE', candidate: res.implementation })
              setVersions(res.versions)
            }}
          />
        </details>
        {c.origin === 'fixture' && (
          <p className="mt-2 text-xs font-bold text-sun-deep">Development fixture — not model-generated code.</p>
        )}
        {c.origin === 'user' && <p className="mt-2 text-xs font-bold text-mint-deep">Submitted source, stored as you provided it.</p>}
        {versions.length > 0 && (
          <div className="mt-4 rounded-[22px] bg-white/80 p-4">
            <div className="mb-2 font-black">Version history</div>
            <div className="space-y-2">
              {versions.map((v) => (
                <div key={v.id} className="flex items-center gap-3 text-sm">
                  <span className="font-black">v{v.version}</span>
                  <span className="flex-1 text-ink-soft">{v.note || 'Snapshot'}{v.restoredFrom ? ` · from v${v.restoredFrom}` : ''}</span>
                  {v.version !== (c.currentVersion ?? versions.at(-1)?.version) && (
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={async () => {
                        const res = await api.restore(c.id, v.version)
                        dispatch({ type: 'UPSERT_CANDIDATE', candidate: res.implementation })
                        setVersions(res.versions)
                      }}
                    >
                      Restore
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[22px] bg-white/80 p-4 text-sm">
            <div className="mb-2 font-black text-mint-deep">Good at</div>
            {c.strengths.map((s) => (
              <div key={s} className="flex gap-2 py-0.5">
                <PixelIcon name="plus" size={8} className="mt-1.5 text-mint" /> {s}
              </div>
            ))}
          </div>
          <div className="rounded-[22px] bg-white/80 p-4 text-sm">
            <div className="mb-2 font-black text-[#b4532a]">Watch out</div>
            {c.tradeoffs.map((s) => (
              <div key={s} className="flex gap-2 py-0.5">
                <span className="mt-2 h-1 w-2 shrink-0 bg-peach" /> {s}
              </div>
            ))}
          </div>
        </div>

        {report ? (
          <div className="mt-4 rounded-[22px] bg-white/80 p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="font-black">Test report</span>
              <SimulatedTag />
            </div>
            <p className="mb-3 text-sm text-ink-soft">{report.summary}</p>
            <TestTable tests={report.tests} />
          </div>
        ) : (
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-faint">
            <PixelIcon name="lock" size={12} /> Test results stay hidden until you test it.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button
            variant={saved ? 'soft' : 'primary'}
            size="sm"
            icon="bookmark"
            onClick={() => dispatch(saved ? { type: 'UNSAVE', candidateId: c.id } : { type: 'SAVE', candidateId: c.id, via: 'details' })}
          >
            {saved ? 'Saved' : 'Save'}
          </Button>
          {session && (
            <Button variant="soft" size="sm" icon="compare" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'compare', compare: [c.id] })}>
              Compare
            </Button>
          )}
          {parent && (
            <button onClick={() => dispatch({ type: 'DETAIL', id: parent.id })} className="flex items-center gap-1.5 text-sm font-bold text-violet">
              <PixelIcon name="branch" size={12} /> from {parent.title}
            </button>
          )}
          {session && state.route.name !== 'session' && (
            <Button variant="ghost" size="sm" iconRight="chevron" className="ml-auto" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'versions' })}>
              Open session
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
