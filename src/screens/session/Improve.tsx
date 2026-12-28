import { useState } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, Checkbox, Chip, OutcomeBadge, SimulatedTag } from '../../components/ui'
import { MOCK_REPORTS } from '../../mock/scenarios'

export default function Improve({ session }: { session: Session }) {
  const { state, dispatch } = useStore()
  const round = latestRound(session)
  const problems = round.selectedIds
    .map((id) => ({ c: state.candidates[id], r: round.reports[id] }))
    .filter((x) => x.c && x.r && x.r.outcome !== 'SURVIVED')
  const suggestions = problems.map((p) => p.r.improvementHint ?? MOCK_REPORTS[p.c.mockKey]?.improvementHint).filter(Boolean) as string[]
  const [prompt, setPrompt] = useState(suggestions[0] ? `Generate new implementations that ${suggestions[0].charAt(0).toLowerCase()}${suggestions[0].slice(1)}` : '')
  const [ctx, setCtx] = useState({ challenge: true, previous: true, findings: true })
  const prevCount = session.rounds.reduce((n, r) => n + r.candidateIds.length, 0)

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="soft-card rounded-[30px] p-5 sm:p-7">
        <div className="font-pixel text-sm text-violet">STEP 10 · IMPROVE</div>
        <h2 className="text-2xl font-black">Generate better alternatives</h2>
        <p className="text-ink-soft">A failure is a starting point. Tell Code Tinder what the next round must get right.</p>

        {problems.length > 0 && (
          <div className="mt-5 space-y-2">
            <div className="text-xs font-extrabold tracking-wider text-ink-faint uppercase">What went wrong</div>
            {problems.map(({ c, r }) => {
              const bad = r.tests.find((t) => t.status !== 'pass')
              return (
                <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/80 p-3">
                  <OutcomeBadge outcome={r.outcome} size="sm" />
                  <span className="font-black">{c.title}</span>
                  {bad && (
                    <span className="font-mono text-xs text-ink-soft">
                      {bad.input} → expected {bad.expected}, got {bad.actual ?? bad.status}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-xs font-extrabold tracking-wider text-ink-faint uppercase">Suggested from findings</div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => setPrompt(`Generate new implementations that ${s.charAt(0).toLowerCase()}${s.slice(1)}`)}
                  className="rounded-xl bg-mint-soft px-3 py-2 text-left text-sm font-bold text-mint-deep hover:brightness-95"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <label htmlFor="improve" className="mt-5 mb-2 block font-extrabold">
          Improvement request
        </label>
        <textarea
          id="improve"
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. Generate new implementations that correctly handle duplicate elements."
          className="w-full resize-none rounded-2xl border-2 border-transparent bg-white/85 px-4 py-3 outline-none focus:border-violet"
        />

        <div className="mt-4 space-y-2">
          <div className="text-xs font-extrabold tracking-wider text-ink-faint uppercase">Context sent with the request</div>
          {(
            [
              ['challenge', 'Original challenge & constraints'],
              ['previous', `Previous implementations (${prevCount})`],
              ['findings', 'Validation findings & failing tests'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center gap-3 text-sm font-bold">
              <Checkbox checked={ctx[k]} onChange={() => setCtx({ ...ctx, [k]: !ctx[k] })} label={label} />
              {label}
            </label>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            icon="loop"
            disabled={prompt.trim().length < 8}
            onClick={() => dispatch({ type: 'START_IMPROVEMENT', sessionId: session.id, prompt: prompt.trim() })}
          >
            Generate improved alternatives
          </Button>
          <SimulatedTag label="Simulated generation" />
        </div>
      </div>

      <aside className="space-y-4">
        <div className="soft-card rounded-[28px] p-5">
          <Mascot size={86} bubble="top" mood="cheer" message="Every failed test is a free hint." />
        </div>
        <div className="soft-card rounded-[28px] p-5 text-sm">
          <h3 className="mb-2 flex items-center gap-2 font-black">
            <PixelIcon name="branch" size={14} className="text-violet" /> Nothing gets lost
          </h3>
          <p className="text-ink-soft">
            Round {round.index + 1} stays in your version history with all decisions and reports. A new round starts at Round {round.index + 2}.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {session.rounds.map((r) => (
              <Chip key={r.index} tone={r.kind === 'improvement' ? 'mint' : 'sky'}>
                R{r.index + 1}: {r.candidateIds.length} candidates
              </Chip>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
