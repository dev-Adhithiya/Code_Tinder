import { useMemo, useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Candidate, Decision, Outcome, Session, ValidationReport } from '../../lib/types'
import { entries, judgementPatterns, pastMistakeFor, preferenceScores, preferenceStatements } from '../../lib/insights'
import Mascot, { type Mood } from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, DECISIONS, OUTCOMES, SimulatedTag, toneSoft } from '../../components/ui'

const revealedStore = new Set<string>()

export function verdict(d: Decision | undefined, o: Outcome): { title: string; mood: Mood } {
  const liked = d === 'like'
  if (o === 'SURVIVED') {
    if (liked) return { title: "It's a match!", mood: 'cheer' }
    if (d === 'reject') return { title: 'You passed on a survivor', mood: 'thinking' }
    return { title: 'It survived', mood: 'happy' }
  }
  if (o === 'BROKE') {
    if (liked) return { title: 'You liked it. It broke.', mood: 'concerned' }
    if (d === 'reject') return { title: 'Good instinct — it broke', mood: 'happy' }
    return { title: 'It broke', mood: 'concerned' }
  }
  return { title: 'No reliable verdict', mood: 'thinking' }
}

export default function Reveal({ session }: { session: Session }) {
  const { state, go } = useStore()
  const round = latestRound(session)
  const ids = round.selectedIds.filter((id) => round.reports[id])
  const key = (id: string) => `${session.id}:${id}`
  const [revealed, setRevealed] = useState<string[]>(() => ids.filter((id) => revealedStore.has(key(id))))
  const reveal = (id: string) => {
    revealedStore.add(key(id))
    setRevealed((xs) => (xs.includes(id) ? xs : [...xs, id]))
  }
  const list = useMemo(() => entries(state.sessions, state.candidates, session.id), [state.sessions, state.candidates, session.id])

  if (round.status !== 'validated')
    return (
      <div className="py-12 text-center">
        <p className="font-bold">Results appear once testing finishes.</p>
        <Button className="mt-4" icon="flask" onClick={() => go({ name: 'session', sessionId: session.id, stage: round.status === 'validating' ? 'validating' : 'review' })}>
          {round.status === 'validating' ? 'Watch tests' : 'Pick what to test'}
        </Button>
      </div>
    )

  const all = ids.map((id) => ({ c: state.candidates[id], d: round.decisions[id], r: round.reports[id] }))
  const allRevealed = ids.every((id) => revealed.includes(id))
  const likedBroke = all.some((e) => e.d === 'like' && e.r.outcome === 'BROKE')
  const match = all.some((e) => e.d === 'like' && e.r.outcome === 'SURVIVED')
  const anySurvivor = list.some((e) => e.outcome === 'SURVIVED')
  const needsWork = all.some((e) => e.r.outcome !== 'SURVIVED')
  const untested = round.candidateIds.filter((id) => !round.reports[id]).length
  const recurring = all.find((e) => e.r.outcome === 'BROKE' && (e.d === 'like' || e.d === 'save') && pastMistakeFor(e.c))
  const mood: Mood = !allRevealed ? 'thinking' : likedBroke && !match ? 'concerned' : match ? 'cheer' : 'happy'
  const msg = !allRevealed ? 'Tap a card to flip it!' : likedBroke && match ? 'One match, one heartbreak!' : likedBroke ? 'Your crush broke. Let us fix it.' : match ? 'Your taste and the tests agree!' : 'Results are in.'

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <Mascot size={110} mood={mood} message={msg} bubble="right" />
        <h2 className="mt-2 text-3xl font-black tracking-tight">Your taste vs. the tests</h2>
        {!allRevealed && (
          <button className="text-sm font-extrabold text-violet" onClick={() => ids.forEach(reveal)}>
            Reveal all
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {all.map(({ c, d, r }) => (
          <RevealCard key={c.id} c={c} d={d} r={r} shown={revealed.includes(c.id)} onReveal={() => reveal(c.id)} />
        ))}
      </div>

      {allRevealed && (
        <div className="animate-rise space-y-4">
          <Lessons session={session} recurring={recurring?.c} />
          <div className="flex flex-wrap items-center justify-center gap-3">
            {untested > 0 && (
              <Button variant="ghost" icon="flask" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'review' })}>
                Test {untested} more
              </Button>
            )}
            <Button variant={anySurvivor && !needsWork ? 'soft' : 'primary'} icon="loop" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'improve' })}>
              Improve & retry
            </Button>
            {anySurvivor && (
              <Button variant={needsWork ? 'mint' : 'primary'} icon={session.challenge.kind === 'pr' ? 'pr' : 'download'} onClick={() => go({ name: 'session', sessionId: session.id, stage: 'ship' })}>
                {session.challenge.kind === 'pr' ? 'Ship a PR' : 'Export project'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function RevealCard({ c, d, r, shown, onReveal }: { c: Candidate; d?: Decision; r: ValidationReport; shown: boolean; onReveal: () => void }) {
  const { dispatch } = useStore()
  const o = OUTCOMES[r.outcome]
  const dm = d ? DECISIONS[d] : null
  const bad = r.tests.find((t) => t.status !== 'pass')
  const passed = r.tests.filter((t) => t.status === 'pass').length
  return (
    <div className="flip-scene">
      <div className={`flip-inner relative min-h-[230px] ${shown ? 'is-flipped' : ''}`}>
        <button
          onClick={onReveal}
          disabled={shown}
          aria-label={`Reveal result for ${c.title}`}
          className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-[28px] bg-gradient-to-br from-[#8f74ff] to-violet-deep p-5 text-white shadow-[0_10px_0_#3b25a8]"
        >
          <span className="pixel-corners flex items-center gap-2 bg-white/15 px-3 py-1.5 text-sm font-extrabold">
            <PixelIcon name={dm?.icon ?? 'question'} size={13} /> You {dm ? dm.label.toLowerCase() : 'skipped'} this
          </span>
          <span className="mt-4 font-pixel text-6xl">?</span>
          <span className="mt-3 text-lg font-black">{c.title}</span>
        </button>
        <div className="flip-face flip-back absolute inset-0 flex flex-col rounded-[28px] bg-white p-5 shadow-[0_24px_40px_-24px_rgba(91,61,216,0.5)]">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: dm?.color }}>
              <PixelIcon name={dm?.icon ?? 'question'} size={12} />
              {dm?.label ?? 'Undecided'}
            </span>
            <span className="text-ink-faint">+</span>
            <span className={`pixel-corners flex items-center gap-1.5 px-2 py-0.5 font-pixel text-xs ${toneSoft[o.tone]}`}>
              <PixelIcon name={o.icon} size={10} /> {o.label}
            </span>
            <span className="ml-auto">
              <SimulatedTag />
            </span>
          </div>
          <h3 className="mt-3 text-xl font-black">{verdict(d, r.outcome).title}</h3>
          <p className="text-sm text-ink-soft">{c.title}</p>
          {bad ? (
            <div className="mt-3 rounded-2xl bg-lav-50 p-3 font-mono text-xs">
              <div className="mb-1 font-sans text-xs font-black text-ink">{bad.name}</div>
              <div className="text-ink-soft">in: {bad.input}</div>
              <div className="text-mint-deep">expected: {bad.expected}</div>
              <div className="text-pink-deep">{bad.status === 'timeout' ? 'timed out' : `got: ${bad.actual ?? bad.error}`}</div>
            </div>
          ) : (
            <p className="mt-3 rounded-2xl bg-mint-soft/60 p-3 text-sm">
              <b className="text-mint-deep">
                {passed}/{r.tests.length} passed.
              </b>{' '}
              <span className="text-ink-soft">Tested cases only — not a guarantee.</span>
            </p>
          )}
          <button onClick={() => dispatch({ type: 'DETAIL', id: c.id })} className="mt-auto pt-3 text-left text-sm font-extrabold text-violet">
            Full report →
          </button>
        </div>
      </div>
    </div>
  )
}

function Lessons({ session, recurring }: { session: Session; recurring?: Candidate }) {
  const { state } = useStore()
  const list = entries(state.sessions, state.candidates, session.id)
  const pref = preferenceStatements(preferenceScores(list))[0]
  const judge = judgementPatterns(list)[0]
  const pm = recurring ? pastMistakeFor(recurring) : undefined
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-[22px] bg-white/75 p-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-pink">
          <PixelIcon name="heart" size={11} /> YOUR TASTE
        </div>
        <p className="mt-1 font-bold">{pref}</p>
      </div>
      <div className="rounded-[22px] bg-white/75 p-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-mint-deep">
          <PixelIcon name="flask" size={11} /> YOUR JUDGEMENT
        </div>
        <p className="mt-1 font-bold">{judge?.title ?? 'Test more to learn here.'}</p>
      </div>
      {pm && (
        <div className="flex items-start gap-3 rounded-[22px] border-2 border-pink/30 bg-pink-soft/50 p-4 sm:col-span-2">
          <PixelIcon name="warn" size={20} className="mt-0.5 text-pink" />
          <div className="text-sm">
            <div className="font-black text-pink-deep">Recurring mistake: {pm.name.toLowerCase()}</div>
            <p className="text-ink-soft">
              Same as <b className="text-ink">{pm.candidateTitle}</b> in "{pm.sessionTitle}". {pm.reviewHint}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
