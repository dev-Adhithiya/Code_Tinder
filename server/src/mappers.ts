import type { Candidate, Challenge, Decision, Round, SavedItem, Session, Shipment, ValidationReport } from '../../src/lib/types.ts'

type Row = Record<string, unknown>

const parse = <T>(value: unknown, fallback: T): T => {
  if (typeof value !== 'string' || !value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function mapChallenge(row: Row): Challenge {
  return {
    kind: row.kind as Challenge['kind'],
    title: String(row.title),
    description: String(row.description),
    language: row.language as Challenge['language'],
    stack: (row.stack as string) || undefined,
    sourceCode: (row.source_code as string) || undefined,
    sourceFilename: (row.source_filename as string) || undefined,
    constraints: (row.constraints as string) || undefined,
    expectedBehaviour: (row.expected_behaviour as string) || undefined,
    repo: parse(row.repo_json, undefined),
    issue: parse(row.issue_json, undefined),
    examples: parse(row.examples_json, []),
  }
}

export function mapCandidate(row: Row): Candidate {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    roundIndex: Number(row.round_idx),
    mockKey: String(row.mock_key || ''),
    title: String(row.title),
    family: String(row.family || ''),
    summary: String(row.summary || ''),
    difference: String(row.difference || ''),
    code: String(row.code),
    filename: String(row.filename || 'code.txt'),
    codeLang: (row.code_lang as Candidate['codeLang']) || 'tsx',
    stats: parse(row.stats_json, []),
    tags: parse(row.tags_json, []),
    strengths: parse(row.strengths_json, []),
    tradeoffs: parse(row.tradeoffs_json, []),
    parentId: (row.parent_id as string) || undefined,
    pattern: (row.pattern as string) || undefined,
    origin: (row.origin as Candidate['origin']) || 'generated',
    codeStage: row.code_stage === 'sample' ? 'sample' : 'full',
    currentVersion: Number(row.current_version || 1),
  }
}

export function mapRound(row: Row, candidateIds: string[], decisions: Record<string, Decision>, reports: Record<string, ValidationReport>): Round {
  return {
    index: Number(row.idx),
    kind: row.kind as Round['kind'],
    prompt: (row.prompt as string) || undefined,
    candidateIds,
    decisions,
    selectedIds: parse(row.selected_ids_json, []),
    reports,
    status: row.status as Round['status'],
    createdAt: String(row.created_at),
  }
}

export function mapSession(
  row: Row,
  challenge: Challenge,
  rounds: Round[],
  context?: Session['context'],
  messages?: Session['messages'],
): Session {
  return {
    id: String(row.id),
    number: Number(row.number),
    challengeId: String(row.challenge_id),
    challenge,
    rounds,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    status: row.status as Session['status'],
    finalCandidateId: (row.final_implementation_id as string) || undefined,
    shipped: parse<Shipment | undefined>(row.shipped_json, undefined),
    stage: (row.stage as Session['stage']) || undefined,
    context,
    messages,
  }
}

export function mapSaved(row: Row): SavedItem {
  return {
    candidateId: String(row.implementation_id),
    savedAt: String(row.saved_at),
    via: row.via as SavedItem['via'],
  }
}
