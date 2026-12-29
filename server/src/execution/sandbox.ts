import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { capOutput, classifyExecution } from './classify.ts'
import { executionOutputLimit, executionTimeoutMs } from './config.ts'
import { detectLanguage, isRunnable, unclearReason, type RunnableLanguage } from './language.ts'
import type { ExecutionRequest, ExecutionResult } from './types.ts'
import { nowIso } from '../ids.ts'

function pythonBin() {
  return process.env.PYTHON_BIN || 'python3'
}

async function commandExists(bin: string) {
  return new Promise<boolean>((resolve) => {
    const child = spawn(bin, ['--version'], { stdio: 'ignore' })
    child.on('error', () => resolve(false))
    child.on('exit', (code) => resolve(code === 0))
  })
}

function nodePermissionArgs(file: string) {
  const nodeDir = path.dirname(process.execPath)
  return ['--permission', `--allow-fs-read=${file}`, `--allow-fs-read=${nodeDir}`, '--no-warnings']
}

function runProcess(opts: {
  command: string
  args: string[]
  cwd: string
  timeoutMs: number
  outputLimit: number
}): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean; durationMs: number }> {
  const started = Date.now()
  return new Promise((resolve) => {
    const child = spawn(opts.command, opts.args, {
      cwd: opts.cwd,
      env: {
        PATH: process.env.PATH || '/usr/bin:/bin',
        HOME: opts.cwd,
        TMPDIR: opts.cwd,
        LANG: 'C',
        NODE_ENV: 'production',
        PYTHONDONTWRITEBYTECODE: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, opts.timeoutMs)
    child.stdout?.on('data', (chunk) => {
      stdout = capOutput(stdout + String(chunk), opts.outputLimit)
    })
    child.stderr?.on('data', (chunk) => {
      stderr = capOutput(stderr + String(chunk), opts.outputLimit)
    })
    child.on('error', (err) => {
      clearTimeout(timer)
      resolve({
        stdout,
        stderr: capOutput(stderr || err.message, opts.outputLimit),
        exitCode: 1,
        timedOut,
        durationMs: Date.now() - started,
      })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({
        stdout,
        stderr,
        exitCode: timedOut ? null : code,
        timedOut,
        durationMs: Date.now() - started,
      })
    })
  })
}

function writeSnippet(dir: string, language: RunnableLanguage, code: string) {
  const filename = language === 'python' ? 'snippet.py' : language === 'typescript' ? 'snippet.ts' : 'snippet.js'
  const file = path.join(dir, filename)
  fs.writeFileSync(file, code, 'utf8')
  return file
}

export async function runLocalSandbox(req: ExecutionRequest): Promise<ExecutionResult> {
  const createdAt = nowIso()
  const language = detectLanguage(req)
  const timeoutMs = req.timeoutMs ?? executionTimeoutMs()
  const outputLimit = executionOutputLimit()

  if (!req.code.trim()) {
    return {
      verdict: 'UNCLEAR',
      mode: 'local-sandbox',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: 0,
      summary: 'The implementation has no source to execute.',
      language,
      createdAt,
    }
  }

  if (!isRunnable(language)) {
    return {
      verdict: 'UNCLEAR',
      mode: 'local-sandbox',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: 0,
      summary: unclearReason(language),
      language,
      createdAt,
    }
  }

  if (language === 'python' && !(await commandExists(pythonBin()))) {
    return {
      verdict: 'UNCLEAR',
      mode: 'local-sandbox',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: 0,
      summary: 'Python is not available on this server.',
      language,
      createdAt,
    }
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-sandbox-'))
  try {
    const file = writeSnippet(dir, language, req.code)
    const ran =
      language === 'python'
        ? await runProcess({ command: pythonBin(), args: ['-I', '-B', file], cwd: dir, timeoutMs, outputLimit })
        : await runProcess({
            command: process.execPath,
            args: [...nodePermissionArgs(file), ...(language === 'typescript' ? ['--experimental-strip-types'] : []), file],
            cwd: dir,
            timeoutMs,
            outputLimit,
          })
    const classified = classifyExecution(ran)
    return {
      verdict: classified.verdict,
      mode: 'local-sandbox',
      stdout: ran.stdout,
      stderr: ran.stderr,
      exitCode: ran.exitCode,
      durationMs: ran.durationMs,
      summary: classified.summary,
      language,
      createdAt,
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
