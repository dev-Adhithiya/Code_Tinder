import { useEffect, useState, type ReactNode } from 'react'
import PixelIcon, { type IconName } from './PixelIcon'
import { defaultStage, latestRound, useStore } from '../state/store'
import type { Route } from '../lib/types'
import { service } from '../services/codeTinderService'
import { useGenerationMode } from './ui'
import { ClickSparks, PixelBackdrop } from './PixelWorld'
import LlmSettings from './LlmSettings'
import SpriteSettings from './SpriteSettings'

const NAV: { name: Route['name']; label: string; icon: IconName }[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'explore', label: 'New', icon: 'plus' },
  { name: 'saved', label: 'Saved', icon: 'bookmark' },
  { name: 'history', label: 'History', icon: 'clock' },
  { name: 'insights', label: 'Insights', icon: 'chart' },
]

const SIDEBAR_KEY = 'code-tinder:sidebar-collapsed'

function readSidebarCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1'
  } catch {
    return false
  }
}

function activeNav(route: Route): Route['name'] | null {
  if (route.name === 'session' || route.name === 'profile' || route.name === 'settings') return null
  if (route.name === 'compare') return 'saved'
  return route.name
}

// Pixel heart sampled from the brand logo: o = outline, h = highlight, p = pink, s = shade.
const HEART = [
  '..ooo...ooo..',
  '.ohhpo.opppo.',
  'ohhpppopppppo',
  'ohpppppppppso',
  'opppppppppsso',
  '.oppppppppso.',
  '..opppppsso..',
  '...oppppso...',
  '....oppso....',
  '.....oso.....',
  '......o......',
]
const HEART_FILL: Record<string, string> = { o: '#8e1f45', h: '#ffa8c0', p: '#ff4f80', s: '#d92d62' }

export function PixelHeart({ px = 3.4, className = '' }: { px?: number; className?: string }) {
  return (
    <svg width={13 * px} height={11 * px} viewBox="0 0 13 11" shapeRendering="crispEdges" aria-hidden className={className}>
      {HEART.flatMap((row, y) => [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={HEART_FILL[c]} />)))}
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="group flex items-center gap-3">
      <PixelHeart px={compact ? 2.6 : 3.6} className="transition-transform group-hover:scale-110 group-hover:animate-heartbeat" />
      <div className={`font-logo font-bold leading-[0.92] tracking-tight text-[#24224f] ${compact ? 'text-[19px]' : 'text-[26px]'}`}>
        Code
        <br />
        Tinder
      </div>
    </div>
  )
}

