import type { ReactNode } from 'react'

const KW = new Set(
  'def return for in while if else elif not and or is None True False from import class lambda with as try except raise pass break continue yield'.split(' '),
)
const BUILTIN = new Set('len max min set dict list range enumerate ord str int sorted deque print sum abs any all zip map tuple bool'.split(' '))
const TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+\b)|(\b[A-Za-z_]\w*\b)|(\s+)|(.)/g

function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let prev = ''
  let m: RegExpExecArray | null
  TOKEN.lastIndex = 0
  let k = 0
  while ((m = TOKEN.exec(line))) {
    const [tok, comment, str, num, word, space] = m
    let cls = 'text-[#d9d4ff]'
    if (comment) cls = 'text-[#8b85b3] italic'
    else if (str) cls = 'text-[#97ecc0]'
    else if (num) cls = 'text-[#ffbf8a]'
    else if (word) {
      if (KW.has(word)) cls = 'text-[#ff8fba]'
      else if (prev === 'def') cls = 'text-[#ffd873]'
      else if (BUILTIN.has(word)) cls = 'text-[#8fd0ff]'
      else cls = 'text-[#ece9ff]'
      prev = word
    } else if (space) cls = ''
    else cls = 'text-[#b6afe0]'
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
  filename = 'solution.py',
  size = 'md',
  className = '',
  chrome = true,
}: {
  code: string
  maxLines?: number
  filename?: string
  size?: 'sm' | 'md'
  className?: string
  chrome?: boolean
}) {
  const all = code.split('\n')
  const lines = maxLines ? all.slice(0, maxLines) : all
  const truncated = maxLines !== undefined && all.length > maxLines
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-code shadow-[0_14px_30px_-16px_rgba(29,26,49,0.8)] ${className}`}>
      {chrome && (
        <div className="flex items-center gap-1.5 border-b border-white/5 bg-code-2 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b81]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffc94d]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#4fd69c]" />
          <span className="ml-3 font-mono text-[11px] text-white/40">{filename}</span>
          <span className="ml-auto font-mono text-[11px] text-white/30">{all.length} lines</span>
        </div>
      )}
      <pre
        className={`scrollbar-soft overflow-x-auto py-3 font-mono ${size === 'sm' ? 'text-[11.5px] leading-[1.65]' : 'text-[13px] leading-[1.7]'}`}
      >
        <code>
          {lines.map((l, i) => (
            <div key={i} className="flex pr-4">
              <span className="w-10 shrink-0 select-none pr-3 text-right text-white/25">{i + 1}</span>
              <span className="whitespace-pre">{highlight(l)}</span>
            </div>
          ))}
        </code>
      </pre>
      {truncated && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-code to-transparent" />
      )}
    </div>
  )
}
