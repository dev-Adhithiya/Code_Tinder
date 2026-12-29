import { afterEach, describe, expect, it } from "vitest";
import { openDb } from "../src/db.ts";
import { cosineSimilarity, embedTaste } from "../src/memory/embed.ts";
import { MemoryEngine } from "../src/memory/engine.ts";
import { extractTasteSignals } from "../src/memory/extract.ts";
import { bindPineconeSettings, resetPineconeSettingsForTests } from "../src/memory/settings.ts";
import type { Candidate } from "../../src/lib/types.ts";
import { enablePineconeEnv, installProviderFetch, resetProviderMocks } from "./helpers.ts";

const originalKey = process.env.PINECONE_API_KEY;
const originalHost = process.env.PINECONE_HOST;
const originalFetch = globalThis.fetch;

afterEach(() => {
  if (originalKey === undefined) delete process.env.PINECONE_API_KEY;
  else process.env.PINECONE_API_KEY = originalKey;
  if (originalHost === undefined) delete process.env.PINECONE_HOST;
  else process.env.PINECONE_HOST = originalHost;
  globalThis.fetch = originalFetch;
  resetPineconeSettingsForTests();
  resetProviderMocks();
});

function engine() {
  enablePineconeEnv();
  resetProviderMocks();
  installProviderFetch(originalFetch);
  const db = openDb(":memory:");
  bindPineconeSettings(db);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    "usr_a",
    "a@example.com",
    "x",
    "Ada",
    "2026-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
  );
  db.prepare(
    "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    "usr_b",
    "b@example.com",
    "x",
    "Bob",
    "2026-01-01T00:00:00.000Z",
    "2026-01-01T00:00:00.000Z",
  );
  return { db, memory: new MemoryEngine(db) };
}

function candidate(
  partial: Partial<Candidate> & Pick<Candidate, "id" | "title" | "code">,
): Candidate {
  return {
    sessionId: "sesn",
    roundIndex: 0,
    mockKey: partial.id,
    family: partial.family || "Demo",
    summary: partial.summary || partial.title,
    difference: "",
    filename: "demo.ts",
    codeLang: "tsx",
    stats: [],
    tags: partial.tags || [],
    strengths: [],
    tradeoffs: [],
    ...partial,
  };
}

