import { useState } from 'react'
import { useStore } from '../state/store'
import { ACHIEVEMENTS } from '../lib/achievements'
import PixelIcon from '../components/PixelIcon'
import { Button, SectionTitle, toneSoft } from '../components/ui'
import LlmSettings from '../components/LlmSettings'
import SpriteSettings from '../components/SpriteSettings'

export default function Settings() {
  const { state } = useStore()
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length
  const [llmOpen, setLlmOpen] = useState(false)
  const [spriteOpen, setSpriteOpen] = useState(false)

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section className="soft-card rounded-[28px] p-5">
        <SectionTitle eyebrow="APP CONTROLS" title="Settings" />
        <p className="mb-4 text-sm text-ink-soft">Open Sprite execution settings, LLM provider settings, and review achievements.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" icon="loop" onClick={() => setSpriteOpen(true)}>
            Sprite settings
          </Button>
          <Button variant="soft" icon="gear" onClick={() => setLlmOpen(true)}>
            LLM settings
          </Button>
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="RETRO TROPHY CASE" title="Achievements" />
        <p className="mb-4 text-sm text-ink-soft">
          {unlocked}/{ACHIEVEMENTS.length} achievements unlocked
        </p>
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

      <LlmSettings open={llmOpen} onClose={() => setLlmOpen(false)} />
      <SpriteSettings open={spriteOpen} onClose={() => setSpriteOpen(false)} />
    </div>
  )
}
