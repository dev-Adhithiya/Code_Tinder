import { useEffect, useState } from 'react'
import { useStore } from '../state/store'
import { PROVIDERS } from '../lib/providers'
import type { Challenge, Issue, Language, Provider, Repo, Workflow } from '../lib/types'
import { api } from '../api/client'
import { Button, Chip, GenerationTag, ProviderBadge } from '../components/ui'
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
              : [{ label: 'Which issue should I pick?', answer: 'Paste a repository like owner/name. I will load its real open issues.' }]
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
  const [error, setError] = useState('')
  const ok = text.trim().length >= 6

  const submit = async () => {
    if (!ok || busy) return
    setBusy(true)
    setError('')
    try {
      await create({
        kind: 'project',
        title: text.trim().slice(0, 80),
        description: text.trim(),
        language,
        stack,
        examples: [],
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start this project')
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
      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? 'Saving…' : 'Generate starters'}
        </Button>
        <GenerationTag ready="The configured LLM will write the starters" missing="Save an LLM API key before generating starters" />
      </div>
    </div>
  )
}

function languageFromRepo(language: string): Language {
  const v = language.toLowerCase()
  if (v.includes('python')) return 'python'
  if (v.includes('javascript')) return 'javascript'
  if (v.includes('go')) return 'go'
  if (v.includes('java')) return 'java'
  if (v.includes('rust')) return 'rust'
  return 'typescript'
}

function PrWizard() {
  const { state, dispatch, reload } = useStore()
  const create = useCreate()
  const [connected, setConnected] = useState(state.settings.connected)
  const [provider, setProvider] = useState<Provider>('github')
  const [token, setToken] = useState('')
  const [fullName, setFullName] = useState('')
  const [repo, setRepo] = useState<Repo | null>(null)
  const [issues, setIssues] = useState<Issue[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void api
      .providers()
      .then((res) => {
        setConnected(res.connected)
        dispatch({ type: 'SETTINGS', settings: { connected: res.connected } })
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load saved provider tokens'))
  }, [dispatch])

  const saveToken = async () => {
    setBusy('token')
    setError('')
    try {
      const res = await api.saveProvider(provider, token.trim())
      setConnected(res.connected)
      dispatch({ type: 'SETTINGS', settings: { connected: res.connected } })
      setToken('')
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that token')
    } finally {
      setBusy('')
    }
  }

  const lookup = async () => {
    setBusy('lookup')
    setError('')
    try {
      const res = await api.lookupRepo(provider, fullName.trim())
      setRepo(res.repo)
      setIssues(res.issues)
    } catch (err) {
      setRepo(null)
      setIssues([])
      setError(err instanceof Error ? err.message : 'Could not load that repository')
    } finally {
      setBusy('')
    }
  }

  const startIssue = async (iss: Issue) => {
    if (!repo) return
    setBusy(`issue-${iss.number}`)
    setError('')
    try {
      await create({
        kind: 'pr',
        title: iss.title,
        description: iss.body.trim() || iss.title,
        language: languageFromRepo(repo.language),
        repo,
        issue: iss,
        examples: [],
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start this issue')
      setBusy('')
    }
  }

  return (
    <div className="soft-card rounded-[32px] p-6 sm:p-8">
      <h1 className="text-2xl font-black">Fix a real issue</h1>
      <p className="mt-1 text-sm text-ink-soft">Public repositories can be loaded without a token. Opening a PR needs a saved token with repo access.</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => setProvider(p.id)}
            className={`flex flex-col items-center gap-2 rounded-3xl p-4 transition ${provider === p.id ? 'bg-white ring-2 ring-violet' : 'bg-white/70 hover:bg-white'}`}
          >
            <ProviderBadge provider={p.id} size={40} />
            <span className="font-black">{p.name}</span>
            <span className="text-xs font-bold text-ink-faint">{connected[p.id] ? `Connected · ${connected[p.id]}` : 'Not connected'}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder={`${PROVIDERS.find((p) => p.id === provider)?.name} personal access token`}
          aria-label="Provider token"
          type="password"
          className="min-w-0 flex-1 rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
        />
        <Button disabled={busy === 'token' || token.trim().length < 8} onClick={saveToken}>
          {busy === 'token' ? 'Checking…' : 'Save token'}
        </Button>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && lookup()}
          placeholder="owner/name"
          aria-label="Repository"
          className="min-w-0 flex-1 rounded-2xl bg-white/90 px-4 py-3 outline-none focus:ring-2 focus:ring-violet"
        />
        <Button variant="soft" disabled={busy === 'lookup' || fullName.trim().split('/').length < 2} onClick={lookup}>
          {busy === 'lookup' ? 'Loading…' : 'Load issues'}
        </Button>
      </div>

      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}

      {repo && (
        <div className="mt-6">
          <div className="flex items-center gap-2 text-sm font-bold text-ink-soft">
            <ProviderBadge provider={repo.provider} size={20} /> {repo.fullName}
            <span className="text-ink-faint">{repo.language}</span>
          </div>
          <h2 className="mt-2 text-xl font-black">Open issues</h2>
          <div className="mt-3 space-y-2">
            {issues.map((iss) => (
              <button
                key={iss.number}
                disabled={!!busy}
                onClick={() => void startIssue(iss)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/70 p-3.5 text-left transition hover:bg-white disabled:opacity-60"
              >
                <PixelIcon name="issue" size={18} className="text-mint-deep" />
                <span className="min-w-0 flex-1">
                  <span className="block font-black">
                    <span className="text-ink-faint">#{iss.number}</span> {iss.title}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {iss.labels.map((l) => (
                      <Chip key={l} className="!py-0.5">
                        {l}
                      </Chip>
                    ))}
                  </span>
                </span>
                <span className="pixel-corners bg-violet px-2.5 py-1.5 font-pixel text-xs text-white">{busy === `issue-${iss.number}` ? '…' : 'FIX IT'}</span>
              </button>
            ))}
            {!issues.length && <p className="py-6 text-center text-sm text-ink-faint">This repository has no open issues.</p>}
          </div>
        </div>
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
  const [error, setError] = useState('')
  const ok = description.trim().length >= 6 && code.trim().length >= 8

  const submit = async () => {
    if (!ok || busy) return
    setBusy(true)
    setError('')
    try {
      await create({
        kind: 'code',
        title: description.trim().slice(0, 80),
        description: description.trim(),
        language,
        sourceCode: code,
        sourceFilename: filename.trim() || 'submitted.txt',
        examples: [],
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not store this code')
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
      {error && <p className="mt-4 text-sm font-bold text-pink-deep">{error}</p>}
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button size="lg" icon="sparkle" disabled={!ok || busy} onClick={submit}>
          {busy ? 'Saving…' : 'Explore this code'}
        </Button>
        <GenerationTag ready="Your code is stored. The LLM will write alternatives." missing="Your code can be saved, but alternatives need an LLM API key" />
      </div>
    </div>
  )
}
