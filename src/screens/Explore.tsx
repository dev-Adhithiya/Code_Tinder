import { useState } from 'react'
import { useStore } from '../state/store'
import { matchProjectScenario, service } from '../services/codeTinderService'
import { SCENARIO_META } from '../mock/scenarios'
import { PROVIDERS, REPOS, type MockRepo } from '../mock/repos'
import type { Challenge, Language, Provider, Workflow } from '../lib/types'
import { api } from '../api/client'
import { Button, Chip, GenerationTag, ProviderBadge, SimulatedTag } from '../components/ui'
import PixelIcon from '../components/PixelIcon'
import WorkflowCards from '../components/WorkflowCards'
import { MascotScene } from '../components/PixelWorld'

export default function Explore({ workflow }: { workflow?: Workflow }) {
  const { go } = useStore()
  if (!workflow)
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <MascotScene height={180} size={120} walkRange={220} />
        <WorkflowCards onPick={(w) => go({ name: 'explore', workflow: w })} />
      </div>
    )
  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => go({ name: 'explore' })} className="mb-4 flex items-center gap-2 text-sm font-extrabold text-ink-soft hover:text-ink">
        <PixelIcon name="chevron" size={10} flip /> Back
      </button>
      <MascotScene
        height={170}
        size={112}
        walkRange={200}
        className="mb-5"
        topics={
          workflow === 'project'
            ? [{ label: 'What should I write?', answer: 'Just describe it like you would to a friend: what it is and who it is for. One sentence is plenty.' }]
            : workflow === 'code'
              ? [{ label: 'What should I paste?', answer: 'Paste the code you want to explore. I will store it and line up alternative implementations beside it.' }]
              : [{ label: 'Which issue should I pick?', answer: 'Pick a bug with clear steps to reproduce. I will line up a few different fixes for you to swipe on.' }]
        }
      />
      {workflow === 'project' ? <ProjectForm /> : workflow === 'code' ? <CodeForm /> : <PrWizard />}
    </div>
  )
}

function useCreate() {
  const { dispatch } = useStore()
  return async (challenge: Challenge) => {
    const created = await api.createChallenge(challenge)
    const session = await api.createSession(created.id)
    dispatch({ type: 'CREATE_SESSION', session })
  }
}

const TEMPLATES = ['Landing page for a habit tracker app', 'Analytics dashboard', 'Todo app with tags', 'Personal portfolio']
const STACKS = ['React', 'Next.js', 'Vue', 'Svelte', 'HTML']
const LANGUAGES: Language[] = ['typescript', 'javascript', 'python', 'go', 'java', 'rust']

