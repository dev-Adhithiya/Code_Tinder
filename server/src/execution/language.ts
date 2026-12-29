export type RunnableLanguage = 'javascript' | 'typescript' | 'python'
export type DetectedLanguage = RunnableLanguage | 'tsx' | 'html' | 'diff' | 'go' | 'java' | 'rust' | 'unknown'

const EXT: Record<string, DetectedLanguage> = {
  '.js': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.ts': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.tsx': 'tsx',
  '.jsx': 'tsx',
  '.py': 'python',
  '.html': 'html',
  '.htm': 'html',
  '.css': 'html',
  '.diff': 'diff',
  '.patch': 'diff',
  '.go': 'go',
  '.java': 'java',
  '.rs': 'rust',
}

function looksLikeDiff(code: string) {
  return /^(diff --git|@@ |\+[^+]|-[^-])/m.test(code) && /^[+-]/m.test(code)
}

function looksLikeJsx(code: string) {
  return /<[A-Za-z][\w.-]*(\s|>|\/)/.test(code) && /<\/[A-Za-z]|<[A-Za-z][^>]*\/>/.test(code)
}

function looksLikeHtml(code: string) {
  return /<!doctype html>|<html[\s>]|<main[\s>]|<section[\s>]/i.test(code)
}

export function detectLanguage(input: { code: string; filename?: string; language?: string }): DetectedLanguage {
  const filename = (input.filename || '').toLowerCase()
  const ext = filename.includes('.') ? filename.slice(filename.lastIndexOf('.')) : ''
  if (ext && EXT[ext]) return EXT[ext]

  const hinted = (input.language || '').toLowerCase()
  if (hinted === 'javascript' || hinted === 'js') return looksLikeJsx(input.code) ? 'tsx' : 'javascript'
  if (hinted === 'typescript' || hinted === 'ts') return looksLikeJsx(input.code) ? 'tsx' : 'typescript'
  if (hinted === 'python' || hinted === 'py') return 'python'
  if (hinted === 'go' || hinted === 'java' || hinted === 'rust') return hinted

  if (looksLikeDiff(input.code)) return 'diff'
  if (looksLikeHtml(input.code)) return 'html'
  if (looksLikeJsx(input.code)) return 'tsx'
  if (/\bdef\s+\w+\s*\(|\bprint\s*\(/.test(input.code) && !/\bfunction\b|\bconst\b|\blet\b/.test(input.code)) return 'python'
  if (/\b(function|const|let|export|console\.log)\b/.test(input.code)) return 'javascript'
  return 'unknown'
}

export function isRunnable(language: DetectedLanguage): language is RunnableLanguage {
  return language === 'javascript' || language === 'typescript' || language === 'python'
}

export function unclearReason(language: DetectedLanguage) {
  if (language === 'tsx') return 'JSX/TSX UI components need a live Sprite run that can render them.'
  if (language === 'html') return 'HTML/CSS markup is not an executable snippet.'
  if (language === 'diff') return 'Patch/diff files cannot be executed without the original repository.'
  if (language === 'go' || language === 'java' || language === 'rust') return `${language} is not supported unless Sprite reports a result for it.`
  return 'The language could not be identified as a runnable snippet.'
}
