import type { Candidate, Challenge, Decision } from "../../../src/lib/types.ts";
import type { Db } from "../db.ts";
import { badRequest, HttpError, notFound } from "../errors.ts";
import { cosineSimilarity, embedTaste } from "./embed.ts";
import { candidateText, extractTasteSignals, polarityFor, summarizeSignals } from "./extract.ts";
import { MemoryStore } from "./local.ts";
import {
  pineconeDelete,
  pineconeDeleteUser,
  pineconeQuery,
  pineconeUpsert,
  type PineconeClientOptions,
} from "./pinecone.ts";
import { memoryBackendMode, pineconeConfigured } from "./settings.ts";
import type {
  MemoryOutcome,
  MemoryQueryHit,
  TasteContext,
  TasteMatch,
  TasteMemory,
  TasteProfile,
  TasteSignals,
} from "./types.ts";

export interface IngestCodeInput {
  userId: string;
  title: string;
  description?: string;
  diff?: string;
  code?: string;
  language?: string | null;
  tags?: string[];
}

const GENERIC_TRAITS = new Set(["compact", "simple", "plain", "imperative", "monolithic", "complex", "terse", "no-error-handling"]);

function tasteWeight(memory: TasteMemory) {
  if (memory.polarity === "positive") return memory.outcome === "save" ? 0.85 : 1;
  if (memory.polarity === "negative") return -1;
  return 0;
}

function rankedTraits(memories: TasteMemory[], limit = 6) {
  const scores = new Map<string, number>();
  for (const memory of memories) {
    const weight = tasteWeight(memory);
    if (!weight) continue;
    for (const trait of memory.traits) {
      const key = trait.toLowerCase();
      if (GENERIC_TRAITS.has(key)) continue;
      scores.set(key, (scores.get(key) || 0) + weight);
    }
  }
  const ranked = [...scores.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]));
  return {
    preferredTraits: ranked.filter(([, score]) => score > 0).slice(0, limit).map(([trait]) => trait),
    avoidedTraits: ranked.filter(([, score]) => score < 0).slice(0, limit).map(([trait]) => trait),
  };
}

function unique(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => (value || "").trim().toLowerCase()).filter(Boolean))];
}

export function formatTasteContext(ctx: Omit<TasteContext, "promptBlock">): string {
  if (!ctx.matchedMemoryCount) {
    return "Developer Taste Context: no stored taste memories yet. Generate diverse, valid working solutions without inventing a personal style.";
  }
  const lines = [
    "Developer Taste Context (adapt style and structure; every solution must remain a complete, valid, working implementation):",
    ctx.preferredTraits.length
      ? `Preferred traits: ${ctx.preferredTraits.join(", ")}`
      : "Preferred traits: none recorded yet",
    ctx.avoidedTraits.length
      ? `Avoided traits: ${ctx.avoidedTraits.join(", ")}`
      : "Avoided traits: none recorded yet",
  ];
  if (ctx.positive.length) {
    lines.push("Positive signals:");
    for (const item of ctx.positive)
      lines.push(
        `- [${item.outcome}] ${item.title}: ${item.summary} (${item.traits.slice(0, 6).join(", ")})`,
      );
  }
  if (ctx.negative.length) {
    lines.push("Negative signals:");
    for (const item of ctx.negative)
      lines.push(
        `- [${item.outcome}] ${item.title}: ${item.summary} (${item.traits.slice(0, 6).join(", ")})`,
      );
  }
  return lines.join("\n");
}

export class MemoryEngine {
  readonly local: MemoryStore;
  lastTasteContext: TasteContext | null = null;
  pineconeFetch: typeof fetch | undefined;

  constructor(db: Db) {
    this.local = new MemoryStore(db);
  }

  private pineconeOpts(): PineconeClientOptions {
    return this.pineconeFetch ? { fetchImpl: this.pineconeFetch } : {};
  }

  backendMode() {
    return memoryBackendMode();
  }

