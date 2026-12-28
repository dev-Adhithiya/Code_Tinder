import type { Verdict } from './types.ts'

export function classifyExecution(input: {
  unsupported?: boolean
  missingRuntime?: boolean
  timedOut?: boolean
  exitCode: number | null
  stderr?: string
  stdout?: string
}): { verdict: Verdict; summary: string } {
  if (input.unsupported) {
    return { verdict: 'UNCLEAR', summary: 'Unsupported or non-runnable source. No execution verdict.' }
  }
  if (input.missingRuntime) {
    return { verdict: 'UNCLEAR', summary: 'The required runtime is not available on this server.' }
  }
  if (input.timedOut) {
    return { verdict: 'BROKE', summary: 'Execution timed out before the snippet finished.' }
  }
  const stderr = input.stderr || ''
  if (input.exitCode === 0) {
    if (/\b(AssertionError|assert(?:ion)? failed)\b/i.test(stderr)) {
      return { verdict: 'BROKE', summary: 'The snippet exited cleanly but an assertion failed.' }
    }
    return { verdict: 'SURVIVED', summary: 'The snippet executed cleanly and passed its checks.' }
  }
  if (input.exitCode == null) {
    return { verdict: 'UNCLEAR', summary: 'Execution finished without a usable exit code.' }
  }
  if (/SyntaxError|Unexpected token|ParseError/i.test(stderr)) {
    return { verdict: 'BROKE', summary: 'The snippet failed with a syntax error.' }
  }
  if (/\b(AssertionError|assert(?:ion)? failed)\b/i.test(stderr) || /\b(AssertionError|assert(?:ion)? failed)\b/i.test(input.stdout || '')) {
    return { verdict: 'BROKE', summary: 'An assertion failed while the snippet ran.' }
  }
  return { verdict: 'BROKE', summary: `The snippet exited with code ${input.exitCode}.` }
}

export function capOutput(text: string, limit: number) {
  if (text.length <= limit) return text
  return `${text.slice(0, limit)}\n…[truncated]`
}
