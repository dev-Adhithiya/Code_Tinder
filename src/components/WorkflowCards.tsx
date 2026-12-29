import PixelIcon from './PixelIcon'
import type { Workflow } from '../lib/types'

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <button
        onClick={() => onPick('project')}
        className="group relative min-h-[280px] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#8d6dff] via-[#b06bff] to-[#ff8ec8] p-6 text-left text-white shadow-[0_22px_40px_-22px_rgba(123,92,245,0.85)] transition hover:-translate-y-1"
      >
        <CardClouds />
        <Sparkles />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/90 text-violet">
          <PixelIcon name="folder" size={22} />
        </span>
        <h3 className="mt-5 text-2xl font-black">New project</h3>
        <p className="mt-1 max-w-[240px] text-sm text-white/90">Describe an idea. Generation needs an LLM API key.</p>
        <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-violet">
          Start building <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('pr')}
        className="group relative min-h-[280px] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2fd0b0] via-[#2fbfc8] to-[#3aa0ef] p-6 text-left text-white shadow-[0_22px_40px_-22px_rgba(36,121,184,0.8)] transition hover:-translate-y-1"
      >
        <Mountains />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/90 text-sky-deep">
          <PixelIcon name="pr" size={22} />
        </span>
        <h3 className="mt-5 text-2xl font-black">Fix an issue</h3>
        <p className="mt-1 max-w-[240px] text-sm text-white/90">Connect GitHub, GitLab, or Bitbucket and pick a real issue.</p>
        <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-sky-deep">
          Connect repo <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('code')}
        className="group relative min-h-[280px] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#ffb15a] via-[#ff9a4a] to-[#ffc44d] p-6 text-left text-white shadow-[0_22px_40px_-22px_rgba(168,116,10,0.7)] transition hover:-translate-y-1"
      >
        <Rocket />
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/90 text-[#d86a1d]">
          <PixelIcon name="code" size={22} />
        </span>
        <h3 className="mt-5 text-2xl font-black">Explore code</h3>
        <p className="mt-1 max-w-[240px] text-sm text-white/95">Paste existing code. Run it on Sprite. Alternatives need an LLM API key.</p>
        <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[#d86a1d]">
          Paste code <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
    </div>
  )
}

function CardClouds() {
  return (
    <svg viewBox="0 0 180 70" className="pointer-events-none absolute right-0 bottom-0 h-24 w-44" aria-hidden>
      <ellipse cx="70" cy="52" rx="40" ry="18" fill="white" opacity="0.55" />
      <ellipse cx="118" cy="46" rx="46" ry="22" fill="white" opacity="0.8" />
      <ellipse cx="150" cy="58" rx="34" ry="16" fill="#ffe6f4" opacity="0.9" />
    </svg>
  )
}

function Sparkles() {
  return (
    <svg viewBox="0 0 80 80" className="pointer-events-none absolute right-8 bottom-16 h-16 w-16" aria-hidden>
      <path d="M18 8h4v8h8v4h-8v8h-4v-8H10v-4h8z" fill="white" opacity="0.85" />
      <path d="M52 28h3v6h6v3h-6v6h-3v-6h-6v-3h6z" fill="white" opacity="0.7" />
    </svg>
  )
}

function Mountains() {
  return (
    <svg viewBox="0 0 180 80" className="pointer-events-none absolute right-0 bottom-0 h-28 w-48" aria-hidden>
      <path d="M20 78 62 28l24 28 18-16 36 38z" fill="#d7f4ff" opacity="0.55" />
      <path d="M48 78 96 22l28 34 22-18 34 40z" fill="#ffffff" opacity="0.88" />
      <path d="M96 22 108 38l-8 4z" fill="#e7fbff" />
    </svg>
  )
}

function Rocket() {
  return (
    <svg viewBox="0 0 160 110" className="pointer-events-none absolute right-2 bottom-0 h-32 w-40" aria-hidden>
      <ellipse cx="78" cy="96" rx="48" ry="12" fill="white" opacity="0.75" />
      <ellipse cx="118" cy="90" rx="28" ry="10" fill="#fff4d8" opacity="0.9" />
      <path d="M92 18c10 14 12 34 8 52H76c-4-18-2-38 8-52 2-4 6-4 8 0z" fill="white" />
      <circle cx="88" cy="42" r="6" fill="#7ec8ff" />
      <path d="M76 58 64 78h14z" fill="#ffd0a8" />
      <path d="M100 58 112 78H98z" fill="#ffd0a8" />
      <path d="M80 70h16l-4 16H84z" fill="#ff8a3d" />
      <path d="M84 78h8l-2 10h-4z" fill="#ffe08a" />
    </svg>
  )
}
