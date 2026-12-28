// MOCK previews: hand-built renders of what each simulated candidate's UI looks like.
// A real backend would provide a sandboxed screenshot or live iframe instead.
import { useState, type ReactNode } from 'react'
import type { Candidate } from '../lib/types'
import PixelIcon from './PixelIcon'

interface PreviewDef {
  url: string
  render: () => ReactNode
  /** Optional "before" state, used for PR fixes that change existing UI. */
  before?: () => ReactNode
}

/* ---------- Landing page starters ---------- */
const Feature = ({ dot, label }: { dot: string; label: string }) => (
  <div className="flex flex-1 flex-col items-center gap-1 rounded-lg bg-white/70 p-2">
    <span className="h-3 w-3 rounded-full" style={{ background: dot }} />
    <span className="text-[8px] font-semibold">{label}</span>
  </div>
)

function LandingSingle() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-amber-50 px-4 text-center text-stone-900">
      <div className="text-[18px] leading-tight font-bold">Build streaks that stick.</div>
      <div className="mt-1 text-[9px] text-stone-500">Tiny daily habits, one satisfying tap at a time.</div>
      <span className="mt-3 rounded-full bg-stone-900 px-3 py-1 text-[9px] font-semibold text-white">Start your streak</span>
      <div className="mt-4 flex w-full max-w-[260px] gap-2">
        <Feature dot="#f59e0b" label="Tap to track" />
        <Feature dot="#10b981" label="Reminders" />
        <Feature dot="#6366f1" label="Stats" />
      </div>
    </div>
  )
}

function LandingKit({ labelled = false }: { labelled?: boolean }) {
  return (
    <div className="flex h-full items-center gap-4 bg-white px-5 text-slate-900">
      <div className="flex-1">
        <div className="text-[17px] leading-tight font-extrabold">Build streaks that stick.</div>
        <div className="mt-3 flex items-center gap-1.5">
          <span className="rounded-md bg-indigo-600 px-2.5 py-1 text-[9px] font-semibold text-white">Start free</span>
          {['▶', '◔'].map((g, i) => (
            <span key={i} className="flex flex-col items-center">
              <span className="grid h-5 w-5 place-items-center rounded-md border border-slate-200 text-[8px]">{g}</span>
              {labelled && <span className="mt-0.5 text-[6px] text-slate-500">{i ? 'Reminders' : 'Demo'}</span>}
            </span>
          ))}
        </div>
      </div>
      <div className="h-[80%] w-[28%] rounded-[14px] border-4 border-slate-800 bg-gradient-to-b from-indigo-100 to-indigo-300">
        <div className="mx-auto mt-2 h-1 w-6 rounded bg-slate-800" />
        <div className="mx-2 mt-3 space-y-1">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-2 rounded bg-white/80" />
          ))}
        </div>
      </div>
    </div>
  )
}

function LandingHtml() {
  return (
    <div className="flex h-full flex-col justify-center bg-[#fbfaf7] px-6 font-serif text-[#222]">
      <div className="text-[18px] leading-tight">Build streaks that stick.</div>
      <div className="mt-1 text-[9px] text-[#666]">Tiny daily habits, one tap at a time.</div>
      <span className="mt-2 text-[9px] underline">Start your streak →</span>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {['Tap to track', 'Gentle reminders', 'Streak stats'].map((t) => (
          <div key={t} className="border border-[#ddd] p-1.5 text-[8px]">
            {t}
          </div>
        ))}
      </div>
    </div>
  )
}

function LandingMotion() {
  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-fuchsia-500 via-violet-600 to-indigo-700 text-center text-white">
      <span className="absolute top-3 left-6 h-8 w-8 animate-float rounded-full bg-white/20 blur-sm" />
      <span className="absolute right-8 bottom-4 h-10 w-10 animate-float rounded-full bg-pink-300/30 blur-sm [animation-delay:1s]" />
      <div className="animate-bob text-[19px] leading-tight font-black">Build streaks that stick.</div>
      <span className="mt-3 rounded-full bg-white px-3 py-1 text-[9px] font-bold text-violet-700 shadow-[0_0_20px_rgba(255,255,255,0.6)]">Start your streak</span>
    </div>
  )
}

