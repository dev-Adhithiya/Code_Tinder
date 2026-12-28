import { useEffect, type ReactNode } from 'react'
import PixelIcon, { type IconName } from './PixelIcon'
import Mascot from './Mascot'
import { defaultStage, latestRound, timeAgo, useStore } from '../state/store'
import type { Route } from '../lib/types'
import { service } from '../services/codeTinderService'

const NAV: { name: Route['name']; label: string; icon: IconName }[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'explore', label: 'Explore', icon: 'rocket' },
  { name: 'saved', label: 'Saved', icon: 'bookmark' },
  { name: 'history', label: 'History', icon: 'clock' },
  { name: 'insights', label: 'Insights', icon: 'chart' },
  { name: 'profile', label: 'Profile', icon: 'user' },
]

function activeNav(route: Route): Route['name'] {
  if (route.name === 'session') return 'history'
  if (route.name === 'compare') return 'saved'
  return route.name
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <PixelIcon name="heart" size={compact ? 28 : 38} className="text-pink drop-shadow-[0_4px_0_#c12456]" />
      <div className="font-pixel text-[26px] font-bold leading-[0.85] tracking-tight text-ink">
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
  const active = state.sessionOrder.map((id) => state.sessions[id]).find((s) => s?.status === 'active')
  return (
    <aside className="sticky top-0 hidden h-screen w-[244px] shrink-0 flex-col border-r border-white/60 bg-white/35 px-4 py-6 backdrop-blur-xl lg:flex">
      <button onClick={() => go({ name: 'home' })} className="mb-8 px-2 text-left" aria-label="Code Tinder home">
        <Logo />
      </button>
      <nav className="flex flex-col gap-1.5" aria-label="Main">
        {NAV.map((n) => {
          const on = current === n.name && state.route.name !== 'session'
          return (
            <button
              key={n.name}
              onClick={() => go({ name: n.name } as Route)}
              aria-current={on ? 'page' : undefined}
              className={`flex h-12 items-center gap-3.5 rounded-2xl px-4 text-[16px] font-extrabold transition ${
                on
                  ? 'btn-3d bg-gradient-to-b from-[#8f74ff] to-violet text-white [--btn-edge:#4a2fc2]'
                  : 'text-ink-soft hover:bg-white/70 hover:text-ink'
              }`}
            >
              <PixelIcon name={n.icon} size={19} />
              {n.label}
            </button>
          )
        })}
      </nav>
      <div className="mt-auto">
        <Mascot size={84} message={active ? 'Your session is waiting!' : 'Find your perfect match!'} bubble="top" className="mb-4" />
        {active && (
          <button
            onClick={() => go({ name: 'session', sessionId: active.id, stage: defaultStage(active) })}
            className="soft-card flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:-translate-y-0.5"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sun-soft text-sun-deep">
              <PixelIcon name="code" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-black">Session #{active.number}</span>
              <span className="block truncate text-xs text-ink-soft">
                Round {latestRound(active).index + 1} · {timeAgo(active.updatedAt)}
              </span>
            </span>
            <PixelIcon name="chevron" size={12} className="text-ink-faint" />
          </button>
        )}
      </div>
    </aside>
  )
}

function TopBar() {
  const { state, go } = useStore()
  const recent = Object.values(state.achievements).filter((d) => Date.now() - new Date(d).getTime() < 3600000).length
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8 lg:py-4">
      <button onClick={() => go({ name: 'home' })} className="lg:hidden" aria-label="Home">
        <Logo compact />
      </button>
      <div className="soft-card hidden h-12 flex-1 items-center gap-3 rounded-full px-5 md:flex md:max-w-[560px]">
        <PixelIcon name="sparkle" size={16} className="text-sun" />
        <span className="truncate text-[15px] font-bold text-ink-soft">Explore code. Find your match. Test your choice.</span>
      </div>
      <div className="ml-auto flex items-center gap-2.5">
        {service.mode === 'mock' && (
          <span
            className="hidden items-center gap-1.5 rounded-full border border-dashed border-sun-deep/50 bg-sun-soft px-3 py-1.5 font-pixel text-xs text-sun-deep sm:flex"
            title="Phase 1 frontend: AI generation, Sprite execution and learning are simulated with mock data."
          >
            <PixelIcon name="flask" size={11} /> MOCK DATA
            {import.meta.env.DEV && <span className="opacity-60">· dev</span>}
          </span>
        )}
        <button
          onClick={() => go({ name: 'profile' })}
          className="soft-card relative grid h-11 w-11 place-items-center rounded-full text-ink-soft hover:text-violet"
          aria-label={`Achievements${recent ? `, ${recent} new` : ''}`}
        >
          <PixelIcon name="bell" size={18} />
          {recent > 0 && (
            <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[11px] font-black text-white ring-2 ring-white">
              {recent}
            </span>
          )}
        </button>
        <button
          onClick={() => go({ name: 'profile' })}
          className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-peach to-pink font-pixel text-lg text-white ring-4 ring-white shadow-md"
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
    <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-6 rounded-3xl border border-white bg-white/90 p-1.5 shadow-[0_12px_30px_-10px_rgba(91,61,216,0.4)] backdrop-blur-xl lg:hidden" aria-label="Main">
      {NAV.map((n) => {
        const on = current === n.name && state.route.name !== 'session'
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
    const t = setTimeout(() => dispatch({ type: 'DISMISS', id: state.toasts[0].id }), 5200)
    return () => clearTimeout(t)
  }, [state.toasts, dispatch])
  return (
    <div className="pointer-events-none fixed right-4 bottom-24 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3 lg:bottom-6" aria-live="polite">
      {state.toasts.slice(0, 3).map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto animate-pop flex items-center gap-3 rounded-3xl border-2 p-3 pr-4 shadow-[0_18px_40px_-14px_rgba(43,36,82,0.5)] ${
            t.kind === 'achievement' ? 'border-sun bg-gradient-to-br from-[#fff8dd] to-white' : t.kind === 'warning' ? 'border-pink/40 bg-white' : 'border-white bg-white'
          }`}
        >
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.kind === 'achievement' ? 'bg-sun text-white' : 'bg-lav-100 text-violet'}`}>
            <PixelIcon name={t.kind === 'achievement' ? 'trophy' : t.kind === 'warning' ? 'warn' : 'sparkle'} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            {t.kind === 'achievement' && <div className="font-pixel text-xs text-sun-deep">ACHIEVEMENT UNLOCKED</div>}
            <div className="font-black">{t.title}</div>
            {t.body && <div className="text-xs text-ink-soft">{t.body}</div>}
          </div>
          <button onClick={() => dispatch({ type: 'DISMISS', id: t.id })} className="text-ink-faint hover:text-ink" aria-label="Dismiss">
            <PixelIcon name="x" size={10} />
          </button>
        </div>
      ))}
    </div>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-4 pb-28 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
      </div>
      <BottomNav />
      <Toasts />
    </div>
  )
}
