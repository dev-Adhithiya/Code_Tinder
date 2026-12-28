import { useStore } from '../state/store'
import { ACHIEVEMENTS } from '../lib/achievements'
import PixelIcon from '../components/PixelIcon'
import Mascot from '../components/Mascot'
import { Button, SectionTitle, toneSoft } from '../components/ui'
import { service } from '../services/codeTinderService'

export default function Profile() {
  const { state, dispatch } = useStore()
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="soft-card flex flex-col items-center gap-5 rounded-[32px] p-6 sm:flex-row">
        <span className="grid h-24 w-24 place-items-center rounded-[28px] bg-gradient-to-br from-peach to-pink font-pixel text-5xl text-white shadow-[0_8px_0_#c12456]">
          {state.settings.name.slice(0, 1)}
        </span>
        <div className="flex-1 text-center sm:text-left">
          <label htmlFor="name" className="font-pixel text-sm text-violet">
            DEVELOPER
          </label>
          <input
            id="name"
            value={state.settings.name}
            onChange={(e) => dispatch({ type: 'SETTINGS', settings: { name: e.target.value || 'Developer' } })}
            className="block w-full bg-transparent text-3xl font-black tracking-tight outline-none focus:underline"
          />
          <p className="text-ink-soft">
            {unlocked}/{ACHIEVEMENTS.length} achievements unlocked
          </p>
        </div>
        <Mascot size={86} mood="cheer" />
      </div>

      <section>
        <SectionTitle eyebrow="RETRO TROPHY CASE" title="Achievements" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const at = state.achievements[a.id]
            return (
              <div key={a.id} className={`soft-card relative overflow-hidden rounded-[26px] p-5 ${at ? '' : 'opacity-60 grayscale'}`}>
                <div className="flex items-center gap-4">
                  <span className={`grid h-16 w-16 place-items-center rounded-2xl ${at ? toneSoft[a.tone] : 'bg-lav-100 text-ink-faint'}`}>
                    <PixelIcon name={at ? a.icon : 'lock'} size={30} />
                  </span>
                  <div>
                    <div className="font-black">{a.title}</div>
                    <div className="text-sm text-ink-soft">{a.description}</div>
                  </div>
                </div>
                <div className="mt-3 font-pixel text-xs text-ink-faint">{at ? `UNLOCKED ${new Date(at).toLocaleDateString()}` : 'LOCKED'}</div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="soft-card rounded-[28px] p-5">
        <SectionTitle title="Settings" />
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/80 p-4">
          <div>
            <div className="font-black">Mascot reactions</div>
            <div className="text-sm text-ink-soft">Bit reacts to meaningful moments in a session.</div>
          </div>
          <button
            role="switch"
            aria-checked={state.settings.mascot}
            onClick={() => dispatch({ type: 'SETTINGS', settings: { mascot: !state.settings.mascot } })}
            className={`relative h-8 w-14 rounded-full transition ${state.settings.mascot ? 'bg-mint' : 'bg-lav-300'}`}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${state.settings.mascot ? 'left-7' : 'left-1'}`} />
            <span className="sr-only">Mascot reactions</span>
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/80 p-4">
          <div>
            <div className="font-black">Data mode: {service.mode === 'mock' ? 'Mock (Phase 1)' : 'Live'}</div>
            <div className="text-sm text-ink-soft">Generation, repo access, testing and PR creation are simulated. Sessions are stored in this browser only.</div>
          </div>
          <Button
            variant="soft"
            icon="trash"
            onClick={() => {
              if (confirm('Reset all sessions, saved items and achievements to the demo data?')) dispatch({ type: 'RESET' })
            }}
          >
            Reset demo data
          </Button>
        </div>
      </section>
    </div>
  )
}
