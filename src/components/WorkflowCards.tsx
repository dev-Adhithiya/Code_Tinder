import type { ReactNode } from 'react'
import type { Workflow } from '../lib/types'

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="grid gap-3 md:grid-cols-3 md:gap-[14px]">
      <Card
        onClick={() => onPick('project')}
        className="bg-[linear-gradient(160deg,#8b5cf6_0%,#a855f7_42%,#f472d0_100%)] shadow-[0_18px_28px_-18px_rgba(124,58,237,0.85)]"
        icon={<FolderIcon />}
        iconClass="text-[#7c4dff]"
        title="New project"
        body="Describe an idea. Generation needs an LLM API key."
        action="Start building"
        actionClass="text-[#6d4dff]"
        art={<ProjectArt />}
      />
      <Card
        onClick={() => onPick('pr')}
        className="bg-[linear-gradient(160deg,#2dd4bf_0%,#22c3d6_46%,#3b9eff_100%)] shadow-[0_18px_28px_-18px_rgba(14,116,144,0.8)]"
        icon={<IssueIcon />}
        iconClass="text-[#0f9aa8]"
        title="Fix an issue"
        body="Connect GitHub, GitLab, or Bitbucket and pick a real issue."
        action="Connect repo"
        actionClass="text-[#0f8f9c]"
        art={<IssueArt />}
      />
      <Card
        onClick={() => onPick('code')}
        className="bg-[linear-gradient(160deg,#ffb14a_0%,#ff9a3c_48%,#ffc14d_100%)] shadow-[0_18px_28px_-18px_rgba(194,110,20,0.7)]"
        icon={<CodeIcon />}
        iconClass="text-[#f08a2a]"
        title="Explore code"
        body="Paste existing code. Run it on Sprite. Alternatives need an LLM API key."
        action="Paste code"
        actionClass="text-[#ef8a32]"
        art={<CodeArt />}
      />
    </div>
  )
}

function Card({
  onClick,
  className,
  icon,
  iconClass,
  title,
  body,
  action,
  actionClass,
  art,
}: {
  onClick: () => void
  className: string
  icon: ReactNode
  iconClass: string
  title: string
  body: string
  action: string
  actionClass: string
  art: ReactNode
}) {
  return (
    <button onClick={onClick} className={`group relative min-h-[228px] overflow-hidden rounded-[26px] p-5 text-left text-white transition duration-200 hover:-translate-y-1 hover:brightness-105 ${className}`}>
      {art}
      <span className={`relative z-10 grid h-11 w-11 place-items-center rounded-[14px] bg-white shadow-[0_6px_12px_-8px_rgba(40,30,80,0.45)] ${iconClass}`}>{icon}</span>
      <h3 className="relative z-10 mt-4 text-[22px] leading-none font-black">{title}</h3>
      <p className="relative z-10 mt-2 max-w-[210px] text-[13px] leading-[1.35] font-semibold text-white/95">{body}</p>
      <span className={`relative z-10 mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-extrabold ${actionClass}`}>
        {action}
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
          <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  )
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="M4 8.5V18a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18V10a1.5 1.5 0 0 0-1.5-1.5H12L10 6.5H5.5A1.5 1.5 0 0 0 4 8.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

function IssueIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="M8 7v10M8 7l-2.2 2.2M8 7l2.2 2.2M8 17l-2.2-2.2M8 17l2.2-2.2M16 7v10M16 7l-2.2 2.2M16 7l2.2 2.2M16 17l-2.2-2.2M16 17l2.2-2.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="m9 8-4 4 4 4M15 8l4 4-4 4M13 7l-2 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ProjectArt() {
  return (
    <svg viewBox="0 0 220 120" className="pointer-events-none absolute right-0 bottom-0 h-[118px] w-[210px]" aria-hidden>
      <path d="M78 118c8-18 22-28 40-28 8-16 24-26 44-24 10-14 28-18 44-10 8-8 18-10 28-6v68H78Z" fill="#ffd0ef" />
      <path d="M96 118c10-16 24-24 40-22 8-14 22-22 40-18 8-10 22-14 36-8 6-6 14-8 22-6v54H96Z" fill="#ffe7f6" />
      <path d="M118 118c12-14 28-18 42-14 8-10 22-14 36-8v22H118Z" fill="#fff7fc" />
      <circle cx="168" cy="46" r="2.2" fill="#fff" opacity="0.9" />
      <circle cx="186" cy="62" r="1.6" fill="#fff" opacity="0.8" />
      <path d="M176 34h3v3h3v3h-3v3h-3v-3h-3v-3h3z" fill="#fff" />
    </svg>
  )
}

function IssueArt() {
  return (
    <svg viewBox="0 0 220 120" className="pointer-events-none absolute right-0 bottom-0 h-[120px] w-[200px]" aria-hidden>
      <path d="M28 118 78 62l22 24 18-16 36 48H28Z" fill="#1d6fbf" />
      <path d="M78 62 92 82 78 78 66 86Z" fill="#f4fbff" />
      <path d="M96 118 148 38l52 80H96Z" fill="#1a5fad" />
      <path d="M148 38 168 70l-16-6-14 10Z" fill="#ffffff" />
      <path d="M70 118c10-10 22-12 34-6 8-8 20-10 32-4v10H70Z" fill="#7fd4f2" />
      <path d="M150 118c8-8 18-10 28-4v4h-28Z" fill="#9ae0f6" />
      <circle cx="176" cy="28" r="1.8" fill="#fff" />
      <circle cx="196" cy="48" r="1.4" fill="#fff" opacity="0.85" />
    </svg>
  )
}

function CodeArt() {
  return (
    <svg viewBox="0 0 200 140" className="pointer-events-none absolute right-0 bottom-0 h-[136px] w-[176px]" aria-hidden>
      <path d="M18 138c10-16 26-22 42-16 8-14 24-20 40-12 8-10 22-14 36-8 8-8 18-10 28-6v42H18Z" fill="#ffe7b0" />
      <path d="M36 138c12-14 28-16 42-8 10-12 26-14 40-6v14H36Z" fill="#fff6df" />
      <path d="M78 138c10-10 22-12 34-6v6H78Z" fill="#fffdf6" />
      <path d="M118 78c0 16-2 28-6 38h28c-4-10-6-22-6-38Z" fill="#fff4c8" opacity="0.95" />
      <path d="M124 86c0 12-1 22-4 30h16c-3-8-4-18-4-30Z" fill="#fff" />
      <path d="M132 18c8 10 12 24 12 40h-24c0-16 4-30 12-40Z" fill="#f7f8ff" />
      <path d="M132 18c-2-8 2-12 6-8 2 4 0 8-6 8Z" fill="#ff5d6c" />
      <rect x="126" y="36" width="12" height="12" rx="3" fill="#7ec8ff" />
      <rect x="129" y="39" width="6" height="6" rx="1" fill="#f4fbff" />
      <path d="M120 52 108 74h16Z" fill="#ff6b6b" />
      <path d="M144 52 156 74h-16Z" fill="#ff6b6b" />
      <path d="M124 58h16v8h-16Z" fill="#ff8a3d" />
    </svg>
  )
}