function Sidebar() {
  const { state, go } = useStore()
  const current = activeNav(state.route)
  const settingsOn = state.route.name === 'settings'
  const active = state.sessionOrder.map((id) => state.sessions[id]).find((s) => s?.status === 'active' || s?.status === 'paused')
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed)

  const toggle = () => {
    setCollapsed((value) => {
      const next = !value
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0')
      } catch {
        /* ignore quota / private mode */
      }
      return next
    })
  }

  return (
    <aside
      className={`sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r-2 border-lav-200 bg-white py-6 shadow-[8px_0_24px_-16px_rgba(91,61,216,0.45)] lg:flex ${
        collapsed ? 'w-[76px] px-2' : 'w-[220px] px-4'
      }`}
    >
      <div className={`mb-6 flex items-center ${collapsed ? 'flex-col gap-3' : 'justify-between gap-2'}`}>
        <button onClick={() => go({ name: 'home' })} className={collapsed ? '' : 'px-2 text-left'} aria-label="Code Tinder home">
          {collapsed ? <PixelHeart px={2.6} /> : <Logo />}
        </button>
        <button
          type="button"
          onClick={toggle}
          className="grid h-10 w-10 place-items-center rounded-2xl bg-lav-100 text-ink-soft hover:text-violet"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          <PixelIcon name="chevron" size={12} flip={!collapsed} />
        </button>
      </div>
      <nav className="flex flex-col gap-1" aria-label="Main">
        {NAV.map((n) => {
          const on = current === n.name
          return (
            <button
              key={n.name}
              onClick={() => go({ name: n.name } as Route)}
              aria-current={on ? 'page' : undefined}
              title={n.label}
              className={`hover-lift flex h-11 items-center rounded-2xl text-[15px] font-extrabold transition ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-4'
              } ${on ? 'btn-3d bg-gradient-to-b from-[#8f74ff] to-violet text-white [--btn-edge:#4a2fc2]' : 'text-ink-soft hover:bg-lav-50 hover:text-ink'}`}
            >
              <PixelIcon name={n.icon} size={17} />
              {!collapsed && n.label}
            </button>
          )
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-2">
        {active && (
          <button
            onClick={() => go({ name: 'session', sessionId: active.id, stage: defaultStage(active) })}
            className={`flex w-full items-center rounded-2xl bg-lav-50 text-left transition hover:-translate-y-0.5 ${collapsed ? 'justify-center p-2' : 'gap-3 p-3'}`}
            title={`${active.status === 'paused' ? 'Paused' : 'Resume'} #${active.number}`}
          >
            <span className="pixel-corners grid h-9 w-9 place-items-center bg-sun-soft text-sun-deep">
              <PixelIcon name={active.challenge.kind === 'pr' ? 'pr' : 'folder'} size={15} />
            </span>
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">
                  {active.status === 'paused' ? 'Paused' : 'Resume'} #{active.number}
                </span>
                <span className="block truncate text-xs text-ink-faint">Round {latestRound(active).index + 1}</span>
              </span>
            )}
          </button>
        )}
        <button
          onClick={() => go({ name: 'settings' })}
          aria-current={settingsOn ? 'page' : undefined}
          title="Settings"
          className={`hover-lift flex h-11 items-center rounded-2xl text-[15px] font-extrabold transition ${
            collapsed ? 'justify-center px-0' : 'gap-3 px-4'
          } ${settingsOn ? 'btn-3d bg-gradient-to-b from-[#8f74ff] to-violet text-white [--btn-edge:#4a2fc2]' : 'text-ink-soft hover:bg-lav-50 hover:text-ink'}`}
        >
          <PixelIcon name="gear" size={17} />
          {!collapsed && 'Settings'}
        </button>
      </div>
    </aside>
  )
}

function TopBar({ onOpenSettings, onOpenSprite }: { onOpenSettings: () => void; onOpenSprite: () => void }) {
  const { state, go } = useStore()
  const recent = Object.values(state.achievements).filter((d) => Date.now() - new Date(d).getTime() < 3600000).length
  const generation = useGenerationMode()
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-white/55 px-4 py-3 backdrop-blur-md sm:px-6 lg:bg-transparent lg:px-8 lg:py-5 lg:backdrop-blur-none">
      <button onClick={() => go({ name: 'home' })} className="lg:hidden" aria-label="Home">
        <Logo compact />
      </button>
      <div className="ml-auto flex items-center gap-2">
        <span
          className={`pixel-corners hidden items-center gap-1.5 px-3 py-1.5 font-pixel text-xs sm:flex ${generation.mode === 'grok' ? 'bg-lav-100 text-violet-deep' : 'bg-sun-soft text-sun-deep'}`}
          title={generation.mode === 'grok' ? 'Implementations are generated by the configured LLM.' : 'No LLM API key is configured. Project generation needs a key. Pasted code can still be stored and executed.'}
        >
          <PixelIcon name={generation.mode === 'grok' ? 'sparkle' : 'flask'} size={10} /> {generation.mode === 'grok' ? generation.label : 'LLM REQUIRED'}
        </span>
        <button
          onClick={onOpenSprite}
          className="grid h-10 w-10 place-items-center rounded-full bg-white/70 text-ink-soft hover:text-violet"
          aria-label="Sprite settings"
        >
          <PixelIcon name="loop" size={17} />
        </button>
        <button
          onClick={onOpenSettings}
          className="grid h-10 w-10 place-items-center rounded-full bg-white/70 text-ink-soft hover:text-violet"
          aria-label="LLM settings"
        >
          <PixelIcon name="gear" size={17} />
        </button>
        <button
          onClick={() => go({ name: 'profile' })}
          className="relative grid h-10 w-10 place-items-center rounded-full bg-white/70 text-ink-soft hover:text-violet"
          aria-label={`Achievements${recent ? `, ${recent} new` : ''}`}
        >
          <PixelIcon name="trophy" size={17} />
          {recent > 0 && (
            <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[11px] font-black text-white ring-2 ring-white">
              {recent}
            </span>
          )}
        </button>
        <button
          onClick={() => go({ name: 'profile' })}
          className="pixel-corners grid h-10 w-10 place-items-center bg-gradient-to-br from-peach to-pink font-pixel text-lg text-white"
          aria-label="Profile"
        >
          {state.settings.name.slice(0, 1)}
        </button>
      </div>
    </header>
  )
}

