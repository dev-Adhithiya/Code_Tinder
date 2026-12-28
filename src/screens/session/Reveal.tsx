import { useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Candidate, Decision, Outcome, Session, ValidationReport } from '../../lib/types'
import { pastMistakeFor } from '../../lib/insights'
import Mascot, { type Mood } from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import TestTable from '../../components/TestTable'
import { Button, Chip, DECISIONS, OUTCOMES, SimulatedTag, toneSoft } from '../../components/ui'

const revealedStore = new Set<string>()

export function verdict(d: Decision | undefined, o: Outcome): { title: string; line: string; mood: Mood } {
  const liked = d === 'like'
  if (o === 'SURVIVED') {
    if (liked) return { title: "It's a match!", line: 'You liked it and it survived every tested case.', mood: 'cheer' }
    if (d === 'reject') return { title: 'You passed on a survivor', line: 'You rejected it, yet it passed every tested case. Preference ≠ correctness.', mood: 'thinking' }
    if (d === 'save') return { title: 'Saved and survived', line: 'A keeper you saved also passed every tested case.', mood: 'happy' }
    return { title: 'Skipped, but it survived', line: 'You had no strong opinion — it passed every tested case.', mood: 'happy' }
  }
  if (o === 'BROKE') {
    if (liked) return { title: 'You liked it. It broke.', line: 'Your preference was real — and so is the failing test.', mood: 'concerned' }
    if (d === 'reject') return { title: 'Good instinct — it broke', line: 'You rejected it, and validation found a real failure.', mood: 'happy' }
    if (d === 'save') return { title: 'Saved, but it broke', line: 'Still in your collection. Saving never meant approved.', mood: 'concerned' }
    return { title: 'Skipped, and it broke', line: 'Validation found a real failure.', mood: 'thinking' }
  }
  return { title: 'No reliable verdict', line: 'Validation could not conclude. This is not counted as a pass.', mood: 'thinking' }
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
  const allRevealed = ids.every((id) => revealed.includes(id))
  const unvalidated = round.candidateIds.filter((id) => !round.reports[id])

  if (round.status !== 'validated')
    return (
      <div className="soft-card rounded-[28px] p-10 text-center">
        <p className="font-bold">Results appear here once validation finishes.</p>
        <Button className="mt-4" icon="flask" onClick={() => go({ name: 'session', sessionId: session.id, stage: round.status === 'validating' ? 'validating' : 'select' })}>
          {round.status === 'validating' ? 'Watch validation' : 'Select for validation'}
        </Button>
      </div>
    )

  const entries = ids.map((id) => ({ c: state.candidates[id], d: round.decisions[id], r: round.reports[id] }))
  const likedBroke = entries.find((e) => e.d === 'like' && e.r.outcome === 'BROKE')
  const match = entries.find((e) => e.d === 'like' && e.r.outcome === 'SURVIVED')
  const recurring = entries.find((e) => e.r.outcome === 'BROKE' && (e.d === 'like' || e.d === 'save') && pastMistakeFor(e.c))
  const final = allRevealed
    ? likedBroke && match
      ? { mood: 'thinking' as Mood, msg: 'One match, one heartbreak. Both teach you something.' }
      : likedBroke
        ? { mood: 'concerned' as Mood, msg: 'Your favourite broke — that is exactly what we are here to learn.' }
        : match
          ? { mood: 'cheer' as Mood, msg: 'Your taste and the tests agree this time!' }
          : { mood: 'happy' as Mood, msg: 'Results are in. Let us learn from them.' }
    : { mood: 'thinking' as Mood, msg: 'Tap each card to reveal what the tests found.' }

  return (
    <div className="space-y-5">
      <div className="soft-card pixel-grid relative flex flex-col items-center gap-4 overflow-hidden rounded-[30px] p-6 text-center md:flex-row md:text-left">
        <Mascot size={110} mood={final.mood} message={final.msg} />
        <div className="flex-1 md:text-right">
          <div className="font-pixel text-sm text-violet">STEP 8 · THE MATCH REVEAL</div>
          <h2 className="text-3xl font-black tracking-tight">Your taste vs. the evidence</h2>
          <p className="text-ink-soft">Neither overwrites the other — both are kept.</p>
          {!allRevealed && (
            <Button variant="soft" size="sm" icon="eye" className="mt-3" onClick={() => ids.forEach(reveal)}>
              Reveal all
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {entries.map(({ c, d, r }, i) => (
          <RevealCard key={c.id} c={c} d={d} r={r} shown={revealed.includes(c.id)} onReveal={() => reveal(c.id)} delay={i * 80} />
        ))}
      </div>

      {allRevealed && recurring && (
        <RecurringCard c={recurring.c} />
      )}

      {allRevealed && (
        <div className="soft-card animate-rise flex flex-wrap items-center gap-3 rounded-[24px] p-4">
          {unvalidated.length > 0 && (
            <Button variant="soft" icon="flask" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'select' })}>
              Validate {unvalidated.length} more
            </Button>
          )}
          <Button variant="soft" icon="compare" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'compare', compare: ids })}>
            Compare with results
          </Button>
          <Button className="ml-auto" icon="star" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'learn' })}>
            See what we learned
          </Button>
        </div>
      )}
    </div>
  )
}