  private embedFromSignals(text: string, signals: TasteSignals, language?: string | null) {
    return embedTaste({
      text,
      language: language || signals.language,
      traits: signals.traits,
      tags: signals.tags,
      features: {
        modularity: signals.modularity,
        readability: signals.readability,
        errorHandling: signals.errorHandling,
        complexity: signals.complexity,
        paradigm: signals.paradigm,
      },
    });
  }

  private requirePinecone() {
    if (!pineconeConfigured()) {
      throw new HttpError(503, "PINECONE_NOT_CONFIGURED", "Add a Pinecone API key, index, and environment before using TraceMemory");
    }
  }

  private async syncUpsert(memory: TasteMemory) {
    this.requirePinecone();
    try {
      await pineconeUpsert(memory, this.pineconeOpts());
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(502, "PINECONE_ERROR", err instanceof Error ? err.message : "Pinecone upsert failed");
    }
  }

  private async syncDelete(ids: string[]) {
    this.requirePinecone();
    if (!ids.length) return;
    try {
      await pineconeDelete(ids, this.pineconeOpts());
    } catch (err) {
      throw new HttpError(502, "PINECONE_ERROR", err instanceof Error ? err.message : "Pinecone delete failed");
    }
  }

  async remember(input: {
    userId: string;
    source: TasteMemory["source"];
    sourceId?: string | null;
    outcome: MemoryOutcome;
    language?: string | null;
    title: string;
    summary?: string;
    body?: string;
    tags?: string[];
    family?: string;
    metadata?: Record<string, unknown>;
  }) {
    this.requirePinecone();
    const text = [input.title, input.summary, input.body, ...(input.tags || [])]
      .filter(Boolean)
      .join("\n");
    const signals = extractTasteSignals({
      title: input.title,
      summary: input.summary,
      code: input.body,
      language: input.language,
      tags: input.tags,
      family: input.family,
    });
    const memory = this.local.upsert({
      userId: input.userId,
      source: input.source,
      sourceId: input.sourceId,
      outcome: input.outcome,
      polarity: polarityFor(input.outcome),
      language: (input.language || signals.language || null) as string | null,
      title: input.title.slice(0, 160),
      summary: (input.summary || summarizeSignals(signals)).slice(0, 400),
      body: (input.body || "").slice(0, 20_000),
      traits: signals.traits,
      tags: signals.tags,
      metadata: { ...(input.metadata || {}), signals },
      vector: this.embedFromSignals(text, signals, input.language),
    });
    try {
      await this.syncUpsert(memory);
    } catch (err) {
      this.local.delete(memory.userId, memory.id);
      throw err;
    }
    return memory;
  }

  async ingestSwipe(
    userId: string,
    candidate: Candidate,
    decision: Decision,
    language?: string | null,
  ) {
    return this.remember({
      userId,
      source: "swipe",
      sourceId: candidate.id,
      outcome: decision,
      language,
      title: candidate.title,
      summary: candidate.summary,
      body: candidateText(candidate),
      tags: candidate.tags,
      family: candidate.family,
      metadata: { implementationId: candidate.id, family: candidate.family, decision },
    });
  }

  async ingestValidation(
    userId: string,
    candidate: Candidate,
    verdict: MemoryOutcome,
    language?: string | null,
  ) {
    return this.remember({
      userId,
      source: "validation",
      sourceId: candidate.id,
      outcome: verdict,
      language,
      title: candidate.title,
      summary: `${candidate.summary} Validation: ${verdict}`,
      body: candidateText(candidate),
      tags: candidate.tags,
      family: candidate.family,
      metadata: { implementationId: candidate.id, verdict },
    });
  }

