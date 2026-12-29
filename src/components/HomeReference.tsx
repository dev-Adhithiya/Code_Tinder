import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import plate from '../assets/home/plate.png'
import plateLive from '../assets/home/plate-live.png'
import { defaultStage, latestRound, useStore } from '../state/store'
import type { Route, Workflow } from '../lib/types'
import { useGenerationMode } from './ui'

const NAV: { name: Route['name']; label: string; top: number }[] = [
  { name: 'home', label: 'Home', top: 96 },
  { name: 'explore', label: 'New', top: 142 },
  { name: 'saved', label: 'Saved', top: 180 },
  { name: 'history', label: 'History', top: 218 },
  { name: 'insights', label: 'Insights', top: 256 },
]

const CARDS: { workflow: Workflow; label: string; left: number; width: number }[] = [
  { workflow: 'project', label: 'New project', left: 193, width: 258 },
  { workflow: 'pr', label: 'Fix an issue', left: 461, width: 255 },
  { workflow: 'code', label: 'Explore code', left: 728, width: 262 },
]

function useStageScale() {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const sync = () => setScale(Math.min(window.innerWidth / 1024, window.innerHeight / 640))
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [])
  return scale
}

export default function HomeReference({ onCollapse }: { onCollapse: () => void }) {
  const { state, go, dispatch } = useStore()
  const generation = useGenerationMode()
  const scale = useStageScale()
  const sessions = state.sessionOrder.map((id) => state.sessions[id]).filter(Boolean)
  const active = sessions.find((session) => session.status === 'active' || session.status === 'paused')
  const initial = state.settings.name.slice(0, 1).toUpperCase()
  const round = active ? latestRound(active).index + 1 : 0
  const bakedSession = Boolean(active && active.status !== 'paused' && active.number === 1 && round === 1 && active.challenge.title === 'Tab contrast check')
  const bakedPill = generation.mode !== 'grok'
  const useReferenceChrome = bakedSession && bakedPill

  const openSession = () => {
    if (!active) return
    if (active.status === 'paused') dispatch({ type: 'RESUME', sessionId: active.id })
    go({ name: 'session', sessionId: active.id, stage: defaultStage(active) })
  }

  return createPortal(
    <div className="fixed inset-0 z-20 grid place-items-center overflow-hidden bg-[#c5c8fb]">
      <div className="relative h-[640px] w-[1024px] origin-center" style={{ transform: `scale(${scale})` }}>
        <img src={useReferenceChrome ? plate : plateLive} alt="" className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} />
        <h1 className="sr-only">What are we shipping today?</h1>

        <button type="button" aria-label="Code Tinder home" onClick={() => go({ name: 'home' })} className="absolute top-[28px] left-[24px] h-[48px] w-[120px]" />
        <button
          type="button"
          aria-label="Collapse sidebar"
          aria-expanded
          onClick={onCollapse}
          className="absolute top-[40px] left-[136px] h-[28px] w-[28px] rounded-full"
        />

        {NAV.map((item) => (
          <button
            key={item.name}
            type="button"
            aria-label={item.label}
            aria-current={item.name === 'home' ? 'page' : undefined}
            onClick={() => go({ name: item.name } as Route)}
            className="absolute left-[18px] h-[36px] w-[142px] rounded-full"
            style={{ top: item.top }}
          />
        ))}

        {active && bakedSession && (
          <button type="button" aria-label={`Resume #${active.number}`} onClick={openSession} className="absolute top-[515px] left-[19px] h-[48px] w-[140px] rounded-[16px]" />
        )}
        {active && !bakedSession && (
          <button
            type="button"
            onClick={openSession}
            className="absolute top-[515px] left-[19px] flex h-[48px] w-[140px] items-center gap-2 rounded-[16px] bg-[#f7f4ff] px-2 text-left"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#fff4d2] text-[#d4a017]">
              <FolderIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] leading-none font-black text-[#1d1848]">
                {active.status === 'paused' ? 'Paused' : 'Resume'} #{active.number}
              </span>
              <span className="mt-1 block text-[10px] leading-none font-bold text-[#9a93c0]">Round {round}</span>
            </span>
            <span className="text-[14px] font-black text-[#b7b0d4]">›</span>
          </button>
        )}

        <button
          type="button"
          aria-label="Settings"
          onClick={() => go({ name: 'settings' })}
          className="absolute top-[572px] left-[18px] h-[36px] w-[142px] rounded-full"
        />

        {bakedPill ? (
          <button
            type="button"
            aria-label="LLM REQUIRED"
            onClick={() => go({ name: 'settings' })}
            className="absolute top-[26px] left-[850px] h-[30px] w-[112px] rounded-full"
            title="No LLM API key is configured. Project generation needs a key. Pasted code can still be stored."
          />
        ) : (
          <button
            type="button"
            onClick={() => go({ name: 'settings' })}
            className="absolute top-[26px] left-[850px] flex h-[30px] items-center gap-1.5 rounded-full bg-[#fff6d4] px-3 text-[11px] font-extrabold tracking-wide text-[#b8860b]"
            title="Implementations are generated by the configured LLM."
          >
            <FlaskIcon />
            {generation.label}
          </button>
        )}
        <button
          type="button"
          aria-label="Profile"
          onClick={() => go({ name: 'profile' })}
          className="absolute top-[23px] left-[973px] grid h-[36px] w-[36px] place-items-center rounded-[12px] bg-[#f4f1ff] text-[16px] font-black text-[#5b45c9]"
        >
          {initial}
        </button>

        {CARDS.map((card) => (
          <button
            key={card.workflow}
            type="button"
            aria-label={card.label}
            onClick={() => go({ name: 'explore', workflow: card.workflow })}
            className="absolute top-[249px] h-[234px] rounded-[28px]"
            style={{ left: card.left, width: card.width }}
          />
        ))}

        {active && bakedSession && (
          <button type="button" aria-label="Resume session" onClick={openSession} className="absolute top-[504px] left-[195px] h-[64px] w-[795px] rounded-[22px]" />
        )}
        {active && !bakedSession && (
          <div className="absolute top-[504px] left-[195px] flex h-[64px] w-[795px] items-center rounded-[22px] bg-white px-4 shadow-[0_16px_28px_-22px_rgba(91,61,216,0.45)]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#f3eeff] text-[#7b5cf5]">
              <FolderIcon />
            </span>
            <span className="ml-3 min-w-0 flex-1">
              <span className="block text-[10px] font-extrabold tracking-[0.08em] text-[#9a93c0]">CONTINUE · ROUND {round}</span>
              <span className="block truncate text-[16px] leading-tight font-black text-[#1d1848]">{active.challenge.title}</span>
            </span>
            <button
              type="button"
              onClick={openSession}
              className="flex h-[36px] items-center gap-1.5 rounded-full bg-[#6d4dff] px-4 text-[13px] font-extrabold text-white"
            >
              Resume
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
                <path d="M3 2.2v7.6L10 6 3 2.2Z" fill="currentColor" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path d="M4 8.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18V10a1.5 1.5 0 0 0-1.5-1.5H12L10 6.5H5.5A1.5 1.5 0 0 0 4 8.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

function FlaskIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
      <path d="M6 2h4M7 2v4.2L4.2 12.2A1.6 1.6 0 0 0 5.6 14.5h4.8a1.6 1.6 0 0 0 1.4-2.3L9 6.2V2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
