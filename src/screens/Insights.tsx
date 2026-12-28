import { useMemo } from 'react'
import { useStore } from '../state/store'
import { decisionOutcomeMatrix, entries, judgementPatterns, matchRate, preferenceScores, preferenceStatements } from '../lib/insights'
import { PAST_MISTAKES } from '../mock/scenarios'
import PixelIcon from '../components/PixelIcon'
import Mascot from '../components/Mascot'
import { Chip, Ring, SectionTitle, Stat, toneSoft } from '../components/ui'
import { Matrix } from './session/Learn'

export default function Insights() {
  const { state } = useStore()
  const list = useMemo(() => entries(state.sessions, state.candidates), [state.sessions, state.candidates])
  const scores = preferenceScores(list)
  const prefs = preferenceStatements(scores)
  const patterns = judgementPatterns(list)
  const rate = matchRate(list)
  const sessions = [...Object.values(state.sessions)].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const families = new Map<string, number>()
  list.filter((e) => e.decision === 'like' || e.decision === 'save').forEach((e) => families.set(e.candidate.family, (families.get(e.candidate.family) ?? 0) + 1))
  const favFamilies = [...families.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const max = Math.max(1, ...scores.map((s) => Math.abs(s.score)))
  const mistakes = PAST_MISTAKES.map((pm) => ({ pm, hits: list.filter((e) => e.candidate.pattern === pm.pattern && e.outcome === 'BROKE' && (e.decision === 'like' || e.decision === 'save')) }))

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="soft-card flex flex-col items-center gap-5 rounded-[32px] p-6 md:flex-row">
        <Ring value={rate} size={140}>
          <div className="text-center">
            <div className="text-3xl font-black">{rate === null ? '—' : `${rate}%`}</div>
            <div className="text-[11px] font-bold text-ink-soft">match rate</div>
          </div>
        </Ring>
        <div className="flex-1 text-center md:text-left">
          <div className="font-pixel text-sm text-violet">DEVELOPER INSIGHTS</div>
          <h1 className="text-3xl font-black tracking-tight">Your coding taste, over time</h1>
          <p className="text-ink-soft">Built from {list.length} implementations across {sessions.length} sessions. Stored locally (mock learning).</p>
        </div>
        <Mascot size={90} />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat icon="clock" value={sessions.length} label="Sessions" tone="sky" />
        <Stat icon="eye" value={list.filter((e) => e.decision).length} label="Explored" tone="violet" />
        <Stat icon="flask" value={list.filter((e) => e.outcome).length} label="Validated" tone="mint" />
        <Stat icon="trophy" value={Object.keys(state.achievements).length} label="Achievements" tone="sun" />
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-bold text-white">
        <PixelIcon name="warn" size={14} className="text-sun" /> Preference and correctness are separate. Liking code never counts as evidence that it works.
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="soft-card rounded-[28px] p-5">
          <SectionTitle eyebrow="PREFERENCE LEARNING" title="What you're drawn to" />
          <div className="mb-4 flex flex-wrap gap-2">
            {prefs.map((p) => (
              <Chip key={p} tone="violet" icon="heart">
                {p}
              </Chip>
            ))}
          </div>
          <div className="space-y-2">
            {scores.slice(0, 8).map((s) => (
              <div key={s.tag} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0 truncate font-bold">{s.tag}</span>
                <div className="relative h-3 flex-1 rounded-full bg-lav-100">
                  <div className="absolute top-0 left-1/2 h-full w-px bg-lav-300" />
                  <div className={`absolute top-0 h-full rounded-full ${s.score >= 0 ? 'left-1/2 bg-violet' : 'right-1/2 bg-ink-faint'}`} style={{ width: `${(Math.abs(s.score) / max) * 50}%` }} />
                </div>
                <span className="w-24 text-right text-xs text-ink-faint">
                  {s.liked}♥ {s.saved}▣ {s.rejected}✕
                </span>
              </div>
            ))}
          </div>
          {favFamilies.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-xs font-extrabold tracking-wider text-ink-faint uppercase">Favourite approaches</div>
              <div className="flex flex-wrap gap-2">
                {favFamilies.map(([f, n]) => (
                  <span key={f} className="rounded-xl bg-white/80 px-3 py-2 text-sm font-bold">
                    {f} <span className="text-ink-faint">×{n}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="soft-card rounded-[28px] p-5">
          <SectionTitle eyebrow="ENGINEERING JUDGEMENT" title="How your calls held up" />
          <div className="space-y-2">
            {patterns.map((p) => (
              <div key={p.title} className={`rounded-2xl p-3 ${toneSoft[p.tone]}`}>
                <div className="font-black">{p.title}</div>
                <div className="text-sm opacity-90">{p.detail}</div>
              </div>
            ))}
          </div>
          <Matrix matrix={decisionOutcomeMatrix(list)} />
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="soft-card rounded-[28px] p-5">
          <SectionTitle eyebrow="REPEATED MISTAKES" title="Patterns to watch" />
          {mistakes.map(({ pm, hits }) => (
            <div key={pm.pattern} className="rounded-2xl bg-white/80 p-4">
              <div className="flex items-center gap-2">
                <PixelIcon name="warn" size={16} className="text-sun" />
                <span className="flex-1 font-black">{pm.name}</span>
                <Chip tone={hits.length > 1 ? 'pink' : 'sun'}>×{hits.length}</Chip>
              </div>
              <p className="mt-2 text-sm text-ink-soft">{pm.reviewHint}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {hits.map((h) => (
                  <Chip key={h.candidate.id}>
                    {h.candidate.title} · {h.session.challenge.title.length > 24 ? `#${h.session.number}` : h.session.challenge.title}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="soft-card rounded-[28px] p-5">
          <SectionTitle eyebrow="PROGRESS" title="Session by session" />
          <div className="space-y-3">
            {sessions.map((s) => {
              const e = list.filter((x) => x.session.id === s.id)
              const v = e.filter((x) => x.outcome)
              const ok = v.filter((x) => x.outcome === 'SURVIVED').length
              return (
                <div key={s.id} className="flex items-center gap-3 text-sm">
                  <span className="w-10 font-pixel text-violet">#{s.number}</span>
                  <div className="flex h-6 flex-1 overflow-hidden rounded-lg bg-lav-100">
                    {v.map((x, i) => (
                      <span
                        key={i}
                        title={`${x.candidate.title}: ${x.outcome}`}
                        className={`h-full flex-1 border-r-2 border-white ${x.outcome === 'SURVIVED' ? 'bg-mint' : x.outcome === 'BROKE' ? 'bg-pink' : 'bg-sun'}`}
                      />
                    ))}
                    {!v.length && <span className="px-2 text-xs leading-6 text-ink-faint">not validated yet</span>}
                  </div>
                  <span className="w-16 text-right text-xs font-bold text-ink-soft">
                    {ok}/{v.length} ok
                  </span>
                </div>
              )
            })}
          </div>
          <div className="mt-4 flex gap-3 text-xs font-bold text-ink-soft">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-mint" /> Survived
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-pink" /> Broke
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-sun" /> Unclear
            </span>
          </div>
        </section>
      </div>
    </div>
  )
}
