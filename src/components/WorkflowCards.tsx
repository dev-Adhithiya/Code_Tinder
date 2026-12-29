import PixelIcon from './PixelIcon'
import type { Workflow } from '../lib/types'

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <button
        onClick={() => onPick('project')}
        className="group relative min-h-[292px] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#7d62ff] via-[#a45cff] to-[#ff7ab8] p-6 text-left text-white shadow-[0_24px_44px_-22px_rgba(123,92,245,0.9)] transition hover:-translate-y-1"
      >
        <CardClouds />
        <Sparkles />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet shadow-sm">
          <PixelIcon name="folder" size={22} />
        </span>
        <h3 className="mt-5 text-[26px] font-black">New project</h3>
        <p className="mt-1 max-w-[230px] text-sm leading-snug text-white/95">Describe an idea. Generation needs an LLM API key.</p>
        <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-violet">
          Start building <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('pr')}
        className="group relative min-h-[292px] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#27c9b4] via-[#2bb8c8] to-[#3a9aef] p-6 text-left text-white shadow-[0_24px_44px_-22px_rgba(36,121,184,0.85)] transition hover:-translate-y-1"
      >
        <Mountains />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[#1f8f9a] shadow-sm">
          <PixelIcon name="pr" size={22} />
        </span>
        <h3 className="mt-5 text-[26px] font-black">Fix an issue</h3>
        <p className="mt-1 max-w-[230px] text-sm leading-snug text-white/95">Connect GitHub, GitLab, or Bitbucket and pick a real issue.</p>
        <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[#1f8f9a]">
          Connect repo <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('code')}
        className="group relative min-h-[292px] overflow-hidden rounded-[30px] bg-gradient-to-br from-[#ffb14a] via-[#ff9a3d] to-[#ffc44a] p-6 text-left text-white shadow-[0_24px_44px_-22px_rgba(196,120,20,0.75)] transition hover:-translate-y-1"
      >
        <Rocket />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[#e07a28] shadow-sm">
          <PixelIcon name="code" size={22} />
        </span>
        <h3 className="mt-5 text-[26px] font-black">Explore code</h3>
        <p className="mt-1 max-w-[230px] text-sm leading-snug text-white/95">Paste existing code. Run it on Sprite. Alternatives need an LLM API key.</p>
        <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[#e07a28]">
          Paste code <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
    </div>
  )
}

function CardClouds() {
  return (
    <svg viewBox="0 0 210 100" className="pointer-events-none absolute right-[-10px] bottom-[-8px] h-32 w-56" aria-hidden>
      <ellipse cx="70" cy="70" rx="48" ry="24" fill="#ffc4e4" opacity="0.85" />
      <ellipse cx="124" cy="58" rx="56" ry="30" fill="#ffe6f4" />
      <ellipse cx="168" cy="74" rx="40" ry="22" fill="#ffffff" />
      <ellipse cx="108" cy="48" rx="30" ry="18" fill="#ffffff" />
      <ellipse cx="148" cy="46" rx="24" ry="15" fill="#fff7fc" />
    </svg>
  )
}

function Sparkles() {
  return (
    <svg viewBox="0 0 80 80" className="pointer-events-none absolute right-8 bottom-[5.2rem] h-16 w-16" aria-hidden>
      <path d="M18 8h4v9h9v4h-9v9h-4v-9H9v-4h9z" fill="white" opacity="0.95" />
      <path d="M50 28h3v6h6v3h-6v6h-3v-6h-6v-3h6z" fill="white" opacity="0.8" />
      <path d="M34 46h2v5h5v2h-5v5h-2v-5h-5v-2h5z" fill="white" opacity="0.85" />
    </svg>
  )
}

function Mountains() {
  return (
    <svg viewBox="0 0 190 100" className="pointer-events-none absolute right-0 bottom-0 h-28 w-48" aria-hidden>
      <path d="M18 98 78 34l28 32 18-16 48 48z" fill="#5eb6e8" />
      <path d="M78 34 96 58 78 54 62 60z" fill="#f7fdff" />
      <path d="M96 98 142 42l42 56z" fill="#8fd4f4" />
      <path d="M142 42 156 64 142 60 130 66z" fill="#ffffff" />
      <path d="M70 98 104 62l28 36z" fill="#d7f3ff" opacity="0.9" />
    </svg>
  )
}

function Rocket() {
  return (
    <svg viewBox="0 0 160 140" className="pointer-events-none absolute right-2 bottom-0 h-36 w-40" aria-hidden>
      <ellipse cx="78" cy="124" rx="52" ry="14" fill="#fff4d6" />
      <ellipse cx="118" cy="118" rx="30" ry="12" fill="#ffffff" />
      <ellipse cx="42" cy="120" rx="26" ry="11" fill="#ffffff" />
      <path d="M86 18c11 14 14 38 10 62H70c-4-24-1-48 10-62 2-4 4-4 6 0z" fill="#ffffff" />
      <path d="M78 20c2-10 8-10 10 0-2 8-8 8-10 0z" fill="#ff5d6c" />
      <circle cx="83" cy="48" r="7.5" fill="#7ec8ff" />
      <circle cx="83" cy="48" r="3.4" fill="#f4fbff" />
      <path d="M70 68 54 96h20z" fill="#ff6d78" />
      <path d="M96 68 112 96H92z" fill="#ff6d78" />
      <path d="M74 80h18l-3 16H77z" fill="#ff8a3d" />
      <path d="M78 88h10l-2 14h-6z" fill="#ffe08a" />
    </svg>
  )
}
