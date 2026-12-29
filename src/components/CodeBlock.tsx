import type { ReactNode } from 'react'

const KW = new Set(
  'def return for in while if else elif not and or is None True False from import class lambda with as try except raise pass const let var function export default new of async await typeof null undefined true false extends interface type'.split(
    ' ',
  ),
)
const BUILTIN = new Set('len max min set dict list range enumerate Number Math String parseInt useState z console Order op'.split(' '))
const TOKEN =
  /(\/\/.*$|\/\*.*?\*\/|(?:^|(?<=\s))# .*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(<\/?[A-Za-z][\w.]*|\/?>)|(#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$-]*\b)|(\s+)|(.)/g

function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let prev = ''
  let m: RegExpExecArray | null
  TOKEN.lastIndex = 0
  let k = 0
  while ((m = TOKEN.exec(line))) {
    const [tok, comment, str, tag, num, word, space] = m
    if (!tok) {
      TOKEN.lastIndex++
      continue
    }
    let cls = 'text-[#b6afe0]'
    if (comment) cls = 'text-[#8b85b3] italic'
    else if (str) cls = 'text-[#97ecc0]'
    else if (tag) cls = 'text-[#8fd0ff]'
    else if (num) cls = 'text-[#ffbf8a]'
    else if (word) {
      if (KW.has(word)) cls = 'text-[#ff8fba]'
      else if (prev === 'def' || prev === 'function') cls = 'text-[#ffd873]'
      else if (BUILTIN.has(word)) cls = 'text-[#8fd0ff]'
      else cls = 'text-[#ece9ff]'
      prev = word
    } else if (space) cls = ''
    out.push(
      <span key={k++} className={cls}>
        {tok}
      </span>,
    )
  }
  return out
}

export default function CodeBlock({
  code,
  maxLines,
  filename = 'solution',
  lang = 'tsx',
  size = 'md',
  className = '',
  chrome = true,
}: {
  code: string
  maxLines?: number
  filename?: string
  lang?: 'tsx' | 'html' | 'diff'
  size?: 'sm' | 'md'
  className?: string
  chrome?: boolean
}) {
  const all = code.split('\n')
  const lines = maxLines ? all.slice(0, maxLines) : all
  const truncated = maxLines !== undefined && all.length > maxLines
  const adds = lang === 'diff' ? all.filter((l) => l.startsWith('+')).length : 0
  const dels = lang === 'diff' ? all.filter((l) => l.startsWith('-')).length : 0
  return (
    <div className={`cursor-inspect relative overflow-hidden rounded-2xl bg-code shadow-[0_14px_30px_-16px_rgba(29,26,49,0.8)] ${className}`}>
      {chrome && (
        <div className="flex items-center gap-1.5 border-b border-white/5 bg-code-2 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b81]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffc94d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#4fd69c]" />
          <span className="ml-3 truncate font-mono text-[11px] text-white/45">{filename}</span>
          {lang === 'diff' && (
            <span className="ml-auto shrink-0 font-mono text-[11px]">
              <span className="text-[#6fe3a8]">+{adds}</span> <span className="text-[#ff8fa8]">−{dels}</span>
            </span>
          )}
        </div>
      )}
      <pre className={`scrollbar-soft overflow-x-auto py-3 font-mono ${size === 'sm' ? 'text-[11.5px] leading-[1.65]' : 'text-[13px] leading-[1.7]'}`}>
        <code>
          {lines.map((l, i) => {
            if (lang === 'diff') {
              const mark = l.startsWith('@@') ? '@' : l[0]
              const body = mark === '@' ? l : l.slice(1)
              const row = mark === '+' ? 'bg-[#3fcf98]/12' : mark === '-' ? 'bg-[#ff4f80]/12' : ''
              return (
                <div key={i} className={`flex pr-4 ${row}`}>
                  <span
                    className={`w-8 shrink-0 select-none text-center ${mark === '+' ? 'text-[#6fe3a8]' : mark === '-' ? 'text-[#ff8fa8]' : 'text-white/20'}`}
                  >
                    {mark === '+' || mark === '-' ? mark : ''}
                  </span>
                  <span className="whitespace-pre">{mark === '@' ? <span className="text-[#a99cf5]">{body}</span> : highlight(body)}</span>
                </div>
              )
            }
            return (
              <div key={i} className="flex pr-4">
                <span className="w-10 shrink-0 select-none pr-3 text-right text-white/25">{i + 1}</span>
                <span className="whitespace-pre">{highlight(l)}</span>
              </div>
            )
          })}
        </code>
      </pre>
      {truncated && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-code to-transparent" />}
    </div>
  )
}
