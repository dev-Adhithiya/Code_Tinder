import { useMemo, useState } from 'react'
import { useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import { entries, rankSurvivors } from '../../lib/insights'
import { unitFor } from '../../lib/providers'
import { service } from '../../services/codeTinderService'
import Mascot from '../../components/Mascot'
import CodeBlock from '../../components/CodeBlock'
import { Button, ProviderBadge } from '../../components/ui'

export default function Ship({ session, initialPick }: { session: Session; initialPick?: string }) {
  const { state, dispatch, go, reload } = useStore()
  const ch = session.challenge
  const isPr = ch.kind === 'pr'
  const survivors = useMemo(() => rankSurvivors(entries(state.sessions, state.candidates, session.id)), [state.sessions, state.candidates, session.id])
  const [pick, setPick] = useState(initialPick ?? session.finalCandidateId ?? survivors[0]?.candidate.id)
  const c = pick ? state.candidates[pick] : null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (session.shipped) return <Shipped session={session} />

  if (!survivors.length || !c)
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <Mascot size={110} mood="thinking" bubble="none" />
        <p className="mt-4 font-bold">Nothing has survived testing yet.</p>
        <Button className="mt-4" icon="loop" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'improve' })}>
          Improve & retry
        </Button>
      </div>
    )

  const ship = async (kind: 'zip' | 'pr' | 'mr' | 'repo') => {
    setBusy(true)
    setError('')
    try {
      const res = await service.ship(session, c, kind)
      dispatch({ type: 'SHIP', sessionId: session.id, candidateId: c.id, shipment: { ...res, at: new Date().toISOString() } })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ship failed')
    } finally {
      setBusy(false)
    }
  }

  const publishKind = ch.repo?.provider === 'gitlab' ? 'mr' : 'pr'

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-4">
        <Mascot size={80} mood="cheer" message={isPr ? 'Publish the surviving fix to the connected repository.' : 'Download the code that survived.'} />
      </div>

      {survivors.length > 1 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Implementation to ship">
          {survivors.map((e) => (
            <button
              key={e.candidate.id}
              role="radio"
              aria-checked={pick === e.candidate.id}
              onClick={() => setPick(e.candidate.id)}
              className={`pixel-corners px-3 py-2 text-sm font-extrabold ${pick === e.candidate.id ? 'bg-ink text-white' : 'bg-white/70 text-ink-soft'}`}
            >
              {e.candidate.title} <span className="opacity-60">R{e.roundIndex + 1}</span>
            </button>
          ))}
        </div>
      )}

      <div className="soft-card rounded-[28px] p-5 sm:p-6">
        {isPr && ch.repo ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-soft">
              <ProviderBadge provider={ch.repo.provider} size={22} />
              {ch.repo.fullName}
              <span className="font-mono text-xs">
                codetinder/fix-{ch.issue?.number} → {ch.repo.defaultBranch}
              </span>
            </div>
            <p className="mt-3 text-sm text-ink-soft">
              Publish <b className="text-ink">{c.title}</b> as a {unitFor(ch.repo.provider)}. A saved provider token is required.
            </p>
            <CodeBlock code={c.code} lang={c.codeLang} filename={c.filename} size="sm" className="mt-4" />
          </>
        ) : (
          <>
            <p className="text-sm font-bold text-ink-soft">Download the surviving implementation.</p>
            <CodeBlock code={c.code} lang={c.codeLang} filename={c.filename} size="sm" className="mt-4" />
          </>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {isPr && ch.repo && (
            <Button size="lg" variant="mint" icon="pr" disabled={busy} onClick={() => ship(publishKind)}>
              {busy ? 'Publishing…' : `Publish ${unitFor(ch.repo.provider)}`}
            </Button>
          )}
          <Button size="lg" variant={isPr ? 'soft' : 'mint'} icon="download" disabled={busy} onClick={() => ship('zip')}>
            {busy ? 'Working…' : 'Download code'}
          </Button>
          {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
        </div>
      </div>
    </div>
  )
}

function Shipped({ session }: { session: Session }) {
  const { state, go } = useStore()
  const s = session.shipped!
  const c = session.finalCandidateId ? state.candidates[session.finalCandidateId] : null
  const list = entries(state.sessions, state.candidates, session.id)
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <Mascot size={150} mood="cheer" bubble="none" />
      <div className="pixel-corners mt-5 bg-mint px-4 py-1.5 font-pixel text-sm text-white">{s.kind === 'pr' || s.kind === 'mr' ? 'SHIPPED' : 'EXPORTED'}</div>
      <h2 className="mt-3 text-4xl font-black tracking-tight">{s.label}</h2>
      {s.branch && <p className="mt-1 font-mono text-sm text-ink-soft">{s.branch}</p>}
      {s.url && (
        <a href={s.url} className="mt-2 text-sm font-extrabold text-violet" target="_blank" rel="noreferrer">
          {s.url}
        </a>
      )}
      <p className="mt-2 text-ink-soft">
        {c?.title} · {session.rounds.length} round{session.rounds.length > 1 ? 's' : ''} · {list.length} candidates explored
      </p>
      <p className="mt-2 text-sm font-bold text-ink-soft">{s.kind === 'zip' ? 'The selected file was downloaded.' : 'The selected file was pushed to the connected repository.'}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button icon="plus" onClick={() => go({ name: 'explore' })}>
          New session
        </Button>
        <Button variant="soft" icon="branch" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'versions' })}>
          All versions
        </Button>
      </div>
    </div>
  )
}
