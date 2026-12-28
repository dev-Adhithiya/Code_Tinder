import type { Db } from "../db.ts";
import { id, nowIso } from "../ids.ts";
import { cosineSimilarity, parseVector } from "./embed.ts";
import { outcomeWeight, recencyWeight } from "./extract.ts";
import type {
  MemoryPolarity,
  MemoryQuery,
  MemoryQueryHit,
  TasteMemory,
  UpsertMemoryInput,
} from "./types.ts";

type Row = Record<string, unknown>;

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function mapMemory(row: Row): TasteMemory {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    source: row.source as TasteMemory["source"],
    sourceId: row.source_id ? String(row.source_id) : null,
    outcome: row.outcome as TasteMemory["outcome"],
    polarity: row.polarity as TasteMemory["polarity"],
    language: row.language ? String(row.language) : null,
    title: String(row.title || ""),
    summary: String(row.summary || ""),
    body: String(row.body || ""),
    traits: parseJson(row.traits_json, []),
    tags: parseJson(row.tags_json, []),
    metadata: parseJson(row.metadata_json, {}),
    vector: parseVector(row.vector_json),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at || row.created_at),
  };
}

export class LocalVectorStore {
  constructor(private db: Db) {}

  private one(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).get(...(params as never[])) as Row | undefined;
  }
  private all(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).all(...(params as never[])) as Row[];
  }
  private run(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).run(...(params as never[]));
  }

  upsert(input: UpsertMemoryInput): TasteMemory {
    const t = nowIso();
    const existing = input.sourceId
      ? this.one(
          "SELECT * FROM taste_memories WHERE user_id = ? AND source = ? AND source_id = ?",
          input.userId,
          input.source,
          input.sourceId,
        )
      : input.id
        ? this.one(
            "SELECT * FROM taste_memories WHERE id = ? AND user_id = ?",
            input.id,
            input.userId,
          )
        : undefined;
    const memoryId = existing ? String(existing.id) : input.id || id("mem");
    if (existing) {
      this.run(
        `UPDATE taste_memories SET outcome = ?, polarity = ?, language = ?, title = ?, summary = ?, body = ?, traits_json = ?, tags_json = ?, metadata_json = ?, vector_json = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        input.outcome,
        input.polarity,
        input.language ?? null,
        input.title,
        input.summary || "",
        input.body || "",
        JSON.stringify(input.traits),
        JSON.stringify(input.tags || []),
        JSON.stringify(input.metadata || {}),
        JSON.stringify(input.vector),
        t,
        memoryId,
        input.userId,
      );
    } else {
      this.run(
        `INSERT INTO taste_memories (
          id, user_id, source, source_id, outcome, polarity, language, title, summary, body, traits_json, tags_json, metadata_json, vector_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        memoryId,
        input.userId,
        input.source,
        input.sourceId ?? null,
        input.outcome,
        input.polarity,
        input.language ?? null,
        input.title,
        input.summary || "",
        input.body || "",
        JSON.stringify(input.traits),
        JSON.stringify(input.tags || []),
        JSON.stringify(input.metadata || {}),
        JSON.stringify(input.vector),
        t,
        t,
      );
    }
    return this.get(input.userId, memoryId)!;
  }

  get(userId: string, memoryId: string) {
    const row = this.one(
      "SELECT * FROM taste_memories WHERE id = ? AND user_id = ?",
      memoryId,
      userId,
    );
    return row ? mapMemory(row) : null;
  }

  list(userId: string, limit = 100) {
    return this.all(
      "SELECT * FROM taste_memories WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
      userId,
      limit,
    ).map(mapMemory);
  }

  listAll(userId: string) {
    return this.all(
      "SELECT * FROM taste_memories WHERE user_id = ? ORDER BY updated_at DESC",
      userId,
    ).map(mapMemory);
  }

  delete(userId: string, memoryId: string) {
    const existing = this.get(userId, memoryId);
    if (!existing) return null;
    this.run("DELETE FROM taste_memories WHERE id = ? AND user_id = ?", memoryId, userId);
    return existing;
  }

  clear(userId: string) {
    const existing = this.listAll(userId);
    this.run("DELETE FROM taste_memories WHERE user_id = ?", userId);
    return existing;
  }

  query(input: MemoryQuery & { vector: number[] }): MemoryQueryHit[] {
    const topK = Math.max(1, Math.min(input.topK ?? 8, 32));
    const polarities = input.polarity
      ? Array.isArray(input.polarity)
        ? input.polarity
        : [input.polarity]
      : null;
    const language = input.language?.trim().toLowerCase() || "";
    let rows = this.listAll(input.userId);
    if (language) {
      const matched = rows.filter((memory) => !memory.language || memory.language === language);
      if (matched.length) rows = matched;
    }
    if (polarities) rows = rows.filter((memory) => polarities.includes(memory.polarity));

    const hits = rows
      .map((memory) => {
        const cosine = cosineSimilarity(input.vector, memory.vector);
        const score = cosine * outcomeWeight(memory.outcome) * recencyWeight(memory.updatedAt);
        return { memory, cosine, score };
      })
      .sort((a, b) => b.score - a.score);
    return hits.slice(0, topK);
  }
}

export function matchesPolarity(memory: TasteMemory, polarity?: MemoryPolarity | MemoryPolarity[]) {
  if (!polarity) return true;
  const list = Array.isArray(polarity) ? polarity : [polarity];
  return list.includes(memory.polarity);
}
