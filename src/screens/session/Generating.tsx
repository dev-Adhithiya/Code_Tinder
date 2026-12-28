import { useEffect, useRef, useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import { service } from '../../services/codeTinderService'
import type { Session } from '../../lib/types'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, Chip, SimulatedTag } from '../../components/ui'

const IDEAS = ['Sliding window', 'Hash map', 'Brute force', 'Two pointers', 'Recursion', 'Queue', 'Functional', 'Lookup table', 'Dynamic programming', 'Bitmask', 'Sort & sweep', 'Stack']
// Survives StrictMode double effects and remounts while a request is in flight.
const inflight = new Set<string>()

export default function Generating({ session }: { session: Session }) {
  const { state, dispatch, go } = useStore()
  const round = latestRound(session)
  const isGenerating = round.status === 'generating'
  const wasGenerating = useRef(isGenerating)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!isGenerating) return
    const key = `${session.id}:${round.index}`
    if (inflight.has(key)) return
    inflight.add(key)
    const previous = session.rounds.flatMap((r) => r.candidateIds.map((id) => state.candidates[id])).filter(Boolean)
    service.generate({ session, roundIndex: round.index, prompt: round.prompt, previous }).then((candidates) => {
      inflight.delete(key)
      dispatch({ type: 'CANDIDATES_READY', sessionId: session.id, roundIndex: round.index, candidates })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGenerating, session.id, round.index])

  useEffect(() => {
    if (!isGenerating) return
    const t = setInterval(() => setTick((x) => x + 1), 380)
    return () => clearInterval(t)
  }, [isGenerating])

  // Enter the swipe workspace automatically once alternatives arrive.
  useEffect(() => {
    if (wasGenerating.current && !isGenerating) {
      const t = setTimeout(() => go({ name: 'session', sessionId: session.id, stage: 'swipe' }), 1600)
      return () => clearTimeout(t)
    }
  }, [isGenerating, go, session.id])

  const ready = round.candidateIds.map((id) => state.candidates[id]).filter(Boolean)
  const phase = Math.min(3, Math.floor(tick / 2.2))
  const phases = ['Reading the challenge', 'Exploring approaches', 'Discarding near-duplicates', 'Writing explanations']

  return (
    <div className="soft-card pixel-grid relative overflow-hidden rounded-[32px] px-5 py-10 sm:px-10 sm:py-14">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <Mascot
          size={130}
          mood={isGenerating ? 'thinking' : 'cheer'}
          bubble="top"
          message={
            isGenerating
              ? round.kind === 'improvement'
                ? 'Using your findings to cook up better versions…'
                : 'Exploring several ways to solve this…'
              : `${ready.length} different approaches are ready!`
          }
        />
        <h2 className="mt-6 text-3xl font-black tracking-tight sm:text-4xl">
          {isGenerating ? (round.kind === 'improvement' ? 'Generating improved alternatives' : 'Generating alternatives') : 'Alternatives ready'}
        </h2>
        {round.prompt && (
          <p className="mt-2 max-w-xl rounded-2xl bg-mint-soft px-4 py-2 text-sm font-bold text-mint-deep">"{round.prompt}"</p>
        )}
        <div className="mt-3 flex items-center gap-2">
          <SimulatedTag label="Simulated generation" />
          {!session.challenge.matchesScenario && <Chip tone="sun">Demo set for custom problem</Chip>}
        </div>

        {isGenerating ? (
          <>
            <div className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((slot) => (
                <div key={slot} className="relative overflow-hidden rounded-2xl bg-white/90 p-4 shadow-[0_10px_20px_-14px_rgba(91,61,216,0.6)]">
                  <div className="absolute inset-y-0 left-0 w-1/3 animate-scan bg-gradient-to-r from-transparent via-lav-200/80 to-transparent" />
                  <PixelIcon name="code" size={22} className="mx-auto text-violet" />
                  <div className="mt-2 h-5 truncate font-pixel text-sm text-ink-soft">{IDEAS[(tick + slot * 3) % IDEAS.length]}</div>
                </div>
              ))}
            </div>
            <ol className="mt-8 w-full max-w-md space-y-2 text-left">
              {phases.map((p, i) => (
                <li key={p} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold ${i === phase ? 'bg-white text-ink' : i < phase ? 'text-mint-deep' : 'text-ink-faint'}`}>
                  <span className="grid h-5 w-5 place-items-center">
                    {i < phase ? <PixelIcon name="check" size={12} /> : i === phase ? <span className="h-2.5 w-2.5 animate-blink bg-violet" /> : <span className="h-2 w-2 bg-lav-300" />}
                  </span>
                  {p}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
              {ready.map((c, i) => (
                <div key={c.id} className="animate-pop flex items-center gap-3 rounded-2xl bg-white/90 p-4 text-left" style={{ animationDelay: `${i * 90}ms` }}>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 font-pixel text-violet">{i + 1}</span>
                  <span>
                    <span className="block font-black">{c.family}</span>
                    <span className="text-xs text-ink-faint">Details hidden until you swipe</span>
                  </span>
                </div>
              ))}
            </div>
            <Button size="lg" icon="heart" className="mt-8" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'swipe' })}>
              Enter the swipe workspace
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
