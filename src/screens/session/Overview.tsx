import { useState } from 'react'
import { defaultStage, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import { api } from '../../api/client'
import { Button, Chip, ProviderBadge } from '../../components/ui'
import PixelIcon from '../../components/PixelIcon'

export default function Overview({ session }: { session: Session }) {
  const { go, dispatch, reload } = useStore()
  const ch = session.challenge
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(ch.title)
  const [description, setDescription] = useState(ch.description)
  const [error, setError] = useState('')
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
        {editing ? (
          <div className="space-y-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-2xl bg-white px-4 py-3 text-xl font-black outline-none focus:ring-2 focus:ring-violet" />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="w-full rounded-2xl bg-white px-4 py-3 outline-none focus:ring-2 focus:ring-violet" />
            <Button
              size="sm"
              onClick={async () => {
                if (!session.challengeId) return
                setError('')
                try {
                  await api.updateChallenge(session.challengeId, { title, description, language: ch.language })
                  await reload()
                  dispatch({ type: 'TOAST', toast: { kind: 'info', title: 'Challenge updated' } })
                  setEditing(false)
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Could not update this challenge')
                }
              }}
            >
              Save changes
            </Button>
            {error && <p className="text-sm font-bold text-pink-deep">{error}</p>}
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-black">{ch.title}</h2>
            <p className="mt-2 text-ink-soft">{ch.description}</p>
            <button className="mt-2 text-sm font-extrabold text-violet" onClick={() => setEditing(true)}>
              Edit challenge
            </button>
          </>
        )}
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
