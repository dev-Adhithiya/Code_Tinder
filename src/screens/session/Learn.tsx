import { useMemo } from 'react'
import { latestRound, useStore } from '../../state/store'
import type { Decision, Outcome, Session } from '../../lib/types'
import { decisionOutcomeMatrix, entries, judgementPatterns, pastMistakeFor, preferenceScores, preferenceStatements } from '../../lib/insights'
import Mascot from '../../components/Mascot'
import PixelIcon from '../../components/PixelIcon'
import { Button, Chip, DECISIONS, OUTCOMES, toneSoft } from '../../components/ui'
import { RecurringCard } from './Reveal'

export default function Learn({ session }: { session: Session }) {
  const { state, go } = useStore()
  const round = latestRound(session)
  const sessionEntries = useMemo(() => entries(state.sessions, state.candidates, session.id), [state.sessions, state.candidates, session.id])
  const allEntries = useMemo(() => entries(state.sessions, state.candidates), [state.sessions, state.candidates])
  const prefs = preferenceStatements(preferenceScores(sessionEntries))
  const scores = preferenceScores(sessionEntries).slice(0, 6)
  const patterns = judgementPatterns(sessionEntries)
  const longTerm = judgementPatterns(allEntries).filter((p) => p.title.startsWith('Recurring'))
  const matrix = decisionOutcomeMatrix(sessionEntries)
  const roundEntries = sessionEntries.filter((e) => e.roundIndex === round.index)
  const recurring = roundEntries.find((e) => e.outcome === 'BROKE' && (e.decision === 'like' || e.decision === 'save') && pastMistakeFor(e.candidate))
  const needsWork = roundEntries.some((e) => e.outcome === 'BROKE' || e.outcome === 'UNCLEAR')
  const survivors = sessionEntries.filter((e) => e.outcome === 'SURVIVED')
  const max = Math.max(1, ...scores.map((s) => Math.abs(s.score)))

  return (
    <div className="space-y-5">
      <div className="soft-card flex flex-col items-center gap-4 rounded-[30px] p-6 md:flex-row">
        <Mascot size={96} mood="happy" message="Two kinds of learning — kept separate on purpose." />
        <div className="flex-1 md:text-right">
          <div className="font-pixel text-sm text-violet">STEP 9 · LEARN</div>
          <h2 className="text-3xl font-black tracking-tight">What this session taught us</h2>
          <div className="mt-2 flex flex-wrap gap-2 md:justify-end">
            <Chip tone="sun" icon="flask">
              Learning profile updated locally (simulated)
            </Chip>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-bold text-white">
        <PixelIcon name="warn" size={14} className="text-sun" />
        Preference is not proof. What you like and what actually works are tracked as two separate signals.
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-pink-soft text-pink">
              <PixelIcon name="heart" size={16} />
            </span>
            <h3 className="text-lg font-black">Developer preference</h3>
          </div>
          <p className="mb-4 text-sm text-ink-soft">What you liked, saved and rejected — independent of test results.</p>
          <ul className="mb-4 space-y-2">
            {prefs.map((p) => (
              <li key={p} className="flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm font-bold">
                <PixelIcon name="sparkle" size={11} className="text-violet" /> {p}
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            {scores.map((s) => (
              <div key={s.tag} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0 truncate font-bold">{s.tag}</span>
                <div className="relative h-3 flex-1 rounded-full bg-lav-100">
                  <div className="absolute top-0 left-1/2 h-full w-px bg-lav-300" />
                  <div
                    className={`absolute top-0 h-full rounded-full ${s.score >= 0 ? 'left-1/2 bg-violet' : 'right-1/2 bg-ink-faint'}`}
                    style={{ width: `${(Math.abs(s.score) / max) * 50}%` }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-xs">{s.score > 0 ? `+${s.score}` : s.score}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-1 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-soft text-mint-deep">
              <PixelIcon name="flask" size={16} />
            </span>
            <h3 className="text-lg font-black">Engineering judgement</h3>
          </div>
          <p className="mb-4 text-sm text-ink-soft">How your decisions compared with validation outcomes.</p>
          <div className="space-y-2">
            {[...longTerm, ...patterns].map((p) => (
              <div key={p.title} className={`rounded-2xl p-3 ${toneSoft[p.tone]}`}>
                <div className="font-black">{p.title}</div>
                <div className="text-sm opacity-90">{p.detail}</div>
              </div>
            ))}
            {!patterns.length && <p className="text-sm text-ink-soft">Validate some implementations to see judgement patterns.</p>}
          </div>
          <Matrix matrix={matrix} />
        </section>
      </div>

      {recurring && <RecurringCard c={recurring.candidate} />}

      <div className="soft-card flex flex-col gap-4 rounded-[28px] p-5 md:flex-row md:items-center">
        <div className="flex-1">
          <h3 className="text-lg font-black">{needsWork ? 'Something broke. Want better versions?' : 'Happy with what survived?'}</h3>
          <p className="text-sm text-ink-soft">
            {needsWork
              ? 'Generate new alternatives that use the failing tests as guidance. Earlier versions stay in history.'
              : 'Pick a final implementation, or keep improving anyway.'}
          </p>
        </div>
        <Button variant={needsWork ? 'soft' : 'primary'} icon="trophy" disabled={!survivors.length} onClick={() => go({ name: 'session', sessionId: session.id, stage: 'summary' })}>
          Finish session
        </Button>
        <Button variant={needsWork ? 'primary' : 'soft'} icon="loop" onClick={() => go({ name: 'session', sessionId: session.id, stage: 'improve' })}>
          Improve & try again
        </Button>
      </div>
    </div>
  )
}

export function Matrix({ matrix }: { matrix: ReturnType<typeof decisionOutcomeMatrix> }) {
  const ds: Decision[] = ['like', 'save', 'reject', 'skip']
  const os: Outcome[] = ['SURVIVED', 'BROKE', 'UNCLEAR']
  return (
    <div className="mt-5">
      <div className="mb-2 text-xs font-extrabold tracking-wider text-ink-faint uppercase">Decision × outcome</div>
      <div className="grid grid-cols-[auto_repeat(3,1fr)] gap-1.5 text-center text-xs">
        <span />
        {os.map((o) => (
          <span key={o} className={`rounded-lg py-1 font-pixel ${toneSoft[OUTCOMES[o].tone]}`}>
            {o}
          </span>
        ))}
        {ds.map((d) => (
          <div key={d} className="contents">
            <span className="flex items-center gap-1.5 pr-2 text-left font-extrabold">
              <span style={{ color: DECISIONS[d].color }}>
                <PixelIcon name={DECISIONS[d].icon} size={11} />
              </span>
              {DECISIONS[d].label}
            </span>
            {os.map((o) => {
              const n = matrix[d][o]
              return (
                <span key={o} className={`rounded-lg py-2 font-black ${n ? 'bg-white text-ink shadow-sm' : 'bg-white/40 text-ink-faint'}`}>
                  {n}
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
