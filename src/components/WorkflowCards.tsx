import PixelIcon from './PixelIcon'
import { ProviderBadge } from './ui'
import type { Workflow } from '../lib/types'

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <button
        onClick={() => onPick('project')}
        className="group relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#9d84ff] to-[#ff7aa2] p-6 text-left text-white shadow-[0_24px_50px_-24px_rgba(123,92,245,0.8)] transition hover:-translate-y-1"
      >
        <Blocks />
        <span className="pixel-corners grid h-14 w-14 place-items-center bg-white/20">
          <PixelIcon name="folder" size={26} />
        </span>
        <h3 className="mt-5 text-2xl font-black">New project</h3>
        <p className="mt-1 max-w-[260px] text-white/85">Describe an idea. Swipe through starter projects. Export the winner.</p>
        <span className="mt-6 inline-flex items-center gap-2 font-pixel text-sm">
          START BUILDING <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('pr')}
        className="group relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#3fcf98] to-[#5fb4f2] p-6 text-left text-white shadow-[0_24px_50px_-24px_rgba(36,121,184,0.8)] transition hover:-translate-y-1"
      >
        <Blocks />
        <span className="pixel-corners grid h-14 w-14 place-items-center bg-white/20">
          <PixelIcon name="pr" size={26} />
        </span>
        <h3 className="mt-5 text-2xl font-black">Fix an issue</h3>
        <p className="mt-1 max-w-[260px] text-white/85">Import a repo, pick an issue, swipe through fixes, open a PR / MR.</p>
        <span className="mt-6 flex items-center gap-3">
          <span className="inline-flex items-center gap-2 font-pixel text-sm">
            OPEN A PR <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
          </span>
          <span className="ml-auto flex gap-1.5">
            <ProviderBadge provider="github" size={24} />
            <ProviderBadge provider="gitlab" size={24} />
            <ProviderBadge provider="bitbucket" size={24} />
          </span>
        </span>
      </button>
      <button
        onClick={() => onPick('code')}
        className="group relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#ffa173] to-[#ffc93d] p-6 text-left text-white shadow-[0_24px_50px_-24px_rgba(168,116,10,0.7)] transition hover:-translate-y-1"
      >
        <Blocks />
        <span className="pixel-corners grid h-14 w-14 place-items-center bg-white/20">
          <PixelIcon name="code" size={26} />
        </span>
        <h3 className="mt-5 text-2xl font-black">Explore code</h3>
        <p className="mt-1 max-w-[260px] text-white/90">Paste existing code. Keep your original. Swipe alternative implementations beside it.</p>
        <span className="mt-6 inline-flex items-center gap-2 font-pixel text-sm">
          PASTE CODE <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
    </div>
  )
}

function Blocks() {
  return (
    <svg viewBox="0 0 6 6" className="pointer-events-none absolute -top-2 -right-2 h-32 w-32 opacity-25" shapeRendering="crispEdges" aria-hidden>
      <path d="M3 0h3v1h-3zM2 1h4v1h-4zM4 2h2v1h-2zM5 3h1v1h-1zM1 0h1v1h-1z" fill="white" />
    </svg>
  )
}
