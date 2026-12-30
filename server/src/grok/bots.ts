// Grok bot orchestration for Code Tinder generation.
// Director bot plans distinct approaches. Implementer bots write one implementation each.
import type { Candidate, Challenge, Decision } from '../../../src/lib/types.ts'
import { grokJson } from './client.ts'

export interface PreviousCandidate {
  id: string
  title: string
  summary: string
  decision?: Decision
  code: string
}

interface Plan {
  approaches: Array<{
    key: string
    title: string
    family: string
    summary: string
    difference: string
    filename: string
    tags: string[]
  }>
}

interface ImplementationDraft {
  code: string
  strengths: string[]
  tradeoffs: string[]
  stats: Array<{ label: string; value: string }>
}

const planSchema = {
  name: 'approach_plan',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['approaches'],
    properties: {
      approaches: {
        type: 'array',
        minItems: 5,
        maxItems: 6,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['key', 'title', 'family', 'summary', 'difference', 'filename', 'tags'],
          properties: {
            key: { type: 'string' },
            title: { type: 'string' },
            family: { type: 'string' },
            summary: { type: 'string' },
            difference: { type: 'string' },
            filename: { type: 'string' },
            tags: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  },
}

const implSchema = {
  name: 'implementation',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['code', 'strengths', 'tradeoffs', 'stats'],
    properties: {
      code: { type: 'string' },
      strengths: { type: 'array', items: { type: 'string' } },
      tradeoffs: { type: 'array', items: { type: 'string' } },
      stats: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['label', 'value'],
          properties: {
            label: { type: 'string' },
            value: { type: 'string' },
          },
        },
      },
    },
  },
}

function challengeBrief(challenge: Challenge) {
  return [
    `Kind: ${challenge.kind}`,
    `Title: ${challenge.title}`,
    `Language: ${challenge.language}`,
    challenge.stack ? `Stack: ${challenge.stack}` : '',
    challenge.repo ? `Repository: ${challenge.repo.provider} ${challenge.repo.fullName} (${challenge.repo.defaultBranch})` : '',
    challenge.issue ? `Issue #${challenge.issue.number}: ${challenge.issue.title}` : '',
    challenge.issue?.labels?.length ? `Labels: ${challenge.issue.labels.join(', ')}` : '',
    `Description: ${challenge.description}`,
    challenge.constraints ? `Constraints: ${challenge.constraints}` : '',
    challenge.expectedBehaviour ? `Expected: ${challenge.expectedBehaviour}` : '',
    challenge.sourceCode ? `Submitted source (${challenge.sourceFilename || 'submitted'}):\n${challenge.sourceCode.slice(0, 20_000)}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

const SAFETY = `Only write code that solves the user's coding challenge.
Do not write malware, credential stealers, exploit payloads, or instructions for harm.
If the request is unsafe or not a coding task, return an empty approaches list or empty code.`

export async function runGrokBots(opts: {
  challenge: Challenge
  roundIndex: number
  prompt?: string
  previous: PreviousCandidate[]
  targetCount: 5 | 6
  tasteContext?: string
}): Promise<Array<Omit<Candidate, 'id' | 'sessionId' | 'roundIndex'>>> {
  const plan = await grokJson<Plan>(
    [
      {
        role: 'system',
        content: `You are the Code Tinder director bot. Plan exactly ${opts.targetCount} genuinely different implementation approaches for one coding challenge. Every approach must be a complete, valid, working solution. Vary architecture and trade-offs, never plant a broken, incomplete, or sabotaged decoy. When Developer Taste Context is present, bias naming, structure, and style toward preferred traits and away from avoided traits, without sacrificing correctness. If the challenge kind is pr, each filename should end in .diff and each approach should be a correct patch. ${SAFETY}`,
      },
      {
        role: 'user',
        content: [
          challengeBrief(opts.challenge),
          opts.roundIndex > 0 ? `Improvement round ${opts.roundIndex + 1}. User request: ${opts.prompt || 'Improve the previous options.'}` : 'Initial round.',
          opts.previous.length
            ? `Previous implementations and decisions:\n${opts.previous
                .map((p) => `- ${p.title} [${p.decision || 'undecided'}]: ${p.summary}\n${p.code.slice(0, 2500)}`)
                .join('\n')}`
            : '',
          opts.tasteContext || '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    ],
    planSchema,
  )

  const approaches = (plan.approaches || []).filter((a) => a.title && a.key).slice(0, opts.targetCount)
  if (approaches.length < 5) throw new Error('Director bot did not return enough approaches')

  const drafts = await Promise.all(
    approaches.map(async (approach) => {
      const draft = await grokJson<ImplementationDraft>(
        [
          {
            role: 'system',
            content: `You are a Code Tinder implementer bot. Write one complete, valid, working implementation for the assigned approach. The code must solve the challenge. Do not omit required behaviour or introduce intentional bugs. Return source code only in the code field. ${SAFETY}`,
          },
          {
            role: 'user',
            content: [
              challengeBrief(opts.challenge),
              `Approach key: ${approach.key}`,
              `Title: ${approach.title}`,
              `Family: ${approach.family}`,
              `Summary: ${approach.summary}`,
              `Difference: ${approach.difference}`,
              `Filename: ${approach.filename}`,
              opts.prompt ? `Improvement request: ${opts.prompt}` : '',
              opts.tasteContext || '',
            ]
              .filter(Boolean)
              .join('\n'),
          },
        ],
        implSchema,
      )
      return { approach, draft }
    }),
  )

  return drafts
    .filter(({ draft }) => draft.code && draft.code.trim().length > 8)
    .map(({ approach, draft }) => ({
      mockKey: `grok-${approach.key}`.slice(0, 80),
      title: approach.title.slice(0, 80),
      family: approach.family.slice(0, 60),
      summary: approach.summary.slice(0, 400),
      difference: approach.difference.slice(0, 400),
      code: draft.code.slice(0, 100_000),
      filename: approach.filename.slice(0, 120) || 'implementation.txt',
      codeLang: approach.filename.endsWith('.diff') || opts.challenge.kind === 'pr' ? 'diff' : approach.filename.endsWith('.html') ? 'html' : 'tsx',
      stats: (draft.stats || []).slice(0, 4),
      tags: (approach.tags || []).slice(0, 5),
      strengths: (draft.strengths || []).slice(0, 4),
      tradeoffs: (draft.tradeoffs || []).slice(0, 4),
      origin: 'generated' as const,
    }))
}
