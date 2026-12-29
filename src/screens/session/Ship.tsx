import { useMemo, useState } from 'react'
import { useStore } from '../../state/store'
import type { Session, Shipment } from '../../lib/types'
import { entries, rankSurvivors } from '../../lib/insights'
import { unitFor } from '../../lib/providers'
import { api } from '../../api/client'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import CodeBlock from '../../components/CodeBlock'
import { Button, ProviderBadge } from '../../components/ui'

export default function Ship({ session, initialPick }: { session: Session; initialPick?: string }) {
  const { state, dispatch, go, reload } = useStore()
  const ch = session.challenge
  const isPr = ch.kind === 'pr'
  const unit = unitFor(ch.repo?.provider)
  const survivors = useMemo(() => rankSurvivors(entries(state.sessions, state.candidates, session.id)), [state.sessions, state.candidates, session.id])
  const [pick, setPick] = useState(initialPick ?? session.finalCandidateId ?? survivors[0]?.candidate.id)
  const [target, setTarget] = useState<Shipment['kind']>(isPr ? (unit === 'MR' ? 'mr' : 'pr') : 'zip')
  const c = pick ? state.candidates[pick] : null
  const [title, setTitle] = useState(isPr ? `Fix: ${ch.title.charAt(0).toLowerCase()}${ch.title.slice(1)} (#${ch.issue?.number})` : '')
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

  const ship = async () => {
    setBusy(true)
    setError('')
    try {
      const next = await api.ship(session.id, c.id, { kind: target, title: title.trim() || undefined })
      if (!next.shipped) throw new Error('The server did not return a shipment record')
      if (target === 'zip') await api.downloadImplementation(c.id, c.filename)
      dispatch({ type: 'REPLACE_SESSION', session: next })
      dispatch({ type: 'SHIP', sessionId: session.id, candidateId: c.id, shipment: next.shipped })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Shipping failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-4">
        <Mascot size={80} mood="cheer" message={isPr ? `Let's open that ${unit}!` : 'Time to take it home!'} />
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
                {ch.repo.defaultBranch}
              </span>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label={`${unit} title`}
              className="mt-3 w-full rounded-2xl bg-white px-4 py-3 text-lg font-black outline-none focus:ring-2 focus:ring-violet"
            />
            <p className="mt-3 text-sm text-ink-soft">
              Uses <b className="text-ink">{c.title}</b>. A saved {ch.repo.provider} token with write access is required.
            </p>
            <CodeBlock code={c.code} lang={c.codeLang} filename={c.filename} size="sm" className="mt-4" />
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['zip', 'download', 'Download file', 'Save the winning source locally'],
                  ['repo', 'repo', 'New GitHub repo', 'Create a private repository with this file'],
                ] as const
              ).map(([k, icon, label, sub]) => (
                <button
                  key={k}
                  onClick={() => setTarget(k)}
                  className={`flex items-center gap-3 rounded-2xl p-4 text-left transition ${target === k ? 'bg-white ring-2 ring-violet' : 'bg-white/60'}`}
                >
                  <span className="pixel-corners grid h-10 w-10 place-items-center bg-lav-100 text-violet">
                    <PixelIcon name={icon} size={17} />
                  </span>
                  <span>
                    <span className="block font-black">{label}</span>
                    <span className="text-xs text-ink-faint">{sub}</span>
                  </span>
                </button>
              ))}
            </div>
            <CodeBlock code={c.code} lang={c.codeLang} filename={c.filename} size="sm" className="mt-4" />
          </>
        )}
        {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button size="lg" variant="mint" icon={isPr ? 'pr' : 'download'} disabled={busy || (isPr && !title.trim())} onClick={ship}>
            {busy ? 'Working…' : isPr ? `Create ${unit === 'MR' ? 'merge request' : 'pull request'}` : target === 'zip' ? 'Download' : 'Create repo'}
          </Button>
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
  const external = s.url.startsWith('http')
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <Mascot size={150} mood="cheer" bubble="none" />
      <div className="pixel-corners mt-5 bg-mint px-4 py-1.5 font-pixel text-sm text-white">{s.kind === 'pr' || s.kind === 'mr' ? 'SHIPPED' : 'EXPORTED'}</div>
      <h2 className="mt-3 text-4xl font-black tracking-tight">{s.label}</h2>
      {s.branch && <p className="mt-1 font-mono text-sm text-ink-soft">{s.branch}</p>}
      <p className="mt-2 text-ink-soft">
        {c?.title} · {session.rounds.length} round{session.rounds.length > 1 ? 's' : ''} · {list.length} candidates explored
      </p>
      {external && (
        <a href={s.url} target="_blank" rel="noreferrer" className="mt-3 text-sm font-extrabold text-violet">
          Open on {session.challenge.repo?.provider ?? 'GitHub'}
        </a>
      )}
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