describe("pinecone taste memory", () => {
  it("ranks similar hashed embeddings above unrelated ones with cosine similarity", () => {
    const modular = embedTaste({
      text: "modular readable helpers with explicit error handling and guard clauses",
      traits: ["modular", "readable", "error-handling"],
      language: "typescript",
    });
    const similar = embedTaste({
      text: "readable modular functions, guard clauses, explicit error handling",
      traits: ["modular", "readable", "error-handling"],
      language: "typescript",
    });
    const unrelated = embedTaste({
      text: "animated landing page with bouncing mascot and decorative gradients",
      traits: ["animated", "delightful"],
      language: "typescript",
    });
    expect(cosineSimilarity(modular, similar)).toBeGreaterThan(
      cosineSimilarity(modular, unrelated),
    );
    expect(cosineSimilarity(modular, modular)).toBeGreaterThan(0.99);
  });

  it("filters retrieval by user and language metadata", async () => {
    const { memory } = engine();
    await memory.ingestPastPr({
      userId: "usr_a",
      title: "Typed cart guards",
      description: "Modular TypeScript guards for empty quantity",
      code: "export function total(qty: number) { if (!Number.isFinite(qty) || qty < 0) return 0; return qty }",
      language: "typescript",
    });
    await memory.ingestPastPr({
      userId: "usr_a",
      title: "Python pager",
      description: "Python pagination helper",
      code: "def page(items, cursor):\n    return items[cursor:cursor+10]",
      language: "python",
    });
    await memory.ingestPastPr({
      userId: "usr_b",
      title: "Secret Bob style",
      description: "Bob prefers animated one-liners",
      code: "const x = 1",
      language: "typescript",
    });

    const hits = await memory.query("usr_a", "typed modular cart guard", "typescript", 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((hit) => hit.memory.userId === "usr_a")).toBe(true);
    expect(hits.every((hit) => hit.memory.language === "typescript")).toBe(true);
    expect(hits.some((hit) => hit.memory.title.includes("Bob"))).toBe(false);
  });

  it("ingests swipes, validations, and past PRs into an inspectable profile", async () => {
    const { memory } = engine();
    const liked = candidate({
      id: "imp_like",
      title: "Modular guard clauses",
      summary: "Readable helpers with explicit validation",
      tags: ["Modular", "Readable", "Defensive"],
      code: "export function parse(qty: string) {\n  if (!qty) return 0\n  const n = Number(qty)\n  if (!Number.isFinite(n) || n < 0) return 0\n  return n\n}\n",
    });
    const rejected = candidate({
      id: "imp_reject",
      title: "Animated one-liner",
      summary: "Tiny animated snippet",
      tags: ["Animated", "Concise"],
      code: "const total = qty * price",
    });
    await memory.ingestSwipe("usr_a", liked, "like", "typescript");
    await memory.ingestSwipe("usr_a", rejected, "reject", "typescript");
    await memory.ingestValidation("usr_a", liked, "SURVIVED", "typescript");
    await memory.ingestPastPr({
      userId: "usr_a",
      title: "Prefer modular validation",
      description: "Past PR used modular helpers and explicit error handling",
      diff: '+ export function guard(n: number) {\n+   if (!Number.isFinite(n)) throw new Error("bad")\n+   return n\n+ }',
      language: "typescript",
    });

    const profile = memory.profile("usr_a");
    expect(profile.backendMode).toBe("pinecone");
    expect(profile.memoryCount).toBe(4);
    expect(profile.swipeCount).toBe(2);
    expect(profile.prCount).toBe(1);
    expect(profile.preferredTraits.length).toBeGreaterThan(0);
    expect(profile.avoidedTraits.length).toBeGreaterThan(0);
    expect(profile.preferredTraits.some((trait) => profile.avoidedTraits.includes(trait))).toBe(false);
    expect(profile.preferredTraits).not.toContain("no-error-handling");
    expect(memory.listEntries("usr_a")).toHaveLength(4);
    expect(
      extractTasteSignals({ code: liked.code, tags: liked.tags, language: "typescript" }).traits,
    ).toContain("modular");
  });

  it("never returns another user's memories", async () => {
    const { memory } = engine();
    await memory.ingestPastPr({
      userId: "usr_a",
      title: "Ada modular PR",
      description: "Ada wants modular readable TypeScript",
      code: "export function add(a: number, b: number) { return a + b }",
      language: "typescript",
    });
    expect(memory.profile("usr_b").memoryCount).toBe(0);
    expect(memory.listEntries("usr_b")).toEqual([]);
    const hits = await memory.query("usr_b", "modular readable typescript", "typescript", 5);
    expect(hits).toEqual([]);
  });

  it("requires Pinecone instead of matching local vectors", async () => {
    delete process.env.PINECONE_API_KEY;
    delete process.env.PINECONE_HOST;
    resetPineconeSettingsForTests();
    const db = openDb(":memory:");
    bindPineconeSettings(db);
    db.prepare(
      "INSERT INTO users (id, email, password_hash, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run("usr_a", "a@example.com", "x", "Ada", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
    const memory = new MemoryEngine(db);
    await expect(
      memory.ingestPastPr({
        userId: "usr_a",
        title: "Needs Pinecone",
        description: "Local vectors must not be used",
        code: "export function add(a: number, b: number) { return a + b }",
        language: "typescript",
      }),
    ).rejects.toMatchObject({ status: 503, code: "PINECONE_NOT_CONFIGURED" });
  });
});
