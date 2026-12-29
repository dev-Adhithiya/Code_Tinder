import PixelIcon from './PixelIcon'
import { ProviderBadge } from './ui'
import type { Workflow } from '../lib/types'

export default function WorkflowCards({ onPick }: { onPick: (w: Workflow) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <button
        onClick={() => onPick('project')}
        className="group relative flex min-h-[168px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-br from-[#9d84ff] to-[#ff7aa2] p-4 text-left text-white shadow-[0_20px_44px_-22px_rgba(123,92,245,0.8)] transition hover:-translate-y-1 md:min-h-[220px] md:p-5"
      >
        <span className="pixel-corners grid h-12 w-12 place-items-center bg-white/20">
          <PixelIcon name="folder" size={22} />
        </span>
        <h3 className="mt-4 text-xl font-black leading-tight">Start a new project</h3>
        <p className="mt-1 flex-1 text-sm text-white/90">Describe an idea. Swipe through starter projects. Export the winner.</p>
        <span className="mt-4 inline-flex items-center gap-2 font-pixel text-sm">
          START BUILDING <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
      <button
        onClick={() => onPick('pr')}
        className="group relative flex min-h-[168px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3fcf98] to-[#5fb4f2] p-4 text-left text-white shadow-[0_20px_44px_-22px_rgba(36,121,184,0.8)] transition hover:-translate-y-1 md:min-h-[220px] md:p-5"
      >
        <span className="pixel-corners grid h-12 w-12 place-items-center bg-white/20">
          <PixelIcon name="pr" size={22} />
        </span>
        <h3 className="mt-4 text-xl font-black leading-tight">Find an issue</h3>
        <p className="mt-1 flex-1 text-sm text-white/90">Load a repository, pick an issue, swipe through fixes, open a PR or MR.</p>
        <span className="mt-4 flex items-center gap-3">
          <span className="inline-flex items-center gap-2 font-pixel text-sm">
            OPEN A PR <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
          </span>
          <span className="ml-auto flex gap-1.5">
            <ProviderBadge provider="github" size={22} />
            <ProviderBadge provider="gitlab" size={22} />
            <ProviderBadge provider="bitbucket" size={22} />
          </span>
        </span>
      </button>
      <button
        onClick={() => onPick('code')}
        className="group relative flex min-h-[168px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-br from-[#ffa173] to-[#ffc93d] p-4 text-left text-white shadow-[0_20px_44px_-22px_rgba(168,116,10,0.7)] transition hover:-translate-y-1 md:min-h-[220px] md:p-5"
      >
        <span className="pixel-corners grid h-12 w-12 place-items-center bg-white/20">
          <PixelIcon name="code" size={22} />
        </span>
        <h3 className="mt-4 text-xl font-black leading-tight">Explore code</h3>
        <p className="mt-1 flex-1 text-sm text-white/95">Paste existing code. Keep your original. Swipe alternative implementations beside it.</p>
        <span className="mt-4 inline-flex items-center gap-2 font-pixel text-sm">
          PASTE CODE <PixelIcon name="chevron" size={10} className="transition group-hover:translate-x-1" />
        </span>
      </button>
    </div>
  )
}