  async ingestPastPr(input: IngestCodeInput) {
    const title = input.title.trim();
    const body = [input.description, input.diff, input.code].filter(Boolean).join("\n\n").trim();
    if (title.length < 3) throw badRequest("title is too short");
    if (body.length < 8) throw badRequest("Provide a PR description, diff, or code sample");
    return this.remember({
      userId: input.userId,
      source: "pr",
      sourceId: null,
      outcome: "pr",
      language: input.language,
      title,
      summary: (input.description || body).slice(0, 400),
      body,
      tags: input.tags,
      metadata: { kind: "past-pr" },
    });
  }

  listEntries(userId: string) {
    return this.local.list(userId).map((memory) => this.publicEntry(memory));
  }

  publicEntry(memory: TasteMemory) {
    return {
      id: memory.id,
      source: memory.source,
      outcome: memory.outcome,
      polarity: memory.polarity,
      language: memory.language,
      title: memory.title,
      summary: memory.summary,
      traits: memory.traits,
      tags: memory.tags,
      createdAt: memory.createdAt,
      updatedAt: memory.updatedAt,
    };
  }

  profile(userId: string): TasteProfile {
    const memories = this.local.listAll(userId);
    const traits = rankedTraits(memories);
    return {
      preferredTraits: traits.preferredTraits,
      avoidedTraits: traits.avoidedTraits,
      languages: unique(memories.map((memory) => memory.language)),
      prCount: memories.filter((memory) => memory.source === "pr").length,
      swipeCount: memories.filter((memory) => memory.source === "swipe").length,
      memoryCount: memories.length,
      backendMode: this.backendMode(),
    };
  }

  async deleteEntry(userId: string, memoryId: string) {
    const existing = this.local.get(userId, memoryId);
    if (!existing) throw notFound("Memory not found");
    await this.syncDelete([existing.id]);
    this.local.delete(userId, memoryId);
    return { ok: true, id: existing.id };
  }

  async reset(userId: string) {
    const existing = this.local.listAll(userId);
    if (pineconeConfigured()) {
      try {
        await pineconeDeleteUser(userId, this.pineconeOpts());
      } catch (err) {
        if (err instanceof HttpError) throw err;
        throw new HttpError(502, "PINECONE_ERROR", err instanceof Error ? err.message : "Pinecone delete failed");
      }
    }
    this.local.clear(userId);
    return { ok: true, deleted: existing.length, profile: this.profile(userId) };
  }

  async query(
    userId: string,
    text: string,
    language?: string | null,
    topK = 8,
    polarity?: TasteMemory["polarity"] | TasteMemory["polarity"][],
  ) {
    const signals = extractTasteSignals({
      title: text.slice(0, 80),
      summary: text,
      code: text,
      language,
    });
    const vector = this.embedFromSignals(text, signals, language);
    this.requirePinecone();
    try {
      const polarities = polarity ? (Array.isArray(polarity) ? polarity : [polarity]) : undefined;
      const matches = await pineconeQuery(
        { vector, userId, language, topK, polarity: polarities },
        this.pineconeOpts(),
      );
      const hits: MemoryQueryHit[] = [];
      for (const match of matches) {
        const memory = this.local.get(userId, match.id);
        if (!memory) continue;
        if (memory.userId !== userId) continue;
        hits.push({ memory, cosine: match.score, score: match.score });
      }
      return hits;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(502, "PINECONE_ERROR", err instanceof Error ? err.message : "Pinecone query failed");
    }
  }

