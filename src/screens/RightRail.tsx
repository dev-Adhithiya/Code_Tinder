import { useMemo } from 'react'
import { ACHIEVEMENTS } from '../lib/achievements'
import { entries, judgementPatterns, matchRate, preferenceScores, preferenceStatements } from '../lib/insights'
import { useStore } from '../state/store'
import PixelIcon from '../components/PixelIcon'
import { Ring, Stat } from '../components/ui'

export default function RightRail() {
  const { state, go } = useStore()
  const list = useMemo(() => entries(state.sessions, state.candidates), [state.sessions, state.candidates])
  const rate = matchRate(list)
  const liked = list.filter((e) => e.decision === 'like').length
  const validated = list.filter((e) => e.outcome).length
  const latest = Object.entries(state.achievements).sort((a, b) => b[1].localeCompare(a[1]))[0]
  const ach = latest ? ACHIEVEMENTS.find((a) => a.id === latest[0]) : undefined
  const pref = preferenceStatements(preferenceScores(list))[0]
  const pattern = judgementPatterns(list).find((p) => p.tone === 'pink')

  return (
    <aside className="space-y-5">
      <section className="soft-card rounded-[28px] p-5">
        <h3 className="mb-3 flex items-center gap-2 text-lg font-black">
          <PixelIcon name="chart" size={18} className="text-violet" /> Your Progress
        </h3>
        <div className="flex flex-col items-center">
          <Ring value={rate}>
            <PixelIcon name="trophy" size={44} className="text-sun drop-shadow-[0_3px_0_#a8740a]" />
          </Ring>
          <div className="mt-2 text-4xl font-black leading-none">{rate === null ? '—' : `${rate}%`}</div>
          <div className="text-sm font-bold text-ink-soft">Match rate</div>
          <p className="mt-1 text-center text-[11px] text-ink-faint">Liked implementations that survived validation</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat icon="heart" value={liked} label="Liked" tone="pink" />
          <Stat icon="bookmark" value={state.saved.length} label="Saved" tone="violet" />
          <Stat icon="check" value={validated} label="Validated" tone="mint" />
        </div>
      </section>

      {ach && (
        <button onClick={() => go({ name: 'profile' })} className="block w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#9a80ff] to-violet p-1 text-left shadow-[0_18px_40px_-18px_rgba(91,61,216,0.7)]">
          <div className="flex items-center gap-2 px-4 py-2.5 font-black text-white">
            <PixelIcon name="star" size={16} className="text-sun" /> Recent Achievement
          </div>
          <div className="flex items-center gap-3 rounded-[24px] bg-white/95 p-4">
            <PixelIcon name="trophy" size={46} className="text-sun drop-shadow-[0_3px_0_#a8740a]" />
            <div>
              <div className="text-lg font-black">{ach.title}</div>
              <div className="text-sm text-ink-soft">{ach.description}</div>
            </div>
          </div>
        </button>
      )}

      <button onClick={() => go({ name: 'insights' })} className="soft-card block w-full rounded-[28px] p-5 text-left">
        <h3 className="mb-3 flex items-center gap-2 text-lg font-black">
          <PixelIcon name="sparkle" size={16} className="text-sun" /> Learning Insights
        </h3>
        <div className="flex items-end justify-between gap-3 border-b border-lav-200 pb-3">
          <div>
            <div className="text-sm font-black">You prefer:</div>
            <div className="text-sm font-bold text-violet">{pref.replace('Prefers ', '')}</div>
          </div>
          <div className="flex items-end gap-1" aria-hidden>
            <span className="h-5 w-3 rounded-sm bg-violet/70" />
            <span className="h-8 w-3 rounded-sm bg-lav-300" />
            <span className="h-11 w-3 rounded-sm bg-pink" />
          </div>
        </div>
        {pattern && (
          <div className="mt-3 flex gap-2.5">
            <PixelIcon name="warn" size={20} className="mt-0.5 text-sun" />
            <div className="text-sm">
              <div className="font-black">Watch out</div>
              <div className="text-ink-soft">{pattern.title}</div>
            </div>
          </div>
        )}
      </button>
    </aside>
  )
}
