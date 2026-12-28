import { defaultStage, useStore } from '../../state/store'
import type { Session } from '../../lib/types'
import CodeBlock from '../../components/CodeBlock'
import { Button, Chip, SectionTitle } from '../../components/ui'

export default function Overview({ session }: { session: Session }) {
  const { go } = useStore()
  const ch = session.challenge
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="soft-card rounded-[28px] p-6">
        <SectionTitle eyebrow="CHALLENGE OVERVIEW" title={ch.title} />
        <p className="text-ink-soft">{ch.description}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Chip tone="sky">{ch.language}</Chip>
          <Chip tone="violet">{ch.entryPath === 'code' ? 'Started from existing code' : 'Started from an idea'}</Chip>
        </div>
        {ch.expectedBehaviour && <Block title="Expected behaviour">{ch.expectedBehaviour}</Block>}
        {ch.constraints && <Block title="Constraints">{ch.constraints}</Block>}
        {ch.examples.length > 0 && (
          <Block title="Examples">
            <div className="space-y-1.5">
              {ch.examples.map((e, i) => (
                <div key={i} className="rounded-xl bg-lav-100 px-3 py-2 font-mono text-sm">
                  {e.input} <span className="text-ink-faint">→</span> {e.output}
                </div>
              ))}
            </div>
          </Block>
        )}
        {ch.existingCode && (
          <Block title="Existing code">
            <CodeBlock code={ch.existingCode} size="sm" filename="original" />
          </Block>
        )}
      </div>
      <aside className="soft-card h-fit rounded-[28px] p-5">
        <h3 className="font-black">Session progress</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {session.rounds.map((r) => (
            <li key={r.index} className="flex justify-between rounded-xl bg-white/80 px-3 py-2">
              <span className="font-bold">Round {r.index + 1}</span>
              <span className="text-ink-soft">
                {Object.keys(r.decisions).length}/{r.candidateIds.length} decided · {Object.keys(r.reports).length} validated
              </span>
            </li>
          ))}
        </ul>
        <Button className="mt-4 w-full" icon="play" onClick={() => go({ name: 'session', sessionId: session.id, stage: defaultStage(session) })}>
          Continue session
        </Button>
      </aside>
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="mb-1.5 text-xs font-extrabold tracking-wider text-ink-faint uppercase">{title}</div>
      <div className="text-sm">{children}</div>
    </div>
  )
}
