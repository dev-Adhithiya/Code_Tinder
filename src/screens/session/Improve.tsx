import { useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import Mascot from '../../components/Mascot'
import { Button, OutcomeBadge, SimulatedTag } from '../../components/ui'

export default function Improve({ session }: { session: Session }) {
  const { state, dispatch } = useStore()
  const round = latestRound(session)
  const problems = round.selectedIds.map((id) => ({ c: state.candidates[id], r: round.reports[id] })).filter((x) => x.c && x.r && x.r.outcome !== 'SURVIVED')
  const hints = problems.map((p) => p.r.improvementHint).filter(Boolean) as string[]
  const what = session.challenge.kind === 'pr' ? 'fixes' : 'starters'
  const [prompt, setPrompt] = useState(hints[0] ?? '')

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-4">
        <Mascot size={84} mood="cheer" message="Every failed test is a free hint!" />
      </div>
      <h2 className="mt-5 text-2xl font-black">Generate better {what}</h2>

      {problems.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {problems.map(({ c, r }) => (
            <span key={c.id} className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-1.5 text-sm font-bold">
              <OutcomeBadge outcome={r.outcome} size="sm" /> {c.title}
            </span>
          ))}
        </div>
      )}

      <textarea
        rows={3}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="What must the next round get right?"
        aria-label="Improvement request"
        className="mt-4 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-[15px] outline-none focus:border-violet"
      />
      {hints.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {hints.map((h) => (
            <button key={h} onClick={() => setPrompt(h)} className="rounded-full bg-mint-soft px-3 py-1.5 text-left text-xs font-bold text-mint-deep">
              {h}
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-faint">Uses the original brief, {session.rounds.reduce((n, r) => n + r.candidateIds.length, 0)} previous versions and the failing tests. Nothing is overwritten.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="loop" disabled={prompt.trim().length < 6} onClick={() => dispatch({ type: 'START_IMPROVEMENT', sessionId: session.id, prompt: prompt.trim() })}>
          Generate round {round.index + 2}
        </Button>
        <SimulatedTag />
      </div>
    </div>
  )
}
