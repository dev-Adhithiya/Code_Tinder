export function looksLikeDiff(code: string) {
  return /^(diff --git|@@ |\+[^+]|-[^-])/m.test(code) && /^[+-]/m.test(code)
}

export function pathFromDiff(diff: string) {
  const plus = diff.match(/^\+\+\+\s+(?:b\/)?(.+)$/m)
  const git = diff.match(/^diff --git a\/(.+) b\/(.+)$/m)
  const raw = (plus?.[1] || git?.[2] || '').trim()
  if (!raw || raw === '/dev/null') return null
  return raw.replace(/\\/g, '/')
}

export function applyUnifiedDiff(original: string, diff: string) {
  const source = original.replace(/\r\n/g, '\n')
  const lines = source.length ? source.split('\n') : []
  if (source.endsWith('\n')) lines.pop()
  const diffLines = diff.replace(/\r\n/g, '\n').split('\n')
  const hunks: Array<{ oldStart: number; lines: string[] }> = []
  let current: { oldStart: number; lines: string[] } | null = null
  for (const line of diffLines) {
    const header = line.match(/^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/)
    if (header) {
      current = { oldStart: Number(header[1]), lines: [] }
      hunks.push(current)
      continue
    }
    if (!current) continue
    if (line.startsWith('\\')) continue
    if (line.startsWith(' ') || line.startsWith('+') || line.startsWith('-')) current.lines.push(line)
  }
  if (!hunks.length) {
    const added = diffLines.filter((line) => line.startsWith('+') && !line.startsWith('+++')).map((line) => line.slice(1))
    return added.length ? added.join('\n') : null
  }
  const next = [...lines]
  for (const hunk of [...hunks].reverse()) {
    let index = Math.max(0, hunk.oldStart - 1)
    const replacement: string[] = []
    for (const line of hunk.lines) {
      if (line.startsWith(' ')) {
        if (next[index] !== line.slice(1)) return null
        replacement.push(line.slice(1))
        index += 1
      } else if (line.startsWith('-')) {
        if (next[index] !== line.slice(1)) return null
        index += 1
      } else if (line.startsWith('+')) {
        replacement.push(line.slice(1))
      }
    }
    next.splice(hunk.oldStart - 1, index - (hunk.oldStart - 1), ...replacement)
  }
  return next.join('\n')
}
