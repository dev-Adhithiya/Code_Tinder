import { useEffect, useState, type ReactNode } from 'react'
import PixelIcon, { type IconName } from './PixelIcon'
import { defaultStage, latestRound, useStore } from '../state/store'
import type { Route } from '../lib/types'
import { useGenerationMode } from './ui'
import { ClickSparks, PixelBackdrop } from './PixelWorld'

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
      className={`sticky top-0 z-20 hidden h-screen shrink-0 flex-col lg:flex ${collapsed ? 'w-[108px] px-3 py-4' : 'w-[248px] px-4 py-4'}`}
    >
      <div
        className={`flex min-h-[calc(100vh-2rem)] w-full flex-col rounded-[28px] border border-white/50 bg-white/35 py-5 shadow-[0_18px_40px_-24px_rgba(91,61,216,0.22)] backdrop-blur-xl ${
          collapsed ? 'px-2' : 'px-3'
        }`}
      >
      <div className={`mb-6 flex items-center ${collapsed ? 'flex-col gap-3' : 'justify-between gap-2'}`}>
        <button onClick={() => go({ name: 'home' })} className={collapsed ? '' : 'px-2 text-left'} aria-label="Code Tinder home">
          {collapsed ? <PixelHeart px={2.6} /> : <Logo />}
        </button>
        <button
          type="button"
          onClick={toggle}
          className="grid h-8 w-8 place-items-center rounded-full bg-white/55 text-ink-soft hover:text-violet"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          <PixelIcon name="chevron" size={12} flip={!collapsed} />
        </button>
      </div>
      <nav className="flex w-full flex-col gap-1" aria-label="Main">
        {NAV.map((n) => {
          const on = current === n.name
          return (
            <button
              key={n.name}
              onClick={() => go({ name: n.name } as Route)}
              aria-current={on ? 'page' : undefined}
              title={n.label}
              aria-label={n.label}
              className={`hover-lift flex h-11 items-center rounded-2xl text-[15px] font-extrabold transition ${
                collapsed ? 'w-full justify-center px-0' : 'gap-3 px-4'
              } ${on ? 'bg-violet text-white shadow-[0_10px_18px_-10px_rgba(90,61,216,0.9)]' : 'text-ink-soft hover:bg-white/40 hover:text-ink'}`}
            >
              <PixelIcon name={n.icon} size={17} />
              {!collapsed && n.label}
            </button>
          )
        })}
      </nav>
      <div className="mt-auto flex w-full flex-col gap-2">
        {active && (
          <button
            onClick={() => go({ name: 'session', sessionId: active.id, stage: defaultStage(active) })}
            className={`flex w-full items-center rounded-2xl bg-white/35 text-left transition hover:-translate-y-0.5 ${collapsed ? 'justify-center p-2' : 'gap-3 p-3'}`}
            title={`${active.status === 'paused' ? 'Paused' : 'Resume'} #${active.number}`}
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun-soft text-sun-deep">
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
            {!collapsed && <PixelIcon name="chevron" size={10} className="text-ink-faint" />}
          </button>
        )}
        <button
          onClick={() => go({ name: 'settings' })}
          aria-current={settingsOn ? 'page' : undefined}
          title="Settings"
          aria-label="Settings"
          className={`hover-lift flex h-11 items-center rounded-2xl text-[15px] font-extrabold transition ${
            collapsed ? 'w-full justify-center px-0' : 'gap-3 px-4'
          } ${settingsOn ? 'bg-violet text-white shadow-[0_10px_18px_-10px_rgba(90,61,216,0.9)]' : 'text-ink-soft hover:bg-white/40 hover:text-ink'}`}
        >
          <PixelIcon name="gear" size={17} />
          {!collapsed && 'Settings'}
        </button>
      </div>
      </div>
    </aside>
  )
}

function TopBar() {
  const { state, go } = useStore()
  const generation = useGenerationMode()
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-white/55 px-4 py-3 backdrop-blur-md sm:px-6 lg:bg-transparent lg:px-8 lg:py-5 lg:backdrop-blur-none">
      <button onClick={() => go({ name: 'home' })} className="lg:hidden" aria-label="Home">
        <Logo compact />
      </button>
      <div className="ml-auto flex items-center gap-2">
        <span
          className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold shadow-sm sm:flex ${generation.mode === 'grok' ? 'bg-white/70 text-violet-deep' : 'bg-[#fff6dc]/90 text-sun-deep'}`}
          title={generation.mode === 'grok' ? 'Implementations are generated by the configured LLM.' : 'No LLM API key is configured. Project generation needs a key. Pasted code can still be stored.'}
        >
          <PixelIcon name={generation.mode === 'grok' ? 'sparkle' : 'flask'} size={10} /> {generation.mode === 'grok' ? generation.label : 'LLM REQUIRED'}
        </span>
        <button
          onClick={() => go({ name: 'profile' })}
          className="grid h-10 w-10 place-items-center rounded-full bg-white/55 font-black text-violet-deep shadow-[0_8px_16px_-10px_rgba(90,61,216,0.45)] backdrop-blur-md"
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
    <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-6 rounded-3xl border border-white/60 bg-white/40 p-1.5 shadow-[0_12px_30px_-10px_rgba(91,61,216,0.4)] backdrop-blur-xl lg:hidden" aria-label="Main">
      {[...NAV, { name: 'settings' as const, label: 'Settings', icon: 'gear' as const }].map((n) => {
        const on = n.name === 'settings' ? state.route.name === 'settings' : current === n.name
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
  return (
    <div className="relative flex min-h-screen">
      <PixelBackdrop />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-4 pb-36 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
      </div>
      <BottomNav />
      <Toasts />
      <ClickSparks />
    </div>
  )
}