  async buildTasteContext(
    userId: string,
    challenge: Pick<
      Challenge,
      "title" | "description" | "language" | "constraints" | "expectedBehaviour"
    >,
    prompt?: string,
  ): Promise<TasteContext> {
    const queryText = [
      challenge.title,
      challenge.description,
      challenge.constraints,
      challenge.expectedBehaviour,
      prompt,
      challenge.language,
    ]
      .filter(Boolean)
      .join("\n");
    const [positiveHits, negativeHits] = await Promise.all([
      this.query(userId, queryText, challenge.language, 6, "positive"),
      this.query(userId, queryText, challenge.language, 4, "negative"),
    ]);
    const profile = this.profile(userId);
    const ctx: Omit<TasteContext, "promptBlock"> = {
      backendMode: this.backendMode(),
      preferredTraits: profile.preferredTraits,
      avoidedTraits: profile.avoidedTraits,
      positive: positiveHits.map((hit) => ({
        title: hit.memory.title,
        summary: hit.memory.summary,
        traits: hit.memory.traits,
        outcome: hit.memory.outcome,
      })),
      negative: negativeHits.map((hit) => ({
        title: hit.memory.title,
        summary: hit.memory.summary,
        traits: hit.memory.traits,
        outcome: hit.memory.outcome,
      })),
      matchedMemoryCount: positiveHits.length + negativeHits.length,
    };
    const taste = { ...ctx, promptBlock: formatTasteContext(ctx) };
    this.lastTasteContext = taste;
    return taste;
  }

  async buildTasteContextFallback(userId: string): Promise<TasteContext> {
    const profile = this.profile(userId);
    const ctx: Omit<TasteContext, "promptBlock"> = {
      backendMode: this.backendMode(),
      preferredTraits: profile.preferredTraits,
      avoidedTraits: profile.avoidedTraits,
      positive: [],
      negative: [],
      matchedMemoryCount: 0,
    };
    const taste = { ...ctx, promptBlock: formatTasteContext(ctx) };
    this.lastTasteContext = taste;
    return taste;
  }

  scoreCandidate(
    candidate: Pick<
      Candidate,
      "title" | "summary" | "difference" | "family" | "code" | "tags" | "strengths" | "tradeoffs"
    >,
    context: TasteContext,
    language?: string | null,
  ): TasteMatch {
    if (!context.matchedMemoryCount) {
      return { score: 50, reason: "No TraceMemory yet", matchedMemoryCount: 0 };
    }
    const signals = extractTasteSignals({
      title: candidate.title,
      summary: `${candidate.summary} ${candidate.difference} ${candidate.family}`,
      code: candidate.code,
      language,
      tags: candidate.tags,
      family: candidate.family,
    });
    const vector = this.embedFromSignals(candidateText(candidate as Candidate), signals, language);
    const preferred = new Set(context.preferredTraits);
    const avoided = new Set(context.avoidedTraits);
    let traitScore = 0;
    for (const trait of signals.traits) {
      if (preferred.has(trait)) traitScore += 8;
      if (avoided.has(trait)) traitScore -= 10;
    }
    const positiveVecs = context.positive.map((item) =>
      embedTaste({
        text: `${item.title}\n${item.summary}\n${item.traits.join(" ")}`,
        traits: item.traits,
        language,
      }),
    );
    const negativeVecs = context.negative.map((item) =>
      embedTaste({
        text: `${item.title}\n${item.summary}\n${item.traits.join(" ")}`,
        traits: item.traits,
        language,
      }),
    );
    const pos = positiveVecs.length
      ? Math.max(...positiveVecs.map((item) => cosineSimilarity(vector, item)))
      : 0;
    const neg = negativeVecs.length
      ? Math.max(...negativeVecs.map((item) => cosineSimilarity(vector, item)))
      : 0;
    const raw = 50 + traitScore + pos * 28 - neg * 22;
    const score = Math.max(1, Math.min(99, Math.round(raw)));
    const matchedPreferred = signals.traits.filter((trait) => preferred.has(trait)).slice(0, 3);
    const matchedAvoided = signals.traits.filter((trait) => avoided.has(trait)).slice(0, 2);
    const reason = matchedPreferred.length
      ? `Matches ${matchedPreferred.join(", ")} from your TraceMemory`
      : matchedAvoided.length
        ? `Overlaps avoided traits: ${matchedAvoided.join(", ")}`
        : context.positive[0]
          ? `Compared with ${context.matchedMemoryCount} TraceMemory entries`
          : "Scored against stored TraceMemory";
    return { score, reason, matchedMemoryCount: context.matchedMemoryCount };
  }
}
