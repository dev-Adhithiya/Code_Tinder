import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Candidate, Decision, PastMistake, Session } from '../../lib/types'
import { pastMistakeFor } from '../../lib/insights'
import CodeBlock from '../../components/CodeBlock'
import Mascot, { type Mood } from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, Chip, DECISIONS, PixelHill, PixelPlus, Readability } from '../../components/ui'

const REACTIONS: Record<Decision, { msg: string; mood: Mood }> = {
  like: { msg: 'Liked! No spoilers — tests come later.', mood: 'cheer' },
  reject: { msg: "Rejected. That's taste, not a verdict.", mood: 'happy' },
  save: { msg: 'Saved to your collection.', mood: 'happy' },
  skip: { msg: 'Skipped. You can revisit it in review.', mood: 'thinking' },
}

const EXIT: Record<Decision, string> = {
  like: 'translate(140%, 40px) rotate(22deg)',
  reject: 'translate(-140%, 40px) rotate(-22deg)',
  save: 'translate(0, -130%) scale(.9)',
  skip: 'translate(0, 120%) scale(.9)',
}

export default function Swipe({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const round = latestRound(session)
  const cands = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean)
  const idx = cands.findIndex((c) => !round.decisions[c.id])
  const current = idx >= 0 ? cands[idx] : null

  const [drag, setDrag] = useState({ x: 0, y: 0, active: false })
  const start = useRef<{ x: number; y: number } | null>(null)
  const [exit, setExit] = useState<Decision | null>(null)
  const [reaction, setReaction] = useState<Decision | null>(null)
  const [notice, setNotice] = useState<{ c: Candidate; pm: PastMistake; d: Decision } | null>(null)

  const decide = useCallback(
    (d: Decision) => {
      if (!current || exit) return
      setExit(d)
      setTimeout(() => {
        dispatch({ type: 'DECIDE', sessionId: session.id, roundIndex: round.index, candidateId: current.id, decision: d })
        // Similar-past-mistake warnings appear only AFTER the decision is recorded.
        const pm = pastMistakeFor(current)
        if (pm && (d === 'like' || d === 'save')) setNotice({ c: current, pm, d })
        setReaction(d)
        setExit(null)
        setDrag({ x: 0, y: 0, active: false })
      }, 320)
    },
    [current, exit, dispatch, session.id, round.index],
  )

  useEffect(() => {
    if (!current || notice || state.detailId) return
    const map: Record<string, Decision> = { ArrowRight: 'like', ArrowLeft: 'reject', ArrowUp: 'save', ArrowDown: 'skip' }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea')) return
      if (map[e.key]) {
        e.preventDefault()
        decide(map[e.key])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, notice, state.detailId, decide])

  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    start.current = { x: e.clientX, y: e.clientY }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ x: 0, y: 0, active: true })
  }
  const onMove = (e: PointerEvent) => {
    if (!start.current) return
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true })
  }
  const onUp = () => {
    if (!start.current) return
    start.current = null
    const d = dragDir(drag.x, drag.y, 110)
    if (d) decide(d)
    else setDrag({ x: 0, y: 0, active: false })
  }

  const counts = (Object.keys(DECISIONS) as Decision[]).map((d) => ({ d, n: Object.values(round.decisions).filter((x) => x === d).length }))

  if (round.status === 'generating')
    return (
      <div className="soft-card rounded-[28px] p-10 text-center">
        <p className="font-bold">Alternatives are still being generated.</p>
        <Button className="mt-4" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'generating' })}>
          Watch generation
        </Button>
      </div>
    )

  const hint = dragDir(drag.x, drag.y, 30)
  const strength = Math.min(1, Math.hypot(drag.x, drag.y) / 110)

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        {current ? (
          <div className="relative mx-auto max-w-[680px]">
            <PixelPlus className="top-24 -left-10 hidden h-7 w-7 md:block" />
            <PixelPlus className="top-6 -right-8 hidden h-5 w-5 md:block" color="#b9a6ff" />
            <PixelHill className="-top-3 right-6 hidden h-10 w-28 md:block" />
            {/* Stack */}
            <div className="relative">
              {cands.slice(idx + 1, idx + 3).map((c, i) => (
                <div
                  key={c.id}
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-full rounded-[30px] border border-white bg-white/70 shadow-lg"
                  style={{ transform: `translateY(${(i + 1) * 12}px) scale(${1 - (i + 1) * 0.04}) rotate(${i % 2 ? -2.5 : 2.5}deg)`, zIndex: 1 - i }}
                />
              ))}
              <article
                key={current.id}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                aria-label={`Candidate ${idx + 1} of ${cands.length}: ${current.title}`}
                className={`relative z-10 cursor-grab touch-none select-none rounded-[30px] border-[1.5px] border-white bg-gradient-to-b from-white to-[#fbfaff] p-5 shadow-[0_30px_60px_-24px_rgba(91,61,216,0.5)] active:cursor-grabbing sm:p-6 ${
                  !drag.active && !exit ? 'animate-pop' : ''
                }`}
                style={{
                  transform: exit ? EXIT[exit] : `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`,
                  opacity: exit ? 0 : 1,
                  transition: drag.active ? 'none' : 'transform .32s cubic-bezier(.3,.8,.4,1), opacity .32s',
                }}
              >
                {hint && <Stamp d={hint} strength={strength} />}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sun-soft px-3 py-1 font-pixel text-sm text-sun-deep">
                    Candidate {idx + 1} / {cands.length}
                  </span>
                  <Chip tone="violet">{current.family}</Chip>
                  {current.parentId && (
                    <Chip tone="mint" icon="branch">
                      Improved version
                    </Chip>
                  )}
                </div>
                <div className="flex items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-2xl font-black tracking-tight sm:text-[30px] sm:leading-tight">{current.title}</h2>
                    <p className="mt-1 text-[15px] text-ink-soft">{current.summary}</p>
                  </div>
                  <span className="hidden h-16 w-16 shrink-0 rotate-6 place-items-center rounded-2xl bg-gradient-to-br from-[#6d5ae6] to-[#3f2fb0] text-white shadow-[0_8px_0_#2c2080] sm:grid">
                    <PixelIcon name="code" size={30} />
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Chip tone="sun" icon="bolt">
                    {current.time}
                  </Chip>
                  <Chip tone="sky">Space {current.space}</Chip>
                  {current.tags.slice(0, 3).map((t) => (
                    <Chip key={t} tone="mint">
                      {t}
                    </Chip>
                  ))}
                </div>
                <CodeBlock code={current.code} maxLines={13} className="mt-4" />
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 text-sm text-ink-soft">
                    <span className="font-black text-ink">Different because </span>
                    {current.difference.charAt(0).toLowerCase() + current.difference.slice(1)}
                  </p>
                  <Button variant="soft" size="sm" icon="eye" onClick={() => dispatch({ type: 'DETAIL', id: current.id })}>
                    Inspect
                  </Button>
                </div>
              </article>
            </div>

            {/* Actions */}
            <div className="relative z-20 mt-6 flex items-end justify-center gap-3 sm:gap-5">
              <ActionBtn d="skip" onClick={() => decide('skip')} />
              <ActionBtn d="reject" onClick={() => decide('reject')} />
              <ActionBtn d="save" onClick={() => decide('save')} />
              <ActionBtn d="like" big onClick={() => decide('like')} />
            </div>
            <div className="mt-5 flex justify-center">
              <div className="flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 shadow-sm" aria-label={`${idx} of ${cands.length} decided`}>
                {cands.map((c, i) => {
                  const d = round.decisions[c.id]
                  return (
                    <span key={c.id} style={d ? { color: DECISIONS[d].color } : undefined}>
                      <PixelIcon
                        name={d ? DECISIONS[d].icon : 'heart'}
                        size={20}
                        className={i === idx ? 'animate-bob text-pink/50' : d ? '' : 'text-lav-300'}
                        title={d ? DECISIONS[d].label : i === idx ? 'Current' : 'Upcoming'}
                      />
                    </span>
                  )
                })}
              </div>
            </div>
            <p className="mt-3 text-center text-xs font-bold text-ink-faint">Drag the card or use arrow keys · ← reject · → like · ↑ save · ↓ skip</p>
          </div>
        ) : (
          <AllExplored session={session} />
        )}
      </div>

      <aside className="space-y-4">
        <div className="soft-card rounded-[28px] p-5">
          <Mascot
            size={86}
            bubble="top"
            mood={reaction ? REACTIONS[reaction].mood : 'happy'}
            message={reaction ? REACTIONS[reaction].msg : round.kind === 'improvement' ? 'Fresh candidates, built from what broke.' : 'Trust your gut. Tests come later.'}
          />
        </div>
        <div className="soft-card rounded-[28px] p-5">
          <h3 className="mb-3 font-black">Your decisions</h3>
          <div className="grid grid-cols-2 gap-2">
            {counts.map(({ d, n }) => (
              <div key={d} className="flex items-center gap-2 rounded-2xl bg-white/80 px-3 py-2.5">
                <span style={{ color: DECISIONS[d].color }}>
                  <PixelIcon name={DECISIONS[d].icon} size={15} />
                </span>
                <span className="text-lg font-black">{n}</span>
                <span className="text-xs font-bold text-ink-soft">{DECISIONS[d].label}</span>
              </div>
            ))}
          </div>
          {Object.keys(round.decisions).length >= 2 && (
            <Button
              variant="soft"
              size="sm"
              icon="compare"
              className="mt-3 w-full"
              onClick={() => go({ name: 'session', sessionId: session.id, stage: 'compare', compare: Object.keys(round.decisions).slice(0, 3) })}
            >
              Compare decided so far
            </Button>
          )}
        </div>
        <div className="flex gap-3 rounded-[24px] border-2 border-dashed border-lav-300 p-4 text-sm text-ink-soft">
          <PixelIcon name="lock" size={16} className="mt-0.5 text-violet" />
          <p>
            <span className="font-black text-ink">No test results yet.</span> Your first judgement stays independent — validation happens after you decide.
          </p>
        </div>
      </aside>

      {notice && <PastMistakeNotice {...notice} onClose={() => setNotice(null)} />}
    </div>
  )
}

