import { defaultStage, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import { Button, Chip, ProviderBadge } from '../../components/ui'
import PixelIcon from '../../components/PixelIcon'

export default function Overview({ session }: { session: Session }) {
  const { go } = useStore()
  const ch = session.challenge
  return (
    <div className="mx-auto max-w-2xl">
      <div className="soft-card rounded-[28px] p-6">
        {ch.repo && (
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-ink-soft">
            <ProviderBadge provider={ch.repo.provider} size={22} /> {ch.repo.fullName}
            <span className="ml-auto flex items-center gap-1 text-mint-deep">
              <PixelIcon name="issue" size={12} /> #{ch.issue?.number}
            </span>
          </div>
        )}
        <h2 className="text-2xl font-black">{ch.title}</h2>
        <p className="mt-2 text-ink-soft">{ch.description}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {ch.stack && <Chip tone="violet">{ch.stack}</Chip>}
          {ch.issue?.labels.map((l) => (
            <Chip key={l}>{l}</Chip>
          ))}
        </div>
        {ch.constraints && (
          <p className="mt-4 text-sm">
            <b>Must:</b> <span className="text-ink-soft">{ch.constraints}</span>
          </p>
        )}
        <Button className="mt-6" icon="play" onClick={() => go({ name: 'session', sessionId: session.id, stage: defaultStage(session) })}>
          Continue
        </Button>
      </div>
    </div>
  )
}