function ProjectForm() {
  const create = useCreate()
  const [text, setText] = useState('')
  const [stack, setStack] = useState('React')
  const [language, setLanguage] = useState<Language>('typescript')
  const [busy, setBusy] = useState(false)
  const ok = text.trim().length >= 6
  const { scenario, matches } = matchProjectScenario(text)

  const submit = async () => {
    if (!ok || busy) return
    setBusy(true)
    const meta = SCENARIO_META[scenario]
    try {
    await create({
      kind: 'project',
      title: matches ? meta.title : text.trim().slice(0, 80),
      description: matches ? meta.description : text.trim(),
      language,
      stack,
      examples: [],
      constraints: meta.constraints,
      expectedBehaviour: meta.expected,
      scenario,
      matchesScenario: matches,
    })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="pixel-corners grid h-11 w-11 place-items-center bg-gradient-to-br from-[#9d84ff] to-[#ff7aa2] text-white">
          <PixelIcon name="folder" size={20} />
        </span>
        <h1 className="text-2xl font-black">What do you want to build?</h1>
      </div>
      <textarea
        autoFocus
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && submit()}
        placeholder="A landing page for a habit tracker app…"
        className="mt-5 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-lg outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button key={t} onClick={() => setText(t)} className="rounded-full bg-white/70 px-3 py-1.5 text-sm font-bold text-ink-soft hover:bg-white hover:text-ink">
            {t}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            aria-pressed={language === lang}
            className={`pixel-corners px-3.5 py-2 text-sm font-extrabold transition ${language === lang ? 'bg-violet text-white' : 'bg-white/70 text-ink-soft hover:text-ink'}`}
          >
            {lang}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STACKS.map((s) => (
          <button
            key={s}
            onClick={() => setStack(s)}
            aria-pressed={stack === s}
            className={`pixel-corners px-3.5 py-2 text-sm font-extrabold transition ${stack === s ? 'bg-ink text-white' : 'bg-white/70 text-ink-soft hover:text-ink'}`}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? 'Saving…' : 'Generate starters'}
        </Button>
        <GenerationTag grok="Grok bots will write the starters" fixture={ok && !matches ? 'Fixture: demo landing-page starters' : 'Development fixtures'} />
      </div>
    </div>
  )
}

function PrWizard() {
  const { state, dispatch } = useStore()
  const create = useCreate()
  const connected = Object.keys(state.settings.connected) as Provider[]
  const [step, setStep] = useState(connected.length ? 1 : 0)
  const [connecting, setConnecting] = useState<Provider | null>(null)
  const [repo, setRepo] = useState<MockRepo | null>(null)
  const [q, setQ] = useState('')

  const connect = async (p: Provider) => {
    setConnecting(p)
    const { account } = await service.connectProvider(p)
    dispatch({ type: 'SETTINGS', settings: { connected: { ...state.settings.connected, [p]: account } } })
    setConnecting(null)
    setStep(1)
  }

  const repos = REPOS.filter((r) => connected.includes(r.provider) && r.fullName.includes(q.toLowerCase()))
  const steps = ['Connect', 'Repository', 'Issue']

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            disabled={i > step || (i === 2 && !repo)}
            onClick={() => setStep(i)}
            className={`pixel-corners flex items-center gap-2 px-3 py-1.5 text-sm font-extrabold ${i === step ? 'bg-ink text-white' : i < step ? 'bg-mint-soft text-mint-deep' : 'bg-white/60 text-ink-faint'}`}
          >
            {i < step ? <PixelIcon name="check" size={10} /> : <span className="font-pixel">{i + 1}</span>}
            {s}
          </button>
        ))}
      </div>

      {step === 0 && (
        <>
          <h1 className="text-2xl font-black">Where does your code live?</h1>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {PROVIDERS.map((p) => {
              const acc = state.settings.connected[p.id]
              return (
                <button
                  key={p.id}
                  onClick={() => (acc ? setStep(1) : connect(p.id))}
                  disabled={!!connecting}
                  className="flex flex-col items-center gap-3 rounded-3xl bg-white/80 p-5 transition hover:-translate-y-0.5 hover:bg-white disabled:opacity-60"
                >
                  <ProviderBadge provider={p.id} size={48} />
                  <span className="font-black">{p.name}</span>
                  <span className="text-xs font-bold text-ink-faint">{connecting === p.id ? 'Connecting…' : acc ? `Connected · ${acc}` : 'Connect'}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-5">
            <SimulatedTag label="Simulated connection — no real OAuth" />
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-black">Pick a repository</h1>
            <button onClick={() => setStep(0)} className="text-sm font-extrabold text-violet">
              + Connect another
            </button>
          </div>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search repositories"
            aria-label="Search repositories"
            className="mt-4 w-full rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
          />
          <div className="mt-3 space-y-2">
            {repos.map((r) => (
              <button
                key={r.fullName}
                onClick={() => {
                  setRepo(r)
                  setStep(2)
                }}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/70 p-3.5 text-left transition hover:bg-white"
              >
                <ProviderBadge provider={r.provider} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-black">{r.fullName}</span>
                  <span className="text-xs text-ink-faint">
                    {r.language} · {r.issues.length} open issues
                  </span>
                </span>
                <PixelIcon name="chevron" size={10} className="text-ink-faint" />
              </button>
            ))}
            {!repos.length && <p className="py-6 text-center text-sm text-ink-faint">No repositories found.</p>}
          </div>
        </>
      )}

      {step === 2 && repo && (
        <>
          <div className="flex items-center gap-2 text-sm font-bold text-ink-soft">
            <ProviderBadge provider={repo.provider} size={20} /> {repo.fullName}
          </div>
          <h1 className="mt-1 text-2xl font-black">Which issue should we fix?</h1>
          <div className="mt-4 space-y-2">
            {repo.issues.map((iss) => {
              const ready = !!iss.scenario
              return (
                <button
                  key={iss.number}
                  disabled={!ready}
                  onClick={() => {
                    const meta = SCENARIO_META[iss.scenario!]
                    void create({
                      kind: 'pr',
                      title: iss.title,
                      description: iss.body,
                      language: repo.language.toLowerCase().includes('python') ? 'python' : 'typescript',
                      repo: { provider: repo.provider, fullName: repo.fullName, defaultBranch: repo.defaultBranch, language: repo.language },
                      issue: { number: iss.number, title: iss.title, body: iss.body, labels: iss.labels },
                      examples: [],
                      constraints: meta.constraints,
                      expectedBehaviour: meta.expected,
                      scenario: iss.scenario!,
                      matchesScenario: true,
                    })
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white/70 p-3.5 text-left transition enabled:hover:bg-white disabled:opacity-50"
                >
                  <PixelIcon name="issue" size={18} className={ready ? 'text-mint-deep' : 'text-ink-faint'} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-black">
                      <span className="text-ink-faint">#{iss.number}</span> {iss.title}
                    </span>
                    <span className="mt-1 flex gap-1.5">
                      {iss.labels.map((l) => (
                        <Chip key={l} className="!py-0.5">
                          {l}
                        </Chip>
                      ))}
                    </span>
                  </span>
                  {ready ? (
                    <span className="pixel-corners bg-violet px-2.5 py-1.5 font-pixel text-xs text-white">FIX IT</span>
                  ) : (
                    <span className="text-xs font-bold text-ink-faint">Not in demo</span>
                  )}
                </button>
              )
            })}
            {!repo.issues.length && <p className="py-6 text-center text-sm text-ink-faint">No open issues. Try acme/checkout-web.</p>}
          </div>
        </>
      )}
    </div>
  )
}

function CodeForm() {
  const create = useCreate()
  const [description, setDescription] = useState('')
  const [code, setCode] = useState('')
  const [filename, setFilename] = useState('main.ts')
  const [language, setLanguage] = useState<Language>('typescript')
  const [busy, setBusy] = useState(false)
  const ok = description.trim().length >= 6 && code.trim().length >= 8

  const submit = async () => {
    if (!ok || busy) return
    setBusy(true)
    try {
      await create({
        kind: 'code',
        title: description.trim().slice(0, 80),
        description: description.trim(),
        language,
        sourceCode: code,
        sourceFilename: filename.trim() || 'submitted.txt',
        examples: [],
        scenario: 'landing',
        matchesScenario: false,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="pixel-corners grid h-11 w-11 place-items-center bg-gradient-to-br from-[#ffa173] to-[#ffc93d] text-white">
          <PixelIcon name="code" size={20} />
        </span>
        <h1 className="text-2xl font-black">What code should we explore?</h1>
      </div>
      <textarea
        autoFocus
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What is this code trying to do?"
        className="mt-5 w-full resize-none rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 text-lg outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <textarea
        rows={10}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Paste the implementation here"
        className="mt-3 w-full resize-y rounded-2xl border-2 border-transparent bg-white/90 px-4 py-3.5 font-mono text-sm outline-none placeholder:text-ink-faint focus:border-violet"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          aria-label="Filename"
          className="rounded-2xl bg-white/90 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-violet"
        />
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            aria-pressed={language === lang}
            className={`pixel-corners px-3.5 py-2 text-sm font-extrabold transition ${language === lang ? 'bg-ink text-white' : 'bg-white/70 text-ink-soft hover:text-ink'}`}
          >
            {lang}
          </button>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? 'Saving…' : 'Explore this code'}
        </Button>
        <GenerationTag grok="Your code is stored. Grok bots will write alternatives." fixture="Your code is stored. Alternatives are development fixtures." />
      </div>
    </div>
  )
}