function dragDir(x: number, y: number, t: number): Decision | null {
  if (Math.abs(x) > Math.abs(y)) return x > t ? 'like' : x < -t ? 'reject' : null
  return y < -t ? 'save' : y > t ? 'skip' : null
}

function Stamp({ d, strength }: { d: Decision; strength: number }) {
  const label = { like: 'LIKE', reject: 'NOPE', save: 'SAVE', skip: 'SKIP' }[d]
  const pos = { like: 'left-6 top-6 -rotate-12', reject: 'right-6 top-6 rotate-12', save: 'left-1/2 -translate-x-1/2 bottom-8', skip: 'left-1/2 -translate-x-1/2 top-8' }[d]
  return (
    <div
      className={`pointer-events-none absolute z-20 rounded-2xl border-4 bg-white/90 px-4 py-1 font-pixel text-4xl tracking-wider ${pos}`}
      style={{ color: DECISIONS[d].color, borderColor: DECISIONS[d].color, opacity: strength }}
    >
      {label}
    </div>
  )
}

function ActionBtn({ d, onClick, big }: { d: Decision; onClick: () => void; big?: boolean }) {
  const meta = DECISIONS[d]
  const style = {
    like: 'from-[#7ff0c3] to-mint [--btn-edge:#18a06f] text-pink',
    reject: 'from-[#ffd3df] to-[#ffb3c7] [--btn-edge:#ef7ea0] text-pink-deep',
    save: 'from-[#efe9ff] to-[#d9ceff] [--btn-edge:#a995f2] text-violet',
    skip: 'from-[#eef7ff] to-[#d4ebfd] [--btn-edge:#98c8ee] text-sky-deep',
  }[d]
  return (
    <button
      onClick={onClick}
      aria-label={`${meta.verb} (${meta.dir}, ${meta.key} key)`}
      className={`btn-3d flex flex-col items-center justify-center rounded-full bg-gradient-to-b ${style} ${big ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-[72px] w-[72px] sm:h-20 sm:w-20'}`}
    >
      <PixelIcon name={meta.icon} size={big ? 34 : 24} />
      <span className={`mt-1 font-extrabold text-ink ${big ? 'text-sm' : 'text-xs'}`}>{meta.verb}</span>
    </button>
  )
}

