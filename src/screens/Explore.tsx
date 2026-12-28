import { useState } from 'react'
import { newSession, useStore } from '../state/store'
import { matchScenario, SCENARIO_META } from '../services/codeTinderService'
import type { Example, Language } from '../lib/types'
import { Button, Chip, SectionTitle } from '../components/ui'
import PixelIcon from '../components/PixelIcon'
import Mascot from '../components/Mascot'

const LANGS: { id: Language; label: string }[] = [
  { id: 'python', label: 'Python' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
  { id: 'rust', label: 'Rust' },
]

const demo = SCENARIO_META.substring

const field =
  'w-full rounded-2xl border-2 border-transparent bg-white/85 px-4 py-3 text-[15px] shadow-[inset_0_2px_6px_rgba(91,61,216,0.06)] outline-none transition placeholder:text-ink-faint focus:border-violet'

export default function Explore() {
  const { state, dispatch } = useStore()
  const [path, setPath] = useState<'idea' | 'code'>('idea')
  const [description, setDescription] = useState('')
  const [language, setLanguage] = useState<Language>('python')
  const [code, setCode] = useState('')
  const [expected, setExpected] = useState('')
  const [constraints, setConstraints] = useState('')
  const [examples, setExamples] = useState<Example[]>([{ input: '', output: '' }])
  const [touched, setTouched] = useState(false)

  const fillDemo = () => {
    setDescription(demo.description)
    setLanguage('python')
    setExpected(demo.expected)
    setConstraints(demo.constraints)
    setExamples(demo.examples)
  }

  const descError = touched && description.trim().length < 12
  const codeError = touched && path === 'code' && code.trim().length < 10
  const { scenario, matches } = matchScenario(description)

  const submit = () => {
    setTouched(true)
    if (description.trim().length < 12 || (path === 'code' && code.trim().length < 10)) return
    const number = Math.max(0, ...Object.values(state.sessions).map((s) => s.number)) + 1
    const meta = SCENARIO_META[scenario]
    const title = matches ? meta.title : description.trim().replace(/^i want (a|an) /i, '').slice(0, 90)
    dispatch({
      type: 'CREATE_SESSION',
      session: newSession(
        {
          title: title.charAt(0).toUpperCase() + title.slice(1),
          description: description.trim(),
          language,
          entryPath: path,
          existingCode: path === 'code' ? code : undefined,
          expectedBehaviour: expected || undefined,
          constraints: constraints || undefined,
          examples: examples.filter((e) => e.input || e.output),
          scenario,
          matchesScenario: matches,
        },
        number,
      ),
    })
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="soft-card rounded-[32px] p-5 sm:p-8">
        <SectionTitle eyebrow="STEP 1 · CREATE" title="What do you want to solve?" />
        <div className="mb-6 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Entry path">
          {(
            [
              { id: 'idea', title: 'Start with an idea', body: 'Describe a problem in plain language.', icon: 'sparkle' },
              { id: 'code', title: 'Start with existing code', body: 'Paste code to explore alternatives or improve it.', icon: 'code' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={path === p.id}
              onClick={() => setPath(p.id)}
              className={`flex items-start gap-3 rounded-3xl border-2 p-4 text-left transition ${
                path === p.id ? 'border-violet bg-white shadow-[0_10px_24px_-14px_rgba(91,61,216,0.6)]' : 'border-transparent bg-white/50 hover:bg-white/80'
              }`}
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${path === p.id ? 'bg-violet text-white' : 'bg-lav-100 text-violet'}`}>
                <PixelIcon name={p.icon} size={18} />
              </span>
              <span>
                <span className="block font-black">{p.title}</span>
                <span className="text-sm text-ink-soft">{p.body}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="desc" className="font-extrabold">
                Problem description <span className="text-pink">*</span>
              </label>
              <button onClick={fillDemo} className="text-sm font-extrabold text-violet hover:underline">
                Use demo challenge
              </button>
            </div>
            <textarea
              id="desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`e.g. "${demo.description}"`}
              className={`${field} resize-none ${descError ? '!border-pink' : ''}`}
              aria-invalid={descError}
            />
            {descError && <p className="mt-1.5 text-sm font-bold text-pink-deep">Describe the problem in at least a sentence.</p>}
            {description.trim().length >= 12 && !matches && (
              <p className="mt-2 flex items-start gap-2 rounded-xl bg-sun-soft px-3 py-2 text-xs font-bold text-sun-deep">
                <PixelIcon name="flask" size={11} className="mt-0.5" />
                Phase 1 uses simulated generation: custom problems are answered with the demo "longest substring" candidate set.
              </p>
            )}
          </div>

          <div>
            <span className="mb-2 block font-extrabold">Language</span>
            <div className="flex flex-wrap gap-2">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setLanguage(l.id)}
                  aria-pressed={language === l.id}
                  className={`rounded-xl px-3.5 py-2 text-sm font-extrabold transition ${language === l.id ? 'bg-ink text-white' : 'bg-white/80 text-ink-soft hover:text-ink'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            {language !== 'python' && <p className="mt-2 text-xs text-ink-faint">Mock candidates are written in Python for this demo.</p>}
          </div>

          {path === 'code' && (
            <div>
              <label htmlFor="code" className="mb-2 block font-extrabold">
                Existing implementation <span className="text-pink">*</span>
              </label>
              <textarea
                id="code"
                rows={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your current code here…"
                spellCheck={false}
                className={`${field} resize-y !bg-code font-mono text-[13px] !text-[#e6e2ff] placeholder:!text-white/30 ${codeError ? '!border-pink' : ''}`}
              />
              {codeError && <p className="mt-1.5 text-sm font-bold text-pink-deep">Paste the code you want to explore alternatives for.</p>}
              <p className="mt-1.5 text-xs text-ink-faint">Kept as the original version in this session's version history.</p>
            </div>
          )}

          <details className="group rounded-3xl bg-white/50 p-4" open={!!(expected || constraints)}>
            <summary className="flex cursor-pointer list-none items-center justify-between font-extrabold">
              Expected behaviour, constraints & examples
              <PixelIcon name="chevron" size={11} className="rotate-90 text-ink-faint transition group-open:-rotate-90" />
            </summary>
            <div className="mt-4 space-y-4">
              <input value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Expected behaviour" className={field} aria-label="Expected behaviour" />
              <input value={constraints} onChange={(e) => setConstraints(e.target.value)} placeholder="Constraints (input sizes, character sets, …)" className={field} aria-label="Constraints" />
              <div className="space-y-2">
                <span className="text-sm font-extrabold">Examples</span>
                {examples.map((ex, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={ex.input}
                      onChange={(e) => setExamples(examples.map((x, j) => (j === i ? { ...x, input: e.target.value } : x)))}
                      placeholder="Input"
                      className={`${field} font-mono text-sm`}
                      aria-label={`Example ${i + 1} input`}
                    />
                    <input
                      value={ex.output}
                      onChange={(e) => setExamples(examples.map((x, j) => (j === i ? { ...x, output: e.target.value } : x)))}
                      placeholder="Output"
                      className={`${field} max-w-[140px] font-mono text-sm`}
                      aria-label={`Example ${i + 1} output`}
                    />
                    <button
                      onClick={() => setExamples(examples.filter((_, j) => j !== i))}
                      className="grid w-11 shrink-0 place-items-center rounded-2xl text-ink-faint hover:bg-white hover:text-pink"
                      aria-label="Remove example"
                    >
                      <PixelIcon name="trash" size={14} />
                    </button>
                  </div>
                ))}
                <Button variant="ghost" size="sm" icon="plus" onClick={() => setExamples([...examples, { input: '', output: '' }])}>
                  Add example
                </Button>
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button size="lg" icon="sparkle" onClick={submit}>
              Generate alternatives
            </Button>
            <span className="text-sm text-ink-faint">You'll get several meaningfully different approaches.</span>
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="soft-card rounded-[28px] p-5">
          <Mascot size={90} message="Describe it like you'd explain it to a teammate." bubble="top" />
        </div>
        <div className="soft-card rounded-[28px] p-5 text-sm">
          <h3 className="mb-3 font-black">What happens next</h3>
          <ol className="space-y-3">
            {[
              ['sparkle', 'Several different approaches are generated'],
              ['heart', 'You swipe on each one — no test results shown'],
              ['flask', 'You pick which ones to validate'],
              ['eye', 'Your taste is revealed next to the evidence'],
            ].map(([icon, text], i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lav-100 text-violet">
                  <PixelIcon name={icon as 'heart'} size={12} />
                </span>
                <span className="pt-0.5 text-ink-soft">{text}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4">
            <Chip tone="sun" icon="flask">
              Generation is simulated in Phase 1
            </Chip>
          </div>
        </div>
      </aside>
    </div>
  )
}
