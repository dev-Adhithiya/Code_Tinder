import type { Candidate, Challenge, Decision, ExecutionValidation, SavedItem, Session, SessionMessage, Shipment, TasteMatch, ValidationReport } from '../../src/lib/types.ts'
import { hashPassword, hashToken, newToken, verifyPassword } from './crypto.ts'
import type { Db } from './db.ts'
import { badRequest, conflict, HttpError, notFound, unauthorized } from './errors.ts'
import { id, nowIso } from './ids.ts'
import { mapCandidate, mapChallenge, mapRound, mapSaved, mapSession } from './mappers.ts'
import { config } from './config.ts'
import { llmEnabled } from './llm/settings.ts'
import { LANGUAGES, oneOf, WORKFLOWS } from './validate.ts'
import { expandSample, replySessionChat, runGrokBots, writeSessionContext } from './grok/bots.ts'
import { resolveSamplePlan } from './deck.ts'
import { getActiveLlmSettings } from './llm/settings.ts'
import { executeSnippet } from './execution/index.ts'
import { MemoryEngine } from './memory/engine.ts'
import { getConnection, saveConnection } from './repos/store.ts'
import { createRemoteRepo, getIssue, identifyAccount, isRepoProvider, lookupRepo, openChangeRequest, readRepoFile } from './repos/provider.ts'
import { pushImplementation, shipBranch } from './repos/ship.ts'
import { uploadImplementationToBox } from './box/client.ts'
import { boxConfigured } from './box/settings.ts'
import { applyUnifiedDiff, looksLikeDiff, pathFromDiff } from './execution/patch.ts'
import type { RepoProvider } from './repos/provider.ts'

type Row = Record<string, unknown>

export interface PublicUser {
  id: string
  email: string
  name: string
  createdAt: string
}

export interface Preferences {
  name: string
  mascot: boolean
  pokes: number
  connected: Record<string, string>
  defaultLanguage: string | null
  defaultStack: string | null
}

export interface Bootstrap {
  user: PublicUser
  preferences: Preferences
  sessions: Record<string, Session>
  sessionOrder: string[]
  candidates: Record<string, Candidate>
  saved: SavedItem[]
  achievements: Record<string, string>
}

export class Domain {
  db: Db
  memory: MemoryEngine
  private generating = new Map<string, Promise<{ candidates: Candidate[]; source: 'generated' | 'submitted' }>>()
  private expanding = new Map<string, Promise<Candidate>>()
  private contexting = new Map<string, Promise<Session>>()
  constructor(db: Db) {
    this.db = db
    this.memory = new MemoryEngine(db)
  }