function AllExplored({ session }: { session: Session }) {
  const { go } = useStore()
  const round = latestRound(session)
  const locked = round.status === 'validating' || round.status === 'validated'
  return (
    <div className="soft-card pixel-grid flex flex-col items-center rounded-[32px] px-6 py-14 text-center">
      <Mascot size={130} mood="cheer" bubble="top" message={`All ${round.candidateIds.length} candidates explored!`} />
      <h2 className="mt-5 text-3xl font-black">Nice exploring.</h2>
      <p className="mt-2 max-w-md text-ink-soft">
        {locked ? 'Decisions for this round are locked because validation has started.' : 'Review your choices, compare favourites, and change your mind if you want before validating.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button size="lg" icon="list" onClick={() => go({ name: 'session', sessionId: session.id, stage: locked ? 'reveal' : 'review' })}>
          {locked ? 'See results' : 'Review decisions'}
        </Button>
      </div>
    </div>
  )
}

function PastMistakeNotice({ c, pm, d, onClose }: { c: Candidate; pm: PastMistake; d: Decision; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Similar past mistake" onClick={(e) => e.stopPropagation()} className="animate-pop w-full max-w-lg rounded-[30px] bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <Mascot size={74} mood="concerned" />
          <div>
            <span className="font-pixel text-sm text-pink">SIMILAR PAST MISTAKE</span>
            <h3 className="text-xl leading-tight font-black">This one reminds me of {pm.candidateTitle}</h3>
            <p className="mt-1 text-sm text-ink-soft">
              Your decision ({DECISIONS[d].label.toLowerCase()}) is already recorded and won't change. This is just something to keep in mind.
            </p>
          </div>
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="rounded-2xl bg-lav-50 p-3">
            <dt className="font-black">The earlier mistake · {pm.sessionTitle}</dt>
            <dd className="text-ink-soft">{pm.whyItBroke}</dd>
          </div>
          <div className="rounded-2xl bg-lav-50 p-3">
            <dt className="font-black">Why {c.title} looks similar</dt>
            <dd className="text-ink-soft">It also uses a stored index from a hash map without checking whether that index is still valid.</dd>
          </div>
          <div className="rounded-2xl bg-lav-50 p-3">
            <dt className="font-black">What happened in that validation</dt>
            <dd className="font-mono text-xs text-pink-deep">{pm.failingInput}</dd>
          </div>
          <div className="rounded-2xl bg-sun-soft p-3">
            <dt className="font-black text-sun-deep">Worth reviewing</dt>
            <dd className="text-ink">{pm.reviewHint}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-ink-faint">Similarity is a hint, not a test result. Validation will decide.</p>
        <Button className="mt-4 w-full" onClick={onClose}>
          Got it — next candidate
        </Button>
      </div>
    </div>
  )
}
