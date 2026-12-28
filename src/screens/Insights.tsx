import { useMemo } from 'react'
import { useStore } from '../state/store'
import { entries, judgementPatterns, matchRate, preferenceScores, preferenceStatements } from '../lib/insights'
import { PAST_MISTAKES } from '../mock/scenarios'
import PixelIcon from '../components/PixelIcon'
import Mascot from '../components/Mascot'
import { Ring, toneSoft } from '../components/ui'

export default function Insights() {
  const { state } = useStore()
  const list = useMemo(() => entries(state.sessions, state.candidates), [state.sessions, state.candidates])
  const scores = preferenceScores(list).slice(0, 5)
  const prefs = preferenceStatements(preferenceScores(list)).slice(0, 3)
  const patterns = judgementPatterns(list).slice(0, 3)
  const rate = matchRate(list)
  const max = Math.max(1, ...scores.map((s) => Math.abs(s.score)))
  const mistakes = PAST_MISTAKES.map((pm) => ({
    pm,
    n: list.filter((e) => e.candidate.pattern === pm.pattern && e.outcome === 'BROKE' && (e.decision === 'like' || e.decision === 'save')).length,
  })).filter((m) => m.n > 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <Ring value={rate} size={150}>
          <div className="text-center">
            <div className="text-4xl font-black">{rate === null ? '—' : `${rate}%`}</div>
            <div className="font-pixel text-xs text-ink-soft">MATCH RATE</div>
          </div>
        </Ring>
        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-3xl font-black tracking-tight">Your coding taste</h1>
          <p className="mt-1 text-ink-soft">How often what you like is also what survives. Taste and correctness are tracked separately.</p>
          <p className="mt-2 text-xs text-ink-faint">
            {list.filter((e) => e.decision).length} swipes · {list.filter((e) => e.outcome).length} tested · {Object.keys(state.sessions).length} sessions
          </p>
        </div>
        <Mascot size={90} bubble="none" />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="heart" size={15} className="text-pink" /> What you like
          </div>
          <ul className="mb-4 space-y-1.5 text-sm font-bold">
            {prefs.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="space-y-2">
            {scores.map((s) => (
              <div key={s.tag} className="flex items-center gap-3 text-xs">
                <span className="w-24 shrink-0 truncate font-bold text-ink-soft">{s.tag}</span>
                <div className="relative h-2.5 flex-1 bg-lav-100">
                  <div className="absolute top-0 left-1/2 h-full w-px bg-lav-300" />
                  <div className={`absolute top-0 h-full ${s.score >= 0 ? 'left-1/2 bg-violet' : 'right-1/2 bg-ink-faint'}`} style={{ width: `${(Math.abs(s.score) / max) * 50}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="soft-card rounded-[28px] p-5">
          <div className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="flask" size={15} className="text-mint-deep" /> How your calls held up
          </div>
          <div className="space-y-2">
            {patterns.map((p) => (
              <div key={p.title} className={`rounded-2xl px-3 py-2.5 text-sm font-bold ${toneSoft[p.tone]}`}>
                {p.title}
              </div>
            ))}
          </div>
        </section>
      </div>

      {mistakes.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-black">
            <PixelIcon name="warn" size={15} className="text-sun" /> Patterns to watch
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {mistakes.map(({ pm, n }) => (
              <div key={pm.pattern} className="rounded-[22px] bg-white/75 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-black">{pm.name}</span>
                  <span className="pixel-corners bg-pink-soft px-2 py-0.5 font-pixel text-xs text-pink-deep">×{n}</span>
                </div>
                <p className="mt-1 text-sm text-ink-soft">{pm.reviewHint}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