function LandingThemed() {
  return (
    <div className="grid h-full grid-cols-2">
      {[
        ['#fffaf0', '#1c1917', '#b45309', 'Light'],
        ['#1c1917', '#fafaf9', '#fbbf24', 'Dark'],
      ].map(([bg, ink, accent, label]) => (
        <div key={label} className="flex flex-col justify-center px-4" style={{ background: bg, color: ink }}>
          <span className="mb-1 text-[7px] font-bold uppercase opacity-50">{label}</span>
          <div className="text-[13px] leading-tight font-bold">Build streaks that stick.</div>
          <span className="mt-2 w-fit rounded px-2 py-0.5 text-[8px] font-semibold" style={{ background: accent, color: bg }}>
            Start free
          </span>
        </div>
      ))}
    </div>
  )
}

/* ---------- Dashboard starters ---------- */
function Dashboard({ labelled }: { labelled: boolean }) {
  return (
    <div className="h-full bg-slate-50 p-3 text-slate-800">
      <div className="flex gap-1.5">
        {['Filter', 'Export', 'Share'].map((l) => (
          <span key={l} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[8px]">
            ▤{labelled ? ` ${l}` : ''}
          </span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {['12.4k', '3.1%', '$8.2k'].map((v) => (
          <div key={v} className="rounded bg-white p-1.5 text-[11px] font-bold shadow-sm">
            {v}
          </div>
        ))}
      </div>
      <div className="mt-2 space-y-1">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-2.5 rounded bg-white" />
        ))}
      </div>
    </div>
  )
}

/* ---------- Cart (PR #142) ---------- */
function Cart({ qty, total, highlight, extra }: { qty: string; total: string; highlight?: 'input' | 'total'; extra?: ReactNode }) {
  const ring = 'outline-2 outline-dashed outline-offset-2 outline-violet'
  return (
    <div className="flex h-full items-center justify-center bg-stone-100 p-3">
      <div className="w-full max-w-[260px] rounded-xl bg-white p-3 text-[10px] text-stone-800 shadow">
        <div className="mb-2 text-[11px] font-bold">Your cart</div>
        <div className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-md bg-amber-200" />
          <span className="flex-1">
            <span className="block font-semibold">Ceramic mug</span>
            <span className="text-stone-500">$12.50</span>
          </span>
          <span className={`relative grid h-6 w-10 place-items-center rounded border border-stone-300 font-mono ${highlight === 'input' ? ring : ''}`}>
            {qty || <span className="h-3 w-px animate-blink bg-stone-800" />}
          </span>
        </div>
        {extra}
        <div className={`mt-2 flex justify-between border-t border-stone-200 pt-2 font-bold ${highlight === 'total' ? ring : ''}`}>
          <span>Total</span>
          <span>{total}</span>
        </div>
        <div className="mt-2 rounded-md bg-stone-900 py-1 text-center font-semibold text-white">Checkout</div>
      </div>
    </div>
  )
}
const cartBefore = () => <Cart qty="" total="$NaN" />

function DiscountForm() {
  return (
    <div className="flex h-full items-center justify-center bg-stone-100 p-3">
      <div className="flex w-full max-w-[240px] gap-1.5 rounded-xl bg-white p-3 text-[10px] shadow">
        <span className="flex-1 rounded border border-stone-300 px-2 py-1 text-stone-400">Discount code</span>
        <span className="rounded bg-stone-300 px-2 py-1 font-semibold text-white outline-2 outline-offset-2 outline-violet outline-dashed">Apply</span>
      </div>
    </div>
  )
}