  private one(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).get(...(params as never[])) as Row | undefined
  }
  private all(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).all(...(params as never[])) as Row[]
  }
  private run(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).run(...(params as never[]))
  }

  activity(userId: string, type: string, sessionId: string | null, payload?: unknown) {
    this.run(
      'INSERT INTO activity_events (id, user_id, session_id, type, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      id('act'),
      userId,
      sessionId,
      type,
      payload ? JSON.stringify(payload) : null,
      nowIso(),
    )
  }

  private publicUser(row: Row): PublicUser {
    return { id: String(row.id), email: String(row.email), name: String(row.name), createdAt: String(row.created_at) }
  }

  register(email: string, password: string, name: string) {
    const existing = this.one('SELECT id FROM users WHERE email = ?', email)
    if (existing) throw conflict('An account with that email already exists')
    const userId = id('usr')
    const t = nowIso()
    return hashPassword(password).then((passwordHash) => {
      this.run('INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', userId, email, passwordHash, name, t, t)
      this.run(
        'INSERT INTO user_preferences (user_id, mascot, connected_json, pokes, updated_at) VALUES (?, 1, ?, 0, ?)',
        userId,
        '{}',
        t,
      )
      this.activity(userId, 'user.registered', null)
      return this.createAuthSession(userId)
    })
  }

  async login(email: string, password: string) {
    const row = this.one('SELECT * FROM users WHERE email = ?', email)
    if (!row) throw unauthorized('Email or password is incorrect')
    const ok = await verifyPassword(password, String(row.password_hash))
    if (!ok) throw unauthorized('Email or password is incorrect')
    this.activity(String(row.id), 'user.login', null)
    return this.createAuthSession(String(row.id))
  }

  createAuthSession(userId: string) {
    const token = newToken()
    const t = nowIso()
    const expires = new Date(Date.now() + config.sessionTtlMs).toISOString()
    this.run(
      'INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)',
      id('ses'),
      userId,
      hashToken(token),
      expires,
      t,
      t,
    )
    return { token, user: this.getUser(userId) }
  }

  userFromToken(token: string | undefined) {
    if (!token) return null
    const row = this.one('SELECT * FROM auth_sessions WHERE token_hash = ?', hashToken(token))
    if (!row) return null
    if (String(row.expires_at) <= nowIso()) {
      this.run('DELETE FROM auth_sessions WHERE id = ?', row.id)
      return null
    }
    this.run('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?', nowIso(), row.id)
    return String(row.user_id)
  }

  logout(token: string | undefined) {
    if (!token) return
    this.run('DELETE FROM auth_sessions WHERE token_hash = ?', hashToken(token))
  }

  async changePassword(userId: string, currentPassword: string, nextPassword: string, currentToken?: string) {
    const row = this.one('SELECT password_hash FROM users WHERE id = ?', userId)
    if (!row) throw unauthorized()
    const ok = await verifyPassword(currentPassword, String(row.password_hash))
    if (!ok) throw unauthorized('Current password is incorrect')
    if (nextPassword.length < config.passwordMin || nextPassword.length > config.passwordMax) {
      throw badRequest('password is invalid')
    }
    const passwordHash = await hashPassword(nextPassword)
    this.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', passwordHash, nowIso(), userId)
    if (currentToken) {
      this.run('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?', userId, hashToken(currentToken))
    } else {
      this.run('DELETE FROM auth_sessions WHERE user_id = ?', userId)
    }
    this.activity(userId, 'user.password_changed', null)
    return { ok: true }
  }

  getUser(userId: string): PublicUser {
    const row = this.one('SELECT * FROM users WHERE id = ?', userId)
    if (!row) throw unauthorized()
    return this.publicUser(row)
  }

  getPreferences(userId: string): Preferences {
    const user = this.getUser(userId)
    const row = this.one('SELECT * FROM user_preferences WHERE user_id = ?', userId)
    return {
      name: user.name,
      mascot: row ? Boolean(row.mascot) : true,
      pokes: row ? Number(row.pokes) : 0,
      connected: row ? JSON.parse(String(row.connected_json || '{}')) : {},
      defaultLanguage: row?.default_language ? String(row.default_language) : null,
      defaultStack: row?.default_stack ? String(row.default_stack) : null,
    }
  }

  updateProfile(userId: string, patch: { name?: string; mascot?: boolean; pokes?: number; connected?: Record<string, string>; defaultLanguage?: string | null; defaultStack?: string | null }) {
    const t = nowIso()
    if (patch.name) {
      this.run('UPDATE users SET name = ?, updated_at = ? WHERE id = ?', patch.name, t, userId)
    }
    const current = this.getPreferences(userId)
    this.run(
      `UPDATE user_preferences SET mascot = ?, pokes = ?, connected_json = ?, default_language = ?, default_stack = ?, updated_at = ? WHERE user_id = ?`,
      patch.mascot === undefined ? (current.mascot ? 1 : 0) : patch.mascot ? 1 : 0,
      patch.pokes ?? current.pokes,
      JSON.stringify(patch.connected ?? current.connected),
      patch.defaultLanguage === undefined ? current.defaultLanguage : patch.defaultLanguage,
      patch.defaultStack === undefined ? current.defaultStack : patch.defaultStack,
      t,
      userId,
    )
    this.activity(userId, 'profile.updated', null, patch)
    return { user: this.getUser(userId), preferences: this.getPreferences(userId) }
  }

  private requireChallenge(userId: string, challengeId: string) {
    const row = this.one('SELECT * FROM challenges WHERE id = ? AND user_id = ?', challengeId, userId)
    if (!row) throw notFound('Challenge not found')
    return row
  }

  private requireSession(userId: string, sessionId: string) {
    const row = this.one('SELECT * FROM coding_sessions WHERE id = ? AND user_id = ?', sessionId, userId)
    if (!row) throw notFound('Session not found')
    return row
  }

  private requireImplementation(userId: string, implementationId: string) {
    const row = this.one(
      `SELECT i.* FROM implementations i JOIN coding_sessions s ON s.id = i.session_id WHERE i.id = ? AND s.user_id = ?`,
      implementationId,
      userId,
    )
    if (!row) throw notFound('Implementation not found')
    return row
  }

  async createChallenge(userId: string, input: Record<string, unknown>) {
    const kind = oneOf(input.kind, 'kind', WORKFLOWS)
    const language = oneOf(input.language, 'language', LANGUAGES)
    const description = String(input.description ?? '').trim()
    if (description.length < 6) throw badRequest('description is too short')
    let sourceCode = String(input.sourceCode ?? '')
    let sourceFilename = String(input.sourceFilename ?? '').trim()
    let repoJson: string | null = input.repo ? JSON.stringify(input.repo) : null
    let issueJson: string | null = input.issue ? JSON.stringify(input.issue) : null
    if (kind === 'code') {
      const repo = input.repo && typeof input.repo === 'object' ? (input.repo as Record<string, unknown>) : null
      if (repo && isRepoProvider(repo.provider) && String(repo.fullName || '').trim() && sourceFilename) {
        const token = getConnection(userId, repo.provider)?.token
        const connected = await lookupRepo(repo.provider, String(repo.fullName), token)
        if (connected.private && !token) throw unauthorized('Save a provider token before reading a private repository')
        sourceCode = await readRepoFile(repo.provider, connected.fullName, token, connected.defaultBranch, sourceFilename)
        repoJson = JSON.stringify({
          provider: connected.provider,
          fullName: connected.fullName,
          defaultBranch: connected.defaultBranch,
          language: connected.language,
          url: connected.url,
        })
      }
      if (sourceCode.trim().length < 8) throw badRequest('Pick a repository file or paste the existing code')
    }
    if (kind === 'pr') {
      const repo = input.repo && typeof input.repo === 'object' ? (input.repo as Record<string, unknown>) : null
      const issue = input.issue && typeof input.issue === 'object' ? (input.issue as Record<string, unknown>) : null
      if (!repo || !isRepoProvider(repo.provider) || !String(repo.fullName || '').trim()) throw badRequest('A connected repository is required')
      if (!issue || !Number.isInteger(Number(issue.number)) || String(issue.title || '').trim().length < 1) throw badRequest('An issue is required')
      const token = getConnection(userId, repo.provider)?.token
      const connected = await lookupRepo(repo.provider, String(repo.fullName), token)
      if (connected.private && !token) throw unauthorized('Save a provider token before reading a private repository')
      const matched = await getIssue(repo.provider, connected.fullName, Number(issue.number), token)
      repoJson = JSON.stringify({
        provider: connected.provider,
        fullName: connected.fullName,
        defaultBranch: connected.defaultBranch,
        language: connected.language,
        url: connected.url,
      })
      issueJson = JSON.stringify({
        number: matched.number,
        title: matched.title,
        body: matched.body,
        labels: matched.labels,
        url: matched.url,
      })
    }
    const title = String(input.title ?? '').trim() || description.slice(0, 80)
    const t = nowIso()
    const challengeId = id('chl')
    this.run(
      `INSERT INTO challenges (
        id, user_id, kind, title, description, language, stack, source_code, source_filename, constraints, expected_behaviour,
        scenario, matches_scenario, repo_json, issue_json, examples_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      challengeId,
      userId,
      kind,
      title.slice(0, 160),
      description.slice(0, 8000),
      language,
      input.stack ? String(input.stack).slice(0, 40) : null,
      sourceCode ? sourceCode.slice(0, 200_000) : null,
      sourceFilename ? sourceFilename.slice(0, 120) : null,
      input.constraints ? String(input.constraints) : null,
      input.expectedBehaviour ? String(input.expectedBehaviour) : null,
      null,
      0,
      repoJson,
      issueJson,
      JSON.stringify(input.examples ?? []),
      t,
      t,
    )
    this.activity(userId, 'challenge.created', null, { challengeId, kind })
    return this.getChallenge(userId, challengeId)
  }

  getChallenge(userId: string, challengeId: string) {
    const row = this.requireChallenge(userId, challengeId)
    return { id: String(row.id), ...mapChallenge(row), createdAt: String(row.created_at), updatedAt: String(row.updated_at) }
  }

  listChallenges(userId: string) {
    return this.all('SELECT * FROM challenges WHERE user_id = ? ORDER BY updated_at DESC', userId).map((row) => ({
      id: String(row.id),
      ...mapChallenge(row),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }))
  }

  updateChallenge(userId: string, challengeId: string, patch: Record<string, unknown>) {
    this.requireChallenge(userId, challengeId)
    const current = this.getChallenge(userId, challengeId)
    const title = patch.title != null ? String(patch.title).trim().slice(0, 160) : current.title
    const description = patch.description != null ? String(patch.description).trim().slice(0, 8000) : current.description
    const language = patch.language != null ? oneOf(patch.language, 'language', LANGUAGES) : current.language
    if (!title || description.length < 6) throw badRequest('Challenge title and description are required')
    this.run(
      'UPDATE challenges SET title = ?, description = ?, language = ?, stack = ?, constraints = ?, expected_behaviour = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      title,
      description,
      language,
      patch.stack != null ? String(patch.stack) : current.stack ?? null,
      patch.constraints != null ? String(patch.constraints) : current.constraints ?? null,
      patch.expectedBehaviour != null ? String(patch.expectedBehaviour) : current.expectedBehaviour ?? null,
      nowIso(),
      challengeId,
      userId,
    )
    this.activity(userId, 'challenge.updated', null, { challengeId })
    return this.getChallenge(userId, challengeId)
  }

  createSession(userId: string, challengeId: string) {
    const challenge = mapChallenge(this.requireChallenge(userId, challengeId))
    const max = this.one('SELECT MAX(number) AS n FROM coding_sessions WHERE user_id = ?', userId)
    const number = Number(max?.n || 0) + 1
    const sessionId = id('sesn')
    const t = nowIso()
    const stage = challenge.kind === 'pr' || challenge.kind === 'code' ? 'context' : 'generating'
    this.run(
      `INSERT INTO coding_sessions (id, user_id, challenge_id, number, status, stage, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
      sessionId,
      userId,
      challengeId,
      number,
      stage,
      t,
      t,
    )
    this.run(
      `INSERT INTO rounds (id, session_id, idx, kind, status, selected_ids_json, created_at) VALUES (?, ?, 0, 'initial', 'generating', '[]', ?)`,
      id('rnd'),
      sessionId,
      t,
    )
    this.activity(userId, 'session.created', sessionId, { challengeId })
    return this.getSession(userId, sessionId)
  }

  hydrateSession(userId: string, sessionRow: Row): Session {
    const challenge = mapChallenge(this.requireChallenge(userId, String(sessionRow.challenge_id)))
    const rounds = this.all('SELECT * FROM rounds WHERE session_id = ? ORDER BY idx ASC', sessionRow.id)
    const impls = this.all('SELECT * FROM implementations WHERE session_id = ? ORDER BY created_at ASC', sessionRow.id)
    const decisions = this.all('SELECT * FROM decisions WHERE session_id = ?', sessionRow.id)
    const reports = this.all('SELECT * FROM validation_reports WHERE session_id = ?', sessionRow.id)
    const mappedRounds = rounds.map((round) => {
      const idx = Number(round.idx)
      const candidateIds = impls.filter((i) => Number(i.round_idx) === idx).map((i) => String(i.id))
      const decisionMap: Record<string, Decision> = {}
      decisions.filter((d) => Number(d.round_idx) === idx).forEach((d) => {
        decisionMap[String(d.implementation_id)] = d.decision as Decision
      })
      const reportMap: Record<string, ValidationReport> = {}
      reports.filter((r) => Number(r.round_idx) === idx).forEach((r) => {
        reportMap[String(r.implementation_id)] = JSON.parse(String(r.report_json)) as ValidationReport
      })
      return mapRound(round, candidateIds, decisionMap, reportMap)
    })
    const contextRow = this.one('SELECT brief, box_url, updated_at FROM session_contexts WHERE session_id = ?', sessionRow.id)
    const messages = this.all('SELECT id, role, content, created_at FROM session_messages WHERE session_id = ? ORDER BY created_at ASC', sessionRow.id).map((row) => ({
      id: String(row.id),
      role: row.role === 'user' ? 'user' as const : 'assistant' as const,
      content: String(row.content),
      createdAt: String(row.created_at),
    }))
    return mapSession(
      sessionRow,
      challenge,
      mappedRounds,
      contextRow
        ? { brief: String(contextRow.brief), boxUrl: contextRow.box_url ? String(contextRow.box_url) : undefined, updatedAt: String(contextRow.updated_at) }
        : undefined,
      messages,
    )
  }

  getSession(userId: string, sessionId: string) {
    return this.hydrateSession(userId, this.requireSession(userId, sessionId))
  }

  listSessions(userId: string) {
    return this.all('SELECT * FROM coding_sessions WHERE user_id = ? ORDER BY updated_at DESC', userId).map((row) => this.hydrateSession(userId, row))
  }

  updateSession(userId: string, sessionId: string, patch: { status?: Session['status']; stage?: string | null; finalCandidateId?: string | null }) {
    const row = this.requireSession(userId, sessionId)
    const status = patch.status ?? (row.status as Session['status'])
    if (!['active', 'paused', 'completed'].includes(status)) throw badRequest('status is invalid')
    const stages = new Set(['overview', 'context', 'generating', 'swipe', 'review', 'compare', 'validating', 'reveal', 'improve', 'ship', 'versions'])
    if (patch.stage != null && !stages.has(patch.stage)) throw badRequest('stage is invalid')
    this.run(
      'UPDATE coding_sessions SET status = ?, stage = ?, final_implementation_id = COALESCE(?, final_implementation_id), updated_at = ? WHERE id = ?',
      status,
      patch.stage === undefined ? row.stage : patch.stage,
      patch.finalCandidateId ?? null,
      nowIso(),
      sessionId,
    )
    if (patch.status === 'paused') this.activity(userId, 'session.paused', sessionId)
    if (patch.status === 'active' && row.status === 'paused') this.activity(userId, 'session.resumed', sessionId)
    if (patch.status === 'completed') this.activity(userId, 'session.completed', sessionId)
    return this.getSession(userId, sessionId)
  }

  startImprovement(userId: string, sessionId: string, prompt: string) {
    const session = this.getSession(userId, sessionId)
    const idx = session.rounds.length
    const t = nowIso()
    this.run(
      `INSERT INTO rounds (id, session_id, idx, kind, prompt, status, selected_ids_json, created_at) VALUES (?, ?, ?, 'improvement', ?, 'generating', '[]', ?)`,
      id('rnd'),
      sessionId,
      idx,
      prompt,
      t,
    )
    this.run(`UPDATE coding_sessions SET status = 'active', stage = 'generating', updated_at = ? WHERE id = ?`, t, sessionId)
    this.activity(userId, 'round.improvement_started', sessionId, { idx, prompt })
    return this.getSession(userId, sessionId)
  }

  private insertImplementation(sessionId: string, roundIndex: number, candidate: Omit<Candidate, 'id' | 'sessionId' | 'roundIndex'> & { id?: string; origin: Candidate['origin'] }) {
    const implId = candidate.id ?? id('imp')
    const t = nowIso()
    this.run(
      `INSERT INTO implementations (
        id, session_id, round_idx, parent_id, mock_key, title, family, summary, difference, code, filename, code_lang,
        stats_json, tags_json, strengths_json, tradeoffs_json, pattern, origin, code_stage, current_version, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      implId,
      sessionId,
      roundIndex,
      candidate.parentId ?? null,
      candidate.mockKey,
      candidate.title,
      candidate.family,
      candidate.summary,
      candidate.difference,
      candidate.code,
      candidate.filename,
      candidate.codeLang,
      JSON.stringify(candidate.stats ?? []),
      JSON.stringify(candidate.tags ?? []),
      JSON.stringify(candidate.strengths ?? []),
      JSON.stringify(candidate.tradeoffs ?? []),
      candidate.pattern ?? null,
      candidate.origin ?? 'generated',
      candidate.codeStage === 'sample' ? 'sample' : 'full',
      t,
    )
    this.run(
      `INSERT INTO implementation_versions (id, implementation_id, version, code, parent_version, restored_from, note, created_at) VALUES (?, ?, 1, ?, NULL, NULL, ?, ?)`,
      id('ver'),
      implId,
      candidate.code,
      'Initial snapshot',
      t,
    )
    return implId
  }

  isGenerating(userId: string, sessionId: string, roundIndex: number) {
    return this.generating.has(`${userId}:${sessionId}:${roundIndex}`)
  }

  async generate(userId: string, sessionId: string, roundIndex: number) {
    const key = `${userId}:${sessionId}:${roundIndex}`
    const pending = this.generating.get(key)
    if (pending) return pending
    const work = this.generateRound(userId, sessionId, roundIndex).finally(() => this.generating.delete(key))
    this.generating.set(key, work)
    return work
  }

  private existingGeneration(userId: string, sessionId: string, roundIndex: number) {
    const candidates = this.listImplementations(userId, sessionId).filter((c) => c.roundIndex === roundIndex)
    if (!candidates.length) return null
    const source = candidates.some((c) => c.origin === 'generated') ? 'generated' : 'submitted'
    return { candidates, source } as const
  }

  private async generateRound(userId: string, sessionId: string, roundIndex: number) {
    const session = this.getSession(userId, sessionId)
    const round = session.rounds.find((r) => r.index === roundIndex)
    if (!round) throw notFound('Round not found')
    const existing = this.existingGeneration(userId, sessionId, roundIndex)
    if (existing) return existing

    const challengeRow = this.requireChallenge(userId, String(this.requireSession(userId, sessionId).challenge_id))
    const challenge = mapChallenge(challengeRow)
    let previous = this.listImplementations(userId, sessionId)
    const samplePlan = resolveSamplePlan(getActiveLlmSettings().sampleCount)
    const submittedOnly = roundIndex === 0 && challenge.kind === 'code' && Boolean(challenge.sourceCode)
    if (challenge.kind === 'pr' || challenge.kind === 'code') await this.ensureSessionContext(userId, sessionId)
    const contextBrief = this.getSession(userId, sessionId).context?.brief
    const chatNotes = (this.getSession(userId, sessionId).messages || [])
      .slice(-8)
      .map((message) => `${message.role}: ${message.content}`)
      .join('\n')
    let tasteContext
    try {
      tasteContext = await this.memory.buildTasteContext(userId, challenge, round.prompt)
    } catch (err) {
      if (err instanceof HttpError && err.code === 'PINECONE_NOT_CONFIGURED') throw err
      tasteContext = await this.memory.buildTasteContextFallback(userId)
    }
    if (roundIndex > 0) {
      const liked = previous.filter((c) => session.rounds[c.roundIndex]?.decisions[c.id] === 'like' && c.codeStage === 'sample')
      for (const item of liked) await this.expandImplementation(userId, item.id)
      previous = this.listImplementations(userId, sessionId)
    }
    const drafts: Array<Omit<Candidate, 'id' | 'sessionId' | 'roundIndex'> & { origin: Candidate['origin']; tasteMatch?: TasteMatch }> = []

    if (submittedOnly && challenge.sourceCode) {
      drafts.push({
        mockKey: 'user-submitted',
        title: 'Current code',
        family: 'Your code',
        summary: 'The existing implementation before the requested feature is added.',
        difference: 'Stored exactly as the current source.',
        code: challenge.sourceCode,
        filename: challenge.sourceFilename || `submitted.${challenge.language === 'python' ? 'py' : 'ts'}`,
        codeLang: 'tsx',
        stats: [{ label: 'Origin', value: 'Submitted' }],
        tags: ['Submitted', 'Original'],
        strengths: ['This is the current code before the requested feature is added'],
        tradeoffs: [llmEnabled() ? 'Alternatives are generated by the configured LLM' : 'Add an LLM API key to generate alternatives'],
        origin: 'user',
        codeStage: 'full',
      })
    }

    let source: 'generated' | 'submitted' = 'submitted'
    if (llmEnabled()) {
      try {
        const generated = await runGrokBots({
          challenge,
          roundIndex,
          prompt: round.prompt,
          targetCount: samplePlan.target,
          minCount: samplePlan.min,
          maxCount: samplePlan.max,
          tasteContext: tasteContext.promptBlock,
          contextBrief,
          chatNotes,
          previous: previous.map((c) => ({
            id: c.id,
            title: c.title,
            summary: c.summary,
            decision: session.rounds[c.roundIndex]?.decisions[c.id],
            code: c.code.slice(0, 4000),
          })),
        })
        if (generated.length < samplePlan.min) throw new HttpError(502, 'GROK_ERROR', 'The LLM did not return enough samples')
        const parent = roundIndex > 0 ? previous.find((c) => session.rounds[c.roundIndex]?.decisions[c.id] === 'like') : undefined
        for (const item of generated) drafts.push({ ...item, parentId: parent?.id, origin: 'generated', codeStage: 'sample' })
        source = 'generated'
      } catch (err) {
        if (err instanceof HttpError) throw err
        throw new HttpError(502, 'GROK_ERROR', err instanceof Error ? err.message : 'LLM generation failed')
      }
    } else if (!drafts.length) {
      throw new HttpError(503, 'LLM_NOT_CONFIGURED', 'Add an LLM API key in settings before generating implementations')
    }

    for (const draft of drafts) {
      draft.tasteMatch = this.memory.scoreCandidate(draft, tasteContext, challenge.language)
    }

    const raced = this.existingGeneration(userId, sessionId, roundIndex)
    if (raced) return raced

    this.db.exec('BEGIN')
    const created: Candidate[] = []
    try {
      for (const draft of drafts) {
        const implId = this.insertImplementation(sessionId, roundIndex, draft)
        if (draft.tasteMatch) this.saveTasteMatch(implId, draft.tasteMatch)
        created.push(this.getImplementation(userId, implId))
      }
      this.run(`UPDATE rounds SET status = 'swiping' WHERE session_id = ? AND idx = ?`, sessionId, roundIndex)
      this.run(`UPDATE coding_sessions SET stage = 'swipe', status = 'active', updated_at = ? WHERE id = ?`, nowIso(), sessionId)
      this.db.exec('COMMIT')
    } catch (err) {
      this.db.exec('ROLLBACK')
      throw err
    }
    this.activity(userId, 'implementations.generated', sessionId, { roundIndex, count: created.length, source, targetCount: samplePlan.target ?? created.length, tasteMatches: created.map((c) => c.tasteMatch?.score ?? null) })
    return {
      candidates: created,
      source,
      tasteContext: tasteContext
        ? { matchedMemoryCount: tasteContext.matchedMemoryCount, backendMode: tasteContext.backendMode, preferredTraits: tasteContext.preferredTraits, avoidedTraits: tasteContext.avoidedTraits }
        : { matchedMemoryCount: 0, backendMode: this.memory.backendMode(), preferredTraits: [], avoidedTraits: [] },
    }
  }

  private saveTasteMatch(implementationId: string, match: TasteMatch) {
    this.run(
      `INSERT INTO implementation_taste_matches (implementation_id, score, reason, matched_memory_count) VALUES (?, ?, ?, ?)
       ON CONFLICT(implementation_id) DO UPDATE SET score = excluded.score, reason = excluded.reason, matched_memory_count = excluded.matched_memory_count`,
      implementationId,
      match.score,
      match.reason,
      match.matchedMemoryCount,
    )
  }

  private tasteMatchFor(implementationId: string): TasteMatch | undefined {
    const row = this.one('SELECT * FROM implementation_taste_matches WHERE implementation_id = ?', implementationId)
    if (!row) return undefined
    return { score: Number(row.score), reason: String(row.reason), matchedMemoryCount: Number(row.matched_memory_count) }
  }

  listImplementations(userId: string, sessionId: string) {
    this.requireSession(userId, sessionId)
    return this.all('SELECT * FROM implementations WHERE session_id = ? ORDER BY created_at ASC', sessionId).map((row) => this.withLatestValidation(mapCandidate(row)))
  }

  getImplementation(userId: string, implementationId: string) {
    return this.withLatestValidation(mapCandidate(this.requireImplementation(userId, implementationId)))
  }

  private mapValidation(row: Row): ExecutionValidation {
    return {
      id: String(row.id),
      implementationId: String(row.implementation_id),
      verdict: row.verdict as ExecutionValidation['verdict'],
      mode: row.mode as ExecutionValidation['mode'],
      stdout: String(row.stdout || ''),
      stderr: String(row.stderr || ''),
      exitCode: row.exit_code == null ? null : Number(row.exit_code),
      durationMs: Number(row.duration_ms),
      summary: String(row.summary || ''),
      language: row.language ? String(row.language) : undefined,
      createdAt: String(row.created_at),
    }
  }

  latestValidation(implementationId: string) {
    const row = this.one('SELECT * FROM execution_validations WHERE implementation_id = ? ORDER BY created_at DESC LIMIT 1', implementationId)
    return row ? this.mapValidation(row) : undefined
  }

  private withLatestValidation(candidate: Candidate): Candidate {
    const latestValidation = this.latestValidation(candidate.id)
    const tasteMatch = this.tasteMatchFor(candidate.id)
    return { ...candidate, ...(latestValidation ? { latestValidation } : {}), ...(tasteMatch ? { tasteMatch } : {}) }
  }

  listValidations(userId: string, implementationId: string) {
    this.requireImplementation(userId, implementationId)
    return this.all('SELECT * FROM execution_validations WHERE implementation_id = ? ORDER BY created_at DESC', implementationId).map((row) => this.mapValidation(row))
  }

  async expandImplementation(userId: string, implementationId: string) {
    const pending = this.expanding.get(implementationId)
    if (pending) return pending
    const work = this.expandSampleNow(userId, implementationId).finally(() => this.expanding.delete(implementationId))
    this.expanding.set(implementationId, work)
    return work
  }

  private async expandSampleNow(userId: string, implementationId: string) {
    const impl = this.requireImplementation(userId, implementationId)
    if (String(impl.code_stage || 'full') !== 'sample' || String(impl.origin) !== 'generated') {
      return this.getImplementation(userId, implementationId)
    }
    if (!llmEnabled()) throw new HttpError(503, 'LLM_NOT_CONFIGURED', 'Add an LLM API key in settings before writing the full implementation')
    const session = this.requireSession(userId, String(impl.session_id))
    const challenge = mapChallenge(this.requireChallenge(userId, String(session.challenge_id)))
    const round = this.one('SELECT prompt FROM rounds WHERE session_id = ? AND idx = ?', impl.session_id, impl.round_idx)
    let draft
    try {
      draft = await expandSample({
        challenge,
        title: String(impl.title),
        family: String(impl.family || ''),
        summary: String(impl.summary || ''),
        difference: String(impl.difference || ''),
        filename: String(impl.filename || 'implementation.txt'),
        sample: String(impl.code),
        prompt: round?.prompt ? String(round.prompt) : undefined,
        contextBrief: this.getSession(userId, String(impl.session_id)).context?.brief,
        chatNotes: (this.getSession(userId, String(impl.session_id)).messages || [])
          .slice(-8)
          .map((message) => `${message.role}: ${message.content}`)
          .join('\n'),
      })
    } catch (err) {
      if (err instanceof HttpError) throw err
      throw new HttpError(502, 'GROK_ERROR', err instanceof Error ? err.message : 'Could not write the full implementation')
    }
    const current = Number(impl.current_version)
    const next = current + 1
    const t = nowIso()
    this.run(
      `INSERT INTO implementation_versions (id, implementation_id, version, code, parent_version, restored_from, note, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
      id('ver'),
      implementationId,
      next,
      draft.code,
      current,
      'Full implementation after like',
      t,
    )
    this.run(
      `UPDATE implementations SET code = ?, current_version = ?, code_stage = 'full', stats_json = ?, strengths_json = ?, tradeoffs_json = ? WHERE id = ?`,
      draft.code,
      next,
      JSON.stringify(draft.stats),
      JSON.stringify(draft.strengths),
      JSON.stringify(draft.tradeoffs),
      implementationId,
    )
    this.run('UPDATE coding_sessions SET updated_at = ? WHERE id = ?', t, impl.session_id)
    this.activity(userId, 'implementation.expanded', String(impl.session_id), { implementationId })
    return this.getImplementation(userId, implementationId)
  }

  async validateExecution(userId: string, implementationId: string) {
    await this.expandImplementation(userId, implementationId)
    const impl = this.requireImplementation(userId, implementationId)
    const challenge = this.requireChallenge(userId, String(this.requireSession(userId, String(impl.session_id)).challenge_id))
    const runnable = await this.materializeImplementation(userId, impl, mapChallenge(challenge))
    let result
    try {
      result = await executeSnippet({
        code: runnable.code,
        filename: runnable.filename,
        language: challenge.language ? String(challenge.language) : undefined,
      })
    } catch (err) {
      if (err instanceof HttpError) throw err
      throw new HttpError(502, 'EXECUTION_ERROR', err instanceof Error ? err.message : 'Execution failed')
    }
    const validationId = id('val')
    this.run(
      `INSERT INTO execution_validations (
        id, implementation_id, user_id, verdict, mode, stdout, stderr, exit_code, duration_ms, summary, language, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      validationId,
      implementationId,
      userId,
      result.verdict,
      result.mode,
      result.stdout,
      result.stderr,
      result.exitCode,
      result.durationMs,
      result.summary,
      result.language,
      result.createdAt,
    )
    const validation = this.mapValidation(this.one('SELECT * FROM execution_validations WHERE id = ?', validationId)!)
    const report = this.reportFromExecution(implementationId, validation)
    this.recordReport(userId, String(impl.session_id), Number(impl.round_idx), report)
    this.activity(userId, 'implementation.executed', String(impl.session_id), {
      implementationId,
      verdict: validation.verdict,
      mode: validation.mode,
    })
    const candidate = this.getImplementation(userId, implementationId)
    try {
      await this.memory.ingestValidation(userId, candidate, validation.verdict, challenge.language ? String(challenge.language) : candidate.codeLang)
    } catch {
      // Taste memory must not undo a completed Sprite run.
    }
    return { validation, implementation: candidate, report }
  }

  private reportFromExecution(implementationId: string, validation: ExecutionValidation): ValidationReport {
    const status = validation.verdict === 'SURVIVED' ? 'pass' : validation.summary.toLowerCase().includes('timed out') ? 'timeout' : validation.verdict === 'BROKE' ? 'fail' : 'error'
    return {
      candidateId: implementationId,
      outcome: validation.verdict,
      tests: [
        {
          name: 'Sprite execution',
          kind: 'existing',
          input: validation.language || 'snippet',
          expected: 'exit 0',
          actual: validation.exitCode == null ? validation.verdict : `exit ${validation.exitCode}`,
          status,
          error: validation.stderr || undefined,
          ms: validation.durationMs,
        },
      ],
      summary: validation.summary,
      environment: 'Sprite remote execution',
      simulated: false,
      finishedAt: validation.createdAt,
    }
  }

  listVersions(userId: string, implementationId: string) {
    this.requireImplementation(userId, implementationId)
    return this.all('SELECT * FROM implementation_versions WHERE implementation_id = ? ORDER BY version ASC', implementationId).map((row) => ({
      id: String(row.id),
      implementationId,
      version: Number(row.version),
      code: String(row.code),
      parentVersion: row.parent_version == null ? null : Number(row.parent_version),
      restoredFrom: row.restored_from == null ? null : Number(row.restored_from),
      note: row.note ? String(row.note) : null,
      createdAt: String(row.created_at),
    }))
  }

  updateImplementationCode(userId: string, implementationId: string, code: string, note = 'Edited snapshot') {
    const impl = this.requireImplementation(userId, implementationId)
    if (!code.trim()) throw badRequest('code is required')
    if (String(impl.code) === code) return { implementation: this.getImplementation(userId, implementationId), versions: this.listVersions(userId, implementationId) }
    const current = Number(impl.current_version)
    const next = current + 1
    const t = nowIso()
    this.run(
      `INSERT INTO implementation_versions (id, implementation_id, version, code, parent_version, restored_from, note, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
      id('ver'),
      implementationId,
      next,
      code,
      current,
      note,
      t,
    )
    this.run('UPDATE implementations SET code = ?, current_version = ? WHERE id = ?', code, next, implementationId)
    this.run('UPDATE coding_sessions SET updated_at = ? WHERE id = ?', t, impl.session_id)
    this.activity(userId, 'implementation.edited', String(impl.session_id), { implementationId, version: next })
    return { implementation: this.getImplementation(userId, implementationId), versions: this.listVersions(userId, implementationId) }
  }

  restoreVersion(userId: string, implementationId: string, version: number) {
    const impl = this.requireImplementation(userId, implementationId)
    const snap = this.one('SELECT * FROM implementation_versions WHERE implementation_id = ? AND version = ?', implementationId, version)
    if (!snap) throw notFound('Version not found')
    const current = Number(impl.current_version)
    if (current === version) return { implementation: this.getImplementation(userId, implementationId), versions: this.listVersions(userId, implementationId) }
    const next = current + 1
    const t = nowIso()
    this.run(
      `INSERT INTO implementation_versions (id, implementation_id, version, code, parent_version, restored_from, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id('ver'),
      implementationId,
      next,
      snap.code,
      current,
      version,
      `Restored from version ${version}`,
      t,
    )
    this.run('UPDATE implementations SET code = ?, current_version = ? WHERE id = ?', snap.code, next, implementationId)
    this.run('UPDATE coding_sessions SET updated_at = ? WHERE id = ?', t, impl.session_id)
    this.activity(userId, 'implementation.restored', String(impl.session_id), { implementationId, from: version, to: next })
    return { implementation: this.getImplementation(userId, implementationId), versions: this.listVersions(userId, implementationId) }
  }

  async decide(userId: string, sessionId: string, roundIndex: number, implementationId: string, decision: Decision) {
    this.requireSession(userId, sessionId)
    const impl = this.requireImplementation(userId, implementationId)
    if (String(impl.session_id) !== sessionId || Number(impl.round_idx) !== roundIndex) throw badRequest('Implementation does not belong to this round')
    const round = this.one('SELECT * FROM rounds WHERE session_id = ? AND idx = ?', sessionId, roundIndex)
    if (!round) throw notFound('Round not found')
    if (round.status === 'validating' || round.status === 'validated') throw badRequest('Decisions are locked after testing starts')
    if (decision === 'like' || decision === 'save') await this.expandImplementation(userId, implementationId)
    const existing = this.one('SELECT * FROM decisions WHERE session_id = ? AND round_idx = ? AND implementation_id = ?', sessionId, roundIndex, implementationId)
    const t = nowIso()
    if (existing) {
      if (existing.decision === decision) return this.getSession(userId, sessionId)
      this.run('UPDATE decisions SET decision = ?, updated_at = ? WHERE id = ?', decision, t, existing.id)
      this.run('INSERT INTO decision_events (id, decision_id, previous, next, at) VALUES (?, ?, ?, ?, ?)', id('dev'), existing.id, existing.decision, decision, t)
    } else {
      const decisionId = id('dec')
      this.run(
        'INSERT INTO decisions (id, user_id, session_id, round_idx, implementation_id, decision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        decisionId,
        userId,
        sessionId,
        roundIndex,
        implementationId,
        decision,
        t,
        t,
      )
      this.run('INSERT INTO decision_events (id, decision_id, previous, next, at) VALUES (?, ?, NULL, ?, ?)', id('dev'), decisionId, decision, t)
    }
    if (decision === 'save') this.save(userId, implementationId, 'swipe')
    const ids = this.all('SELECT id FROM implementations WHERE session_id = ? AND round_idx = ?', sessionId, roundIndex).map((r) => String(r.id))
    const decided = this.all('SELECT implementation_id FROM decisions WHERE session_id = ? AND round_idx = ?', sessionId, roundIndex)
    if (ids.length && ids.every((cid) => decided.some((d) => d.implementation_id === cid)) && round.status === 'swiping') {
      this.run(`UPDATE rounds SET status = 'reviewing' WHERE session_id = ? AND idx = ?`, sessionId, roundIndex)
      this.run(`UPDATE coding_sessions SET stage = 'review', updated_at = ? WHERE id = ?`, t, sessionId)
    } else {
      this.run('UPDATE coding_sessions SET updated_at = ? WHERE id = ?', t, sessionId)
    }
    this.activity(userId, 'decision.recorded', sessionId, { implementationId, decision })
    const candidate = this.getImplementation(userId, implementationId)
    const challenge = this.requireChallenge(userId, String(this.requireSession(userId, sessionId).challenge_id))
    try {
      await this.memory.ingestSwipe(userId, candidate, decision, challenge.language ? String(challenge.language) : null)
    } catch {
      // The swipe is already stored. A memory outage should not fail the decision.
    }
    return this.getSession(userId, sessionId)
  }

  listDecisions(userId: string, sessionId: string) {
    this.requireSession(userId, sessionId)
    return this.all('SELECT * FROM decisions WHERE session_id = ? AND user_id = ? ORDER BY updated_at ASC', sessionId, userId).map((row) => ({
      id: String(row.id),
      sessionId,
      roundIndex: Number(row.round_idx),
      implementationId: String(row.implementation_id),
      decision: row.decision as Decision,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      history: this.all('SELECT previous, next, at FROM decision_events WHERE decision_id = ? ORDER BY at ASC', row.id).map((e) => ({
        previous: e.previous,
        next: e.next,
        at: e.at,
      })),
    }))
  }

  startValidation(userId: string, sessionId: string, roundIndex: number, idsToTest: string[]) {
    this.requireSession(userId, sessionId)
    const round = this.one('SELECT * FROM rounds WHERE session_id = ? AND idx = ?', sessionId, roundIndex)
    if (!round) throw notFound('Round not found')
    if (!idsToTest.length) throw badRequest('Select at least one implementation to test')
    const allowed = new Set(
      this.all('SELECT id FROM implementations WHERE session_id = ? AND round_idx = ?', sessionId, roundIndex).map((row) => String(row.id)),
    )
    if (idsToTest.some((id) => !allowed.has(id))) throw badRequest('Every selected implementation must belong to this round')
    const selected = [...new Set([...(JSON.parse(String(round.selected_ids_json || '[]')) as string[]), ...idsToTest])]
    this.run(`UPDATE rounds SET selected_ids_json = ?, status = 'validating' WHERE session_id = ? AND idx = ?`, JSON.stringify(selected), sessionId, roundIndex)
    this.run(`UPDATE coding_sessions SET stage = 'validating', updated_at = ? WHERE id = ?`, nowIso(), sessionId)
    this.activity(userId, 'validation.started', sessionId, { roundIndex, ids: idsToTest, simulated: false })
    return this.getSession(userId, sessionId)
  }

  recordReport(userId: string, sessionId: string, roundIndex: number, report: ValidationReport) {
    this.requireSession(userId, sessionId)
    const impl = this.requireImplementation(userId, report.candidateId)
    if (String(impl.session_id) !== sessionId || Number(impl.round_idx) !== roundIndex) {
      throw badRequest('That implementation does not belong to this round')
    }
    if (report.simulated) throw badRequest('Simulated validation reports are not accepted')
    const payload = { ...report, simulated: false }
    this.run(
      `INSERT INTO validation_reports (implementation_id, session_id, round_idx, outcome, report_json, simulated, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(implementation_id) DO UPDATE SET report_json = excluded.report_json, outcome = excluded.outcome, simulated = excluded.simulated, created_at = excluded.created_at`,
      report.candidateId,
      sessionId,
      roundIndex,
      report.outcome,
      JSON.stringify(payload),
      payload.simulated ? 1 : 0,
      nowIso(),
    )
    const round = this.one('SELECT * FROM rounds WHERE session_id = ? AND idx = ?', sessionId, roundIndex)
    const selected = JSON.parse(String(round?.selected_ids_json || '[]')) as string[]
    const reports = this.all('SELECT implementation_id FROM validation_reports WHERE session_id = ? AND round_idx = ?', sessionId, roundIndex)
    if (selected.length && selected.every((cid) => reports.some((r) => r.implementation_id === cid))) {
      this.run(`UPDATE rounds SET status = 'validated' WHERE session_id = ? AND idx = ?`, sessionId, roundIndex)
      this.run(`UPDATE coding_sessions SET stage = 'reveal', updated_at = ? WHERE id = ?`, nowIso(), sessionId)
    }
    this.activity(userId, 'validation.recorded', sessionId, { implementationId: report.candidateId, simulated: payload.simulated })
    return this.getSession(userId, sessionId)
  }

  save(userId: string, implementationId: string, via: SavedItem['via']) {
    this.requireImplementation(userId, implementationId)
    this.run(
      `INSERT INTO saved_implementations (user_id, implementation_id, saved_at, via) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, implementation_id) DO NOTHING`,
      userId,
      implementationId,
      nowIso(),
      via,
    )
    this.activity(userId, 'implementation.saved', null, { implementationId, via })
    return this.listSaved(userId)
  }

  unsave(userId: string, implementationId: string) {
    this.run('DELETE FROM saved_implementations WHERE user_id = ? AND implementation_id = ?', userId, implementationId)
    this.activity(userId, 'implementation.unsaved', null, { implementationId })
    return this.listSaved(userId)
  }

  listSaved(userId: string) {
    return this.all(
      `SELECT sv.*, i.session_id FROM saved_implementations sv
       JOIN implementations i ON i.id = sv.implementation_id
       JOIN coding_sessions s ON s.id = i.session_id
       WHERE sv.user_id = ? AND s.user_id = ?
       ORDER BY sv.saved_at DESC`,
      userId,
      userId,
    ).map((row) => ({
      ...mapSaved(row),
      implementation: this.getImplementation(userId, String(row.implementation_id)),
      session: this.getSession(userId, String(row.session_id)),
    }))
  }

  async shipToProvider(
    userId: string,
    sessionId: string,
    candidateId: string,
    provider: RepoProvider,
    kind: Shipment['kind'] = 'repo',
    options: { createNew?: boolean; repo?: string; repoName?: string } = {},
  ) {
    await this.expandImplementation(userId, candidateId)
    const session = this.getSession(userId, sessionId)
    const impl = this.requireImplementation(userId, candidateId)
    if (String(impl.session_id) !== sessionId) throw badRequest('Implementation does not belong to this session')
    const challengeRow = this.requireChallenge(userId, String(this.requireSession(userId, sessionId).challenge_id))
    const materialized = await this.materializeImplementation(userId, impl, mapChallenge(challengeRow))
    const issueNumber = session.challenge.repo?.provider === provider ? session.challenge.issue?.number : undefined
    const suffix = candidateId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'code'
    const challengeRepo = session.challenge.repo?.provider === provider ? session.challenge.repo : undefined
    const openRequest = session.challenge.kind === 'pr' || kind === 'pr' || kind === 'mr' || (session.challenge.kind === 'code' && Boolean(challengeRepo))
    if ((session.challenge.kind === 'pr' || session.challenge.kind === 'code') && session.challenge.repo && !challengeRepo) {
      throw badRequest('Ship this change to the repository attached to the session')
    }
    let fullName = challengeRepo?.fullName || options.repo?.trim() || ''
    let defaultBranch = challengeRepo?.defaultBranch
    if (options.createNew) {
      if (session.challenge.kind !== 'project' && session.challenge.repo) {
        throw badRequest('Create a new repository only for a new project')
      }
      const connection = getConnection(userId, provider)
      if (!connection?.token) throw badRequest(`${provider === 'github' ? 'GitHub' : provider === 'gitlab' ? 'GitLab' : 'Bitbucket'} access token is not saved`)
      const account = connection.account || (await identifyAccount(provider, connection.token))
      const created = await createRemoteRepo(provider, connection.token, options.repoName || session.challenge.title || 'code-tinder-project', account)
      saveConnection(userId, {
        provider,
        account: created.account || account,
        fullName: created.fullName,
        defaultBranch: created.defaultBranch,
        language: session.challenge.language || 'Unknown',
        url: created.url,
        keepToken: true,
      })
      fullName = created.fullName
      defaultBranch = created.defaultBranch
    }
    const pushed = await pushImplementation({
      userId,
      provider,
      sessionNumber: session.number,
      implementationId: candidateId,
      title: String(impl.title || 'implementation'),
      filename: materialized.filename,
      code: materialized.code,
      branch: issueNumber ? `codetinder/fix-${issueNumber}-${suffix}` : shipBranch(session.number, candidateId),
      message: issueNumber ? `Fix #${issueNumber}: ${session.challenge.title}` : session.challenge.kind === 'code' ? `Feature: ${session.challenge.title}` : undefined,
      fullName: fullName || undefined,
      defaultBranch,
    })
    if (openRequest) {
      const connection = getConnection(userId, provider)
      if (!connection?.token) throw badRequest('A repository token is required to open a pull request')
      const opened = await openChangeRequest({
        provider,
        fullName: session.challenge.repo?.fullName || pushed.fullName,
        token: connection.token,
        title: issueNumber ? `Fix #${issueNumber}: ${session.challenge.title}` : session.challenge.title,
        body: [session.context?.brief, session.challenge.issue?.body, `Shipped from Code Tinder session #${session.number}.`].filter(Boolean).join('\n\n'),
        head: pushed.branch,
        base: session.challenge.repo?.defaultBranch || connection.defaultBranch || 'main',
      })
      await this.storeSessionArtifact(userId, sessionId, `code-tinder-${session.number}-ship.md`, `${opened.url}\n${pushed.branch}\n${materialized.filename}\n`)
      return this.recordShipment(userId, sessionId, candidateId, {
        kind: opened.kind,
        label: `${pushed.fullName} · ${opened.kind === 'mr' ? 'MR' : 'PR'} #${opened.number || ''}`.trim(),
        url: opened.url,
        branch: pushed.branch,
        at: nowIso(),
      })
    }
    return this.recordShipment(userId, sessionId, candidateId, {
      kind: 'repo',
      label: `${pushed.fullName} · ${pushed.path}`,
      url: pushed.url,
      branch: pushed.branch,
      at: nowIso(),
    })
  }

  private localContextBrief(challenge: Challenge) {
    return [
      `Goal: ${challenge.title}`,
      challenge.description,
      challenge.repo ? `Repository: ${challenge.repo.fullName}` : '',
      challenge.issue ? `Issue #${challenge.issue.number}: ${challenge.issue.title}\n${challenge.issue.body}` : '',
      challenge.sourceCode ? `Current file ${challenge.sourceFilename || 'source'}:\n${challenge.sourceCode.slice(0, 4000)}` : '',
    ]
      .filter(Boolean)
      .join('\n\n')
  }

  private addMessage(sessionId: string, role: SessionMessage['role'], content: string) {
    this.run(
      'INSERT INTO session_messages (id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
      id('msg'),
      sessionId,
      role,
      content,
      nowIso(),
    )
  }

  private async storeSessionArtifact(userId: string, sessionId: string, filename: string, content: string) {
    if (!boxConfigured() || !content.trim()) return null
    try {
      return await uploadImplementationToBox(filename, content)
    } catch {
      return null
    }
  }

  async ensureSessionContext(userId: string, sessionId: string) {
    const pending = this.contexting.get(sessionId)
    if (pending) return pending
    const work = this.writeSessionContext(userId, sessionId).finally(() => this.contexting.delete(sessionId))
    this.contexting.set(sessionId, work)
    return work
  }

  private async writeSessionContext(userId: string, sessionId: string) {
    const session = this.getSession(userId, sessionId)
    if (session.context?.brief) return session
    const challenge = session.challenge
    const files: Array<{ path: string; content: string }> = []
    if (challenge.sourceCode) files.push({ path: challenge.sourceFilename || 'source', content: challenge.sourceCode })
    if (challenge.repo) {
      const token = getConnection(userId, challenge.repo.provider)?.token
      try {
        const readme = await readRepoFile(challenge.repo.provider, challenge.repo.fullName, token, challenge.repo.defaultBranch, 'README.md')
        if (readme.trim()) files.push({ path: 'README.md', content: readme })
      } catch {
        // A missing README should not block the context brief.
      }
    }
    let brief = this.localContextBrief(challenge)
    if (llmEnabled()) {
      try {
        brief = await writeSessionContext({ challenge, files })
      } catch (err) {
        if (err instanceof HttpError) throw err
        throw new HttpError(502, 'GROK_ERROR', err instanceof Error ? err.message : 'Could not write the session context')
      }
    }
    const latest = this.getSession(userId, sessionId)
    if (latest.context?.brief) return latest
    const uploaded = await this.storeSessionArtifact(userId, sessionId, `code-tinder-${session.number}-context.md`, brief)
    this.run(
      `INSERT INTO session_contexts (session_id, brief, box_file_id, box_url, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(session_id) DO UPDATE SET brief = excluded.brief, box_file_id = excluded.box_file_id, box_url = excluded.box_url, updated_at = excluded.updated_at`,
      sessionId,
      brief,
      uploaded?.id || null,
      uploaded?.url || null,
      nowIso(),
    )
    const existing = this.getSession(userId, sessionId)
    if (!(existing.messages || []).some((message) => message.role === 'assistant')) this.addMessage(sessionId, 'assistant', brief)
    this.activity(userId, 'session.context', sessionId, { boxed: Boolean(uploaded) })
    return this.getSession(userId, sessionId)
  }

  async chatSession(userId: string, sessionId: string, content: string) {
    const text = content.trim()
    if (text.length < 2) throw badRequest('Ask a question or describe the change')
    if (text.length > 4000) throw badRequest('Message is too long')
    const session = await this.ensureSessionContext(userId, sessionId)
    if (!llmEnabled()) throw new HttpError(503, 'LLM_NOT_CONFIGURED', 'Add an LLM API key before chatting about this session')
    const history = [...(session.messages || []), { role: 'user' as const, content: text }]
    let reply: string
    try {
      reply = await replySessionChat({
        challenge: session.challenge,
        brief: session.context?.brief || this.localContextBrief(session.challenge),
        messages: history.map((message) => ({ role: message.role, content: message.content })),
      })
    } catch (err) {
      if (err instanceof HttpError) throw err
      throw new HttpError(502, 'GROK_ERROR', err instanceof Error ? err.message : 'Could not continue the chat')
    }
    this.addMessage(sessionId, 'user', text)
    this.addMessage(sessionId, 'assistant', reply)
    const next = this.getSession(userId, sessionId)
    await this.storeSessionArtifact(
      userId,
      sessionId,
      `code-tinder-${next.number}-chat.md`,
      (next.messages || []).map((message) => `${message.role}: ${message.content}`).join('\n\n'),
    )
    return next
  }

  private async materializeImplementation(userId: string, impl: Row, challenge: Challenge) {
    const code = String(impl.code)
    const filename = String(impl.filename || challenge.sourceFilename || 'implementation.txt')
    if (!looksLikeDiff(code) && !filename.endsWith('.diff') && !filename.endsWith('.patch')) {
      return { code, filename }
    }
    const path = pathFromDiff(code) || challenge.sourceFilename || filename.replace(/\.(diff|patch)$/i, '')
    let original = challenge.sourceCode || ''
    if (!original && challenge.repo && path) {
      const token = getConnection(userId, challenge.repo.provider)?.token
      try {
        original = await readRepoFile(challenge.repo.provider, challenge.repo.fullName, token, challenge.repo.defaultBranch, path)
      } catch {
        original = ''
      }
    }
    const applied = applyUnifiedDiff(original, code)
    if (!applied) throw badRequest('Could not apply this patch to the original file')
    return { code: applied, filename: path || filename }
  }

  async storeImplementationInBox(userId: string, implementationId: string) {
    await this.expandImplementation(userId, implementationId)
    const impl = this.requireImplementation(userId, implementationId)
    const session = this.getSession(userId, String(impl.session_id))
    const uploaded = await uploadImplementationToBox(
      `code-tinder-${session.number}-${String(impl.filename || 'implementation.txt')}`,
      String(impl.code),
    )
    this.activity(userId, 'implementation.boxed', String(impl.session_id), { implementationId, fileId: uploaded.id })
    return { file: uploaded, implementation: this.getImplementation(userId, implementationId) }
  }

  async shipToBox(userId: string, sessionId: string, candidateId: string) {
    const impl = this.requireImplementation(userId, candidateId)
    if (String(impl.session_id) !== sessionId) throw badRequest('Implementation does not belong to this session')
    const stored = await this.storeImplementationInBox(userId, candidateId)
    return this.recordShipment(userId, sessionId, candidateId, {
      kind: 'box',
      label: stored.file.name,
      url: stored.file.url,
      at: nowIso(),
    })
  }

  async ship(userId: string, sessionId: string, candidateId: string, shipment: Shipment) {
    if (shipment.kind !== 'zip') throw badRequest('Repository shipments must be pushed through a connected provider')
    await this.expandImplementation(userId, candidateId)
    return this.recordShipment(userId, sessionId, candidateId, {
      kind: 'zip',
      label: shipment.label || 'implementation.txt',
      url: '',
      at: shipment.at || nowIso(),
    })
  }

  private recordShipment(userId: string, sessionId: string, candidateId: string, shipment: Shipment) {
    this.requireSession(userId, sessionId)
    const impl = this.requireImplementation(userId, candidateId)
    if (String(impl.session_id) !== sessionId) throw badRequest('Implementation does not belong to this session')
    if (shipment.kind !== 'zip' && shipment.kind !== 'repo' && shipment.kind !== 'pr' && shipment.kind !== 'mr' && shipment.kind !== 'box') {
      throw badRequest('Unsupported shipment')
    }
    if (shipment.kind !== 'zip' && !/^https:\/\//.test(shipment.url)) throw badRequest('A stored file must include its Box or repository URL')
    this.run(
      `UPDATE coding_sessions SET final_implementation_id = ?, shipped_json = ?, status = 'completed', stage = 'ship', updated_at = ? WHERE id = ?`,
      candidateId,
      JSON.stringify(shipment),
      nowIso(),
      sessionId,
    )
    this.activity(userId, 'session.shipped', sessionId, { candidateId, simulated: false, kind: shipment.kind, url: shipment.url || null })
    return this.getSession(userId, sessionId)
  }

  setAchievements(userId: string, achievements: Record<string, string>) {
    const t = nowIso()
    for (const [achievementId, unlockedAt] of Object.entries(achievements)) {
      this.run(
        `INSERT INTO achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id, achievement_id) DO NOTHING`,
        userId,
        achievementId,
        unlockedAt || t,
      )
    }
    return this.listAchievements(userId)
  }

  listAchievements(userId: string) {
    const out: Record<string, string> = {}
    this.all('SELECT achievement_id, unlocked_at FROM achievements WHERE user_id = ?', userId).forEach((row) => {
      out[String(row.achievement_id)] = String(row.unlocked_at)
    })
    return out
  }

  listActivity(userId: string, limit = 100) {
    return this.all('SELECT * FROM activity_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', userId, limit).map((row) => ({
      id: String(row.id),
      sessionId: row.session_id,
      type: String(row.type),
      payload: row.payload_json ? JSON.parse(String(row.payload_json)) : null,
      createdAt: String(row.created_at),
    }))
  }

  bootstrap(userId: string): Bootstrap {
    const sessionsList = this.listSessions(userId)
    const sessions: Record<string, Session> = {}
    const sessionOrder: string[] = []
    sessionsList.forEach((s) => {
      sessions[s.id] = s
      sessionOrder.push(s.id)
    })
    const candidates: Record<string, Candidate> = {}
    this.all(
      `SELECT i.* FROM implementations i JOIN coding_sessions s ON s.id = i.session_id WHERE s.user_id = ?`,
      userId,
    ).forEach((row) => {
      const c = this.withLatestValidation(mapCandidate(row))
      candidates[c.id] = c
    })
    return {
      user: this.getUser(userId),
      preferences: this.getPreferences(userId),
      sessions,
      sessionOrder,
      candidates,
      saved: this.all('SELECT * FROM saved_implementations WHERE user_id = ? ORDER BY saved_at DESC', userId).map(mapSaved),
      achievements: this.listAchievements(userId),
    }
  }

  async resetUserData(userId: string) {
    this.run('DELETE FROM coding_sessions WHERE user_id = ?', userId)
    this.run('DELETE FROM challenges WHERE user_id = ?', userId)
    this.run('DELETE FROM saved_implementations WHERE user_id = ?', userId)
    this.run('DELETE FROM achievements WHERE user_id = ?', userId)
    this.run('DELETE FROM activity_events WHERE user_id = ?', userId)
    this.run('DELETE FROM repo_connections WHERE user_id = ?', userId)
    await this.memory.reset(userId)
    this.activity(userId, 'account.data_reset', null)
    return this.bootstrap(userId)
  }

  async deleteAccount(userId: string, password: string) {
    const row = this.one('SELECT password_hash FROM users WHERE id = ?', userId)
    if (!row) throw unauthorized()
    const ok = await verifyPassword(password, String(row.password_hash))
    if (!ok) throw unauthorized('Password is incorrect')
    await this.resetUserData(userId)
    this.run('DELETE FROM auth_sessions WHERE user_id = ?', userId)
    this.run('DELETE FROM user_preferences WHERE user_id = ?', userId)
    this.run('DELETE FROM users WHERE id = ?', userId)
    return { ok: true }
  }
}