function BottomNav() {
  const { state, go } = useStore()
  const current = activeNav(state.route)
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-3xl border border-white bg-white/90 p-1.5 shadow-[0_12px_30px_-10px_rgba(91,61,216,0.4)] backdrop-blur-xl lg:hidden" aria-label="Main">
      {NAV.map((n) => {
        const on = current === n.name
        return (
          <button
            key={n.name}
            onClick={() => go({ name: n.name } as Route)}
            className={`flex flex-col items-center gap-1 rounded-2xl py-2 text-[10px] font-extrabold ${on ? 'bg-violet text-white' : 'text-ink-soft'}`}
          >
            <PixelIcon name={n.icon} size={16} />
            {n.label}
          </button>
        )
      })}
    </nav>
  )
}

function Toasts() {
  const { state, dispatch } = useStore()
  useEffect(() => {
    if (!state.toasts.length) return
    const t = setTimeout(() => dispatch({ type: 'DISMISS', id: state.toasts[0].id }), 4500)
    return () => clearTimeout(t)
  }, [state.toasts, dispatch])
  return (
    <div className="pointer-events-none fixed right-4 bottom-24 z-[60] flex w-[min(320px,calc(100vw-2rem))] flex-col gap-2 lg:bottom-6" aria-live="polite">
      {state.toasts.slice(0, 2).map((t) => (
        <div key={t.id} className="pointer-events-auto animate-pop flex items-center gap-3 rounded-2xl border-2 border-sun/60 bg-white p-2.5 pr-3 shadow-[0_18px_40px_-14px_rgba(43,36,82,0.5)]">
          <span className={`pixel-corners grid h-10 w-10 shrink-0 place-items-center ${t.kind === 'achievement' ? 'bg-sun text-white' : 'bg-lav-100 text-violet'}`}>
            <PixelIcon name={t.kind === 'achievement' ? 'trophy' : 'sparkle'} size={18} />
          </span>
          <div className="min-w-0 flex-1">
            {t.kind === 'achievement' && <div className="font-pixel text-[11px] text-sun-deep">UNLOCKED</div>}
            <div className="truncate text-sm font-black">{t.title}</div>
          </div>
          <button onClick={() => dispatch({ type: 'DISMISS', id: t.id })} className="text-ink-faint hover:text-ink" aria-label="Dismiss">
            <PixelIcon name="x" size={9} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [spriteOpen, setSpriteOpen] = useState(false)
  return (
    <div className="relative flex min-h-screen">
      <PixelBackdrop />
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar onOpenSettings={() => setSettingsOpen(true)} onOpenSprite={() => setSpriteOpen(true)} />
        <main className="flex-1 px-4 pb-28 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
      </div>
      <BottomNav />
      <Toasts />
      <ClickSparks />
      <LlmSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <SpriteSettings open={spriteOpen} onClose={() => setSpriteOpen(false)} />
    </div>
  )
}