export const PREVIEWS: Record<string, PreviewDef> = {
  'ld-single': { url: 'streaky.app', render: () => <LandingSingle /> },
  'ld-kit': { url: 'streaky.app', render: () => <LandingKit /> },
  'ld-html': { url: 'streaky.app', render: () => <LandingHtml /> },
  'ld-motion': { url: 'streaky.app', render: () => <LandingMotion /> },
  'ld-kit-a11y': { url: 'streaky.app', render: () => <LandingKit labelled /> },
  'ld-kit-theme': { url: 'streaky.app', render: () => <LandingThemed /> },
  'db-icons': { url: 'dash.local', render: () => <Dashboard labelled={false} /> },
  'db-table': { url: 'dash.local', render: () => <Dashboard labelled /> },
  'cn-zod': {
    url: 'shop.acme.dev/cart',
    before: cartBefore,
    render: () => <Cart qty="2" total="$25.00" highlight="input" extra={<div className="mt-1 text-right text-[8px] text-rose-600">Whole numbers only</div>} />,
  },
  'cn-controlled': {
    url: 'shop.acme.dev/cart',
    before: cartBefore,
    render: () => <Cart qty="2" total="$25.00" highlight="input" extra={<div className="mt-1 text-right text-[8px] text-stone-500">123 numeric keypad on mobile</div>} />,
  },
  'dc-submit': { url: 'shop.acme.dev/checkout', render: () => <DiscountForm /> },
}

export const hasPreview = (c: Candidate) => !!PREVIEWS[c.mockKey]

/** Browser-framed preview slot. Always renders: shows a placeholder for logic-only changes. */
export default function PreviewFrame({ candidate, height = 220, devices = false, className = '' }: { candidate: Candidate; height?: number; devices?: boolean; className?: string }) {
  const def = PREVIEWS[candidate.mockKey]
  const [view, setView] = useState<'after' | 'before'>('after')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  return (
    <div className={`overflow-hidden rounded-2xl border-2 border-white bg-white shadow-[0_14px_30px_-18px_rgba(91,61,216,0.6)] ${className}`}>
      <div className="flex items-center gap-2 bg-lav-100 px-3 py-2">
        <span className="flex gap-1">
          <span className="h-2 w-2 bg-[#ff6b81]" />
          <span className="h-2 w-2 bg-[#ffc94d]" />
          <span className="h-2 w-2 bg-[#4fd69c]" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-white/80 px-2 py-0.5 font-mono text-[10px] text-ink-faint">{def ? def.url : 'no visual change'}</span>
        {def?.before && (
          <span className="flex rounded-md bg-white/70 p-0.5 text-[10px] font-extrabold">
            {(['before', 'after'] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`rounded px-1.5 py-0.5 capitalize ${view === v ? 'bg-ink text-white' : 'text-ink-soft'}`}>
                {v}
              </button>
            ))}
          </span>
        )}
        {devices && def && (
          <span className="flex rounded-md bg-white/70 p-0.5 text-[10px] font-extrabold">
            {(['desktop', 'mobile'] as const).map((v) => (
              <button key={v} onClick={() => setDevice(v)} className={`rounded px-1.5 py-0.5 capitalize ${device === v ? 'bg-ink text-white' : 'text-ink-soft'}`}>
                {v}
              </button>
            ))}
          </span>
        )}
      </div>
      <div className="relative grid place-items-center bg-[repeating-conic-gradient(#f4f1ff_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]" style={{ height }}>
        {def ? (
          <div className="h-full overflow-hidden bg-white transition-all" style={{ width: device === 'mobile' ? Math.min(240, height * 0.62) : '100%' }}>
            {view === 'before' && def.before ? def.before() : def.render()}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 text-center">
            <span className="pixel-corners grid h-10 w-10 place-items-center bg-lav-100 text-violet">
              <PixelIcon name="code" size={18} />
            </span>
            <span className="text-sm font-black text-ink">Logic-only change</span>
            <span className="text-xs text-ink-faint">Nothing looks different on screen. Check the code tab.</span>
          </div>
        )}
        {def && view === 'before' && <span className="pixel-corners absolute top-2 left-2 bg-pink px-2 py-0.5 font-pixel text-[10px] text-white">BEFORE</span>}
        {def?.before && view === 'after' && <span className="pixel-corners absolute top-2 left-2 bg-mint px-2 py-0.5 font-pixel text-[10px] text-white">AFTER</span>}
      </div>
    </div>
  )
}
