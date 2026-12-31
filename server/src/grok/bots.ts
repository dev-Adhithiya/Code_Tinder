// Grok bot orchestration for Code Tinder generation.
// Director bot plans distinct approaches. Each sample then uses two LLM calls: write the short code, then review it.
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

function planSchema(minItems: number, maxItems: number) {
  return {
  name: 'approach_plan',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['approaches'],
    properties: {
      approaches: {
        type: 'array',
        minItems,
        maxItems,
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
}

const statsSchema = {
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
      stats: statsSchema,
    },
  },
}

const sampleCodeSchema = {
  name: 'sample_code',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['code'],
    properties: {
      code: { type: 'string' },
    },
  },
}

const sampleReviewSchema = {
  name: 'sample_review',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['strengths', 'tradeoffs', 'stats'],
    properties: {
      strengths: { type: 'array', items: { type: 'string' } },
      tradeoffs: { type: 'array', items: { type: 'string' } },
      stats: statsSchema,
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

const contextSchema = {
  name: 'session_context',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['brief'],
    properties: { brief: { type: 'string' } },
  },
}

const chatSchema = {
  name: 'session_chat',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['reply'],
    properties: { reply: { type: 'string' } },
  },
}

export async function writeSessionContext(opts: { challenge: Challenge; files?: Array<{ path: string; content: string }> }) {
  const draft = await grokJson<{ brief: string }>(
    [
      {
        role: 'system',
        content: `You are the Code Tinder context bot. Read the challenge, repository, issue, and any source files. Write a factual brief the later coding steps can reuse. Include the goal, relevant files, current behaviour, constraints, risks, and open questions. Do not write the patch yet. ${SAFETY}`,
      },
      {
        role: 'user',
        content: [
          challengeBrief(opts.challenge),
          opts.files?.length
            ? `Repository files:\n${opts.files.map((file) => `--- ${file.path} ---\n${file.content.slice(0, 12_000)}`).join('\n\n')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    ],
    contextSchema,
  )
  const brief = String(draft.brief || '').trim()
  if (brief.length < 20) throw new Error('The context brief was empty')
  return brief.slice(0, 12_000)
}

export async function replySessionChat(opts: {
  challenge: Challenge
  brief: string
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
}) {
  const draft = await grokJson<{ reply: string }>(
    [
      {
        role: 'system',
        content: `You are the Code Tinder session assistant. Use the stored context brief. Answer questions, research the issue or existing code, and propose concrete changes. Do not claim a change was applied. Keep the reply focused. ${SAFETY}`,
      },
      {
        role: 'user',
        content: [
          challengeBrief(opts.challenge),
          `Stored context:\n${opts.brief}`,
          opts.messages.map((message) => `${message.role}: ${message.content}`).join('\n'),
        ].join('\n\n'),
      },
    ],
    chatSchema,
  )
  const reply = String(draft.reply || '').trim()
  if (!reply) throw new Error('The chat reply was empty')
  return reply.slice(0, 8_000)
}

export async function runGrokBots(opts: {
  challenge: Challenge
  roundIndex: number
  prompt?: string
  previous: PreviousCandidate[]
  targetCount: number | null
  minCount: number
  maxCount: number
  tasteContext?: string
  contextBrief?: string
  chatNotes?: string
}): Promise<Array<Omit<Candidate, 'id' | 'sessionId' | 'roundIndex'>>> {
  const planCount = opts.targetCount == null
    ? `Choose between ${opts.minCount} and ${opts.maxCount}`
    : `Plan exactly ${opts.targetCount}`
  const plan = await grokJson<Plan>(
    [
      {
        role: 'system',
        content: `You are the Code Tinder director bot. ${planCount} genuinely different implementation approaches for one coding challenge. Each approach will first appear as a short sample. The full implementation is written later, only after the user likes or saves that sample. Vary architecture and trade-offs, never plant a broken, incomplete, or sabotaged decoy. When Developer Taste Context is present, bias naming, structure, and style toward preferred traits and away from avoided traits. If the challenge kind is pr, each filename should end in .diff and each approach should describe a correct patch against the existing repository. If the challenge kind is code, each approach should change the existing source to add the requested feature. If the challenge kind is project, choose a single self-contained previewable filename (such as index.html, App.tsx, or App.vue) — never a .zip archive, folder path, or multi-file .txt dump. ${SAFETY}`,
      },
      {
        role: 'user',
        content: [
          challengeBrief(opts.challenge),
          opts.contextBrief ? `Stored context:\n${opts.contextBrief}` : '',
          opts.chatNotes ? `Chat notes:\n${opts.chatNotes}` : '',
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
    planSchema(opts.minCount, opts.maxCount),
  )

  const limit = opts.targetCount ?? opts.maxCount
  const approaches = (plan.approaches || []).filter((a) => a.title && a.key).slice(0, limit)
  if (approaches.length < opts.minCount) throw new Error('Director bot did not return enough approaches')

  const drafts = await Promise.all(
    approaches.map(async (approach) => {
      const brief = [
        challengeBrief(opts.challenge),
        `Approach key: ${approach.key}`,
        `Title: ${approach.title}`,
        `Family: ${approach.family}`,
        `Summary: ${approach.summary}`,
        `Difference: ${approach.difference}`,
        `Filename: ${approach.filename}`,
        opts.prompt ? `Improvement request: ${opts.prompt}` : '',
        opts.contextBrief ? `Stored context:\n${opts.contextBrief}` : '',
        opts.chatNotes ? `Chat notes:\n${opts.chatNotes}` : '',
        opts.tasteContext || '',
      ]
        .filter(Boolean)
        .join('\n')
      const written = await grokJson<{ code: string }>(
        [
          {
            role: 'system',
            content: `You are a Code Tinder implementer bot. Write a short sample of the assigned approach, not the full implementation. Keep the sample under about 40 lines. Show the structure, key functions, and the idea clearly enough to judge the approach. You may leave a brief comment where the full version will add remaining behaviour. For a project challenge, output a single self-contained UI snippet (valid HTML with inline CSS/JS, or a React/Vue component returning JSX/template markup) so it renders directly in the live UI preview. Do not write the complete finished solution. Return source code only in the code field. ${SAFETY}`,
          },
          { role: 'user', content: brief },
        ],
        sampleCodeSchema,
      )
      const review = await grokJson<Omit<ImplementationDraft, 'code'>>(
        [
          {
            role: 'system',
            content: `You are a Code Tinder reviewer bot. Read the short sample and return strengths, tradeoffs, and a few stats. Judge the sample as written. Do not rewrite the code. ${SAFETY}`,
          },
          {
            role: 'user',
            content: `${brief}\n\nShort sample:\n${written.code}`,
          },
        ],
        sampleReviewSchema,
      )
      return {
        approach,
        draft: {
          code: written.code,
          strengths: review.strengths || [],
          tradeoffs: review.tradeoffs || [],
          stats: review.stats || [],
        } satisfies ImplementationDraft,
      }
    }),
  )

  return drafts
    .filter(({ draft }) => draft.code && draft.code.trim().length > 8)
    .map(({ approach, draft }) => ({
      mockKey: `gen-${approach.key}`.slice(0, 80),
      title: approach.title.slice(0, 80),
      family: approach.family.slice(0, 60),
      summary: approach.summary.slice(0, 400),
      difference: approach.difference.slice(0, 400),
      code: draft.code.slice(0, 100_000),
      filename: approach.filename.slice(0, 120) || 'implementation.txt',
      codeLang: approach.filename.endsWith('.diff') || opts.challenge.kind === 'pr' ? 'diff' : approach.filename.endsWith('.html') || approach.filename.endsWith('.htm') ? 'html' : 'tsx',
      stats: (draft.stats || []).slice(0, 4),
      tags: (approach.tags || []).slice(0, 5),
      strengths: (draft.strengths || []).slice(0, 4),
      tradeoffs: (draft.tradeoffs || []).slice(0, 4),
      origin: 'generated' as const,
      codeStage: 'sample' as const,
    }))
}

export async function expandSample(opts: {
  challenge: Challenge
  title: string
  family: string
  summary: string
  difference: string
  filename: string
  sample: string
  prompt?: string
  contextBrief?: string
  chatNotes?: string
}): Promise<ImplementationDraft> {
  const draft = await grokJson<ImplementationDraft>(
    [
      {
        role: 'system',
        content: `You are a Code Tinder implementer bot. The user liked a short sample. Write the complete, valid, working implementation that follows that sample's approach. Keep the same design. Do not omit required behaviour or introduce intentional bugs. Return full source code only in the code field. ${SAFETY}`,
      },
      {
        role: 'user',
        content: [
          challengeBrief(opts.challenge),
          `Title: ${opts.title}`,
          `Family: ${opts.family}`,
          `Summary: ${opts.summary}`,
          `Difference: ${opts.difference}`,
          `Filename: ${opts.filename}`,
          opts.prompt ? `Improvement request: ${opts.prompt}` : '',
          opts.contextBrief ? `Stored context:\n${opts.contextBrief}` : '',
          opts.chatNotes ? `Chat notes:\n${opts.chatNotes}` : '',
          `Liked sample:\n${opts.sample.slice(0, 12_000)}`,
        ]
          .filter(Boolean)
          .join('\n'),
      },
    ],
    implSchema,
  )
  if (!draft.code || draft.code.trim().length < 8) throw new Error('The full implementation was empty')
  return {
    code: draft.code.slice(0, 100_000),
    strengths: (draft.strengths || []).slice(0, 4),
    tradeoffs: (draft.tradeoffs || []).slice(0, 4),
    stats: (draft.stats || []).slice(0, 4),
  }
}
