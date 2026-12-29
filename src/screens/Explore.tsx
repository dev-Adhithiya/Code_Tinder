import { useState } from 'react'
import { useStore } from '../state/store'
import { matchProjectScenario } from '../services/codeTinderService'
import type { Challenge, Language, Provider, Workflow } from '../lib/types'
import { api, type RepoConnectionView, type RepoIssueView } from '../api/client'
import { Button, GenerationTag, ProviderBadge } from '../components/ui'
import PixelIcon from '../components/PixelIcon'
import WorkflowCards from '../components/WorkflowCards'
import { MascotScene } from '../components/PixelWorld'
import RepoConnections from '../components/RepoConnections'
import { languageFromRepo } from '../lib/repoLanguage'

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
              : [{ label: 'Can I import a repo?', answer: 'Paste a GitHub, GitLab, or Bitbucket URL. Public repositories can be read without a token.' }]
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
    try {
    await create({
      kind: 'project',
      title: text.trim().slice(0, 80),
      description: text.trim(),
      language,
      stack,
      examples: [],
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
        <GenerationTag grok="Grok bots will write the starters" missing="Add an LLM API key before generating starters" />
      </div>
    </div>
  )
}

function PrWizard() {
  const create = useCreate()
  const [provider, setProvider] = useState<Provider>('github')
  const [connection, setConnection] = useState<RepoConnectionView | null>(null)
  const [issues, setIssues] = useState<RepoIssueView[]>([])
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')

  const start = async (issue: RepoIssueView) => {
    if (!connection || busy != null) return
    const language = languageFromRepo(connection.language)
    if (!language) {
      setError(`This repository language (${connection.language}) is not one of the languages Code Tinder can run.`)
      return
    }
    setBusy(issue.number)
    setError('')
    try {
      await create({
        kind: 'pr',
        title: issue.title.slice(0, 80),
        description: (issue.body || issue.title).slice(0, 8000),
        language,
        repo: {
          provider: connection.provider,
          fullName: connection.fullName,
          defaultBranch: connection.defaultBranch,
          language: connection.language,
        },
        issue: { number: issue.number, title: issue.title, body: issue.body, labels: issue.labels },
        examples: [],
        scenario: 'landing',
        matchesScenario: false,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a session from that issue')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="pixel-corners grid h-11 w-11 place-items-center bg-gradient-to-br from-[#3fcf98] to-[#5fb4f2] text-white">
          <PixelIcon name="pr" size={20} />
        </span>
        <h1 className="text-2xl font-black">Connect a repository</h1>
      </div>
      <p className="mt-3 text-ink-soft">Paste a GitHub, GitLab, or Bitbucket repository URL. Code Tinder looks the repository up on the provider, stores the connection, and lists open issues.</p>
      <div className="mt-5">
        <RepoConnections
          onIssues={(nextProvider, nextConnection, nextIssues) => {
            setProvider(nextProvider)
            setConnection(nextConnection.fullName ? nextConnection : null)
            setIssues(nextIssues)
          }}
        />
      </div>
      {connection?.fullName && issues.length > 0 ? (
        <div className="mt-6">
          <h2 className="font-black">Start from an issue</h2>
          <div className="mt-3 space-y-2">
            {issues.map((issue) => (
              <button
                key={`${provider}-${issue.number}`}
                onClick={() => void start(issue)}
                disabled={busy != null}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/80 px-4 py-3 text-left hover:bg-white"
              >
                <ProviderBadge provider={provider} size={22} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">
                    #{issue.number} {issue.title}
                  </span>
                  <span className="block truncate text-xs text-ink-faint">{connection.fullName}</span>
                </span>
                <span className="text-xs font-black text-violet">{busy === issue.number ? 'Starting…' : 'Use issue'}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm font-bold text-pink-deep">{error}</p> : null}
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
        <GenerationTag grok="Your code is stored. Grok bots will write alternatives." missing="Your code will be stored. Alternatives need an LLM API key." />
      </div>
    </div>
  )
}