function RevealCard({ c, d, r, shown, onReveal, delay }: { c: Candidate; d?: Decision; r: ValidationReport; shown: boolean; onReveal: () => void; delay: number }) {
  const { dispatch } = useStore()
  const v = verdict(d, r.outcome)
  const o = OUTCOMES[r.outcome]
  const dm = d ? DECISIONS[d] : null
  const passed = r.tests.filter((t) => t.status === 'pass').length
  const [showAll, setShowAll] = useState(false)
  return (
    <div className="soft-card animate-rise rounded-[30px] p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-4 flex items-center gap-2">
        <h3 className="flex-1 truncate text-xl font-black">{c.title}</h3>
        <button onClick={() => dispatch({ type: 'DETAIL', id: c.id })} className="text-sm font-extrabold text-violet">
          Code
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center justify-center rounded-3xl bg-lav-100 px-3 py-6 text-center">
          <div className="text-[11px] font-extrabold tracking-wider text-ink-faint uppercase">Your preference</div>
          <span className="my-3" style={{ color: dm?.color }}>
            <PixelIcon name={dm?.icon ?? 'question'} size={40} />
          </span>
          <div className="font-pixel text-xl">{dm?.label.toUpperCase() ?? 'UNDECIDED'}</div>
        </div>
        <div className="flip-scene">
          <button
            onClick={onReveal}
            disabled={shown}
            aria-label={shown ? `Result: ${r.outcome}` : `Reveal result for ${c.title}`}
            className={`flip-inner relative h-full min-h-[170px] w-full ${shown ? 'is-flipped' : ''}`}
          >
            <span className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-[#8f74ff] to-violet-deep text-white shadow-[0_8px_0_#3b25a8]">
              <span className="font-pixel text-5xl">?</span>
              <span className="mt-2 text-sm font-extrabold">Tap to reveal</span>
            </span>
            <span className={`flip-face flip-back absolute inset-0 flex flex-col items-center justify-center rounded-3xl text-center ${toneSoft[o.tone]}`}>
              <span className="text-[11px] font-extrabold tracking-wider uppercase opacity-70">Validation</span>
              <span className="my-3">
                <PixelIcon name={o.icon} size={40} />
              </span>
              <span className="font-pixel text-xl">{o.label}</span>
            </span>
          </button>
        </div>
      </div>

      {shown && (
        <div className="animate-rise mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-pixel text-sm text-ink-soft">
              {dm?.label ?? 'Undecided'} + {r.outcome}
            </span>
            <SimulatedTag />
          </div>
          <h4 className="mt-1 text-xl font-black">{v.title}</h4>
          <p className="text-sm text-ink-soft">{v.line}</p>
          <p className="mt-2 text-sm">{r.summary}</p>

          {r.outcome !== 'SURVIVED' && (
            <div className="mt-3">
              <div className="mb-2 text-xs font-extrabold tracking-wider text-ink-faint uppercase">{r.outcome === 'BROKE' ? 'Failing evidence' : 'Inconclusive checks'}</div>
              <TestTable tests={r.tests} onlyProblems />
            </div>
          )}
          {r.outcome === 'SURVIVED' && (
            <div className="mt-3 rounded-2xl bg-mint-soft/60 p-3 text-sm">
              <div className="font-black text-mint-deep">
                {passed}/{r.tests.length} tests passed
              </div>
              <p className="text-ink-soft">Passing the tested cases does not guarantee correctness for every possible input.</p>
            </div>
          )}
          {r.outcome === 'UNCLEAR' && <p className="mt-2 text-xs font-bold text-sun-deep">Treated as inconclusive — never as a pass.</p>}
          <button onClick={() => setShowAll((x) => !x)} className="mt-3 text-sm font-extrabold text-violet">
            {showAll ? 'Hide' : 'Show'} all {r.tests.length} tests
          </button>
          {showAll && (
            <div className="mt-2">
              <TestTable tests={r.tests} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function RecurringCard({ c }: { c: Candidate }) {
  const pm = pastMistakeFor(c)!
  return (
    <div className="animate-rise overflow-hidden rounded-[30px] border-2 border-pink/30 bg-gradient-to-br from-white to-pink-soft/60 p-5 shadow-[0_20px_40px_-24px_rgba(212,42,90,0.5)]">
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <Mascot size={80} mood="concerned" />
        <div className="flex-1">
          <Chip tone="pink" icon="warn">
            Potential recurring mistake
          </Chip>
          <h3 className="mt-2 text-xl font-black">{pm.name}</h3>
          <p className="mt-1 text-sm text-ink-soft">
            <span className="font-bold text-ink">{c.title}</span> broke the same way <span className="font-bold text-ink">{pm.candidateTitle}</span> did in{' '}
            {pm.sessionTitle}. You approved both.
          </p>
          <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
            <div className="rounded-2xl bg-white/80 p-3">
              <div className="text-xs font-extrabold text-ink-faint uppercase">Then · {pm.sessionTitle}</div>
              <div className="font-mono text-xs text-pink-deep">{pm.failingInput}</div>
            </div>
            <div className="rounded-2xl bg-white/80 p-3">
              <div className="text-xs font-extrabold text-ink-faint uppercase">Next time, check</div>
              <div>{pm.reviewHint}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

