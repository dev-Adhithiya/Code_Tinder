import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import { Client, enablePineconeEnv, enableSpriteEnv, handleProviderRequest, installProviderFetch, resetProviderMocks, saveOwnXaiKey, saveUserSpriteKey, startTestServer, stopTestServer } from "./helpers.ts";
import { resetPineconeSettingsForTests } from "../src/memory/settings.ts";
import { resetSpriteSettingsForTests } from "../src/execution/settings.ts";

let server: Server;
let base: string;
const originalFetch = globalThis.fetch;
const originalKey = process.env.PINECONE_API_KEY;
const originalHost = process.env.PINECONE_HOST;
const originalNs = process.env.PINECONE_NAMESPACE;
const originalXai = process.env.XAI_API_KEY;

beforeEach(async () => {
  delete process.env.PINECONE_NAMESPACE;
  delete process.env.XAI_API_KEY;
  enablePineconeEnv();
  enableSpriteEnv();
  resetPineconeSettingsForTests();
  resetSpriteSettingsForTests();
  resetProviderMocks();
  installProviderFetch(originalFetch);
  const started = await startTestServer();
  server = started.server;
  base = started.base;
});

afterEach(async () => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.PINECONE_API_KEY;
  else process.env.PINECONE_API_KEY = originalKey;
  if (originalHost === undefined) delete process.env.PINECONE_HOST;
  else process.env.PINECONE_HOST = originalHost;
  if (originalNs === undefined) delete process.env.PINECONE_NAMESPACE;
  else process.env.PINECONE_NAMESPACE = originalNs;
  if (originalXai === undefined) delete process.env.XAI_API_KEY;
  else process.env.XAI_API_KEY = originalXai;
  resetPineconeSettingsForTests();
  resetSpriteSettingsForTests();
  resetProviderMocks();
  await stopTestServer(server);
});

async function register(client: Client, email: string, name = "Dev") {
  const res = await client.post("/api/auth/register", { email, password: "password1", name });
  expect(res.status).toBe(200);
  if (process.env.SPRITE_API_URL) await saveUserSpriteKey(client);
  return res.data.user;
}

describe("memory API", () => {
  it("requires authentication", async () => {
    const anon = new Client(base);
    expect((await anon.get("/api/memory/profile")).status).toBe(401);
    expect(
      (await anon.post("/api/memory/ingest-pr", { title: "Nope", description: "should fail auth" }))
        .status,
    ).toBe(401);
  });

  it("ingests a past PR, lists entries, and isolates users", async () => {
    const a = new Client(base);
    const b = new Client(base);
    await register(a, "taste-a@example.com", "Ada");
    await register(b, "taste-b@example.com", "Bob");

    const ingested = await a.post("/api/memory/ingest-pr", {
      title: "Modular cart guards",
      description: "Prefer modular TypeScript helpers with explicit validation and readable names",
      code: "export function qty(value: string) {\n  if (!value) return 0\n  const n = Number(value)\n  return Number.isFinite(n) && n > 0 ? n : 0\n}\n",
      language: "typescript",
      tags: ["Modular", "Readable", "Defensive"],
    });
    expect(ingested.status).toBe(200);
    expect(ingested.data.profile.backendMode).toBe("pinecone");
    expect(ingested.data.profile.prCount).toBe(1);
    expect(ingested.data.profile.preferredTraits.length).toBeGreaterThan(0);

    const listed = await a.get("/api/memory/entries");
    expect(listed.data.entries).toHaveLength(1);
    expect(listed.data.entries[0].title).toBe("Modular cart guards");

    const other = await b.get("/api/memory/entries");
    expect(other.data.entries).toEqual([]);
    expect((await b.get("/api/memory/profile")).data.memoryCount).toBe(0);
    expect((await b.delete(`/api/memory/entries/${listed.data.entries[0].id}`)).status).toBe(404);

    const health = await a.get("/api/health");
    expect(health.data.memory).toBe("pinecone");
    expect(health.data.phase).toBe(6);
  });

  it("records swipe and validation memories and can clear them", async () => {
    const user = new Client(base);
    await register(user, "swipe-mem@example.com");
    const challenge = await user.post("/api/challenges", {
      kind: "code",
      title: "Add helper",
      description: "Explore this add helper implementation",
      language: "javascript",
      sourceCode: 'console.log("alive")\n',
      sourceFilename: "alive.js",
    });
    const session = await user.post("/api/sessions", { challengeId: challenge.data.id });
    process.env.XAI_API_KEY = "test-key";
    await saveOwnXaiKey(user);
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      const handled = await handleProviderRequest(input, init);
      if (handled) return handled;
      if (!url.includes("/responses")) return originalFetch(input, init);
      const body = JSON.parse(String(init?.body || "{}"));
      if (body.text?.format?.name === "session_context") {
        return new Response(
          JSON.stringify({
            output_text: JSON.stringify({
              brief: "The submitted helper prints a short status line and can be changed safely.",
            }),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (body.text?.format?.name === "approach_plan") {
        const keys = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"];
        return new Response(
          JSON.stringify({
            output_text: JSON.stringify({
              approaches: keys.map((key) => ({
                key,
                title: `Approach ${key}`,
                family: key,
                summary: `${key} summary`,
                difference: `${key} is different`,
                filename: `${key}.js`,
                tags: [key],
              })),
            }),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            code: 'console.log("generated")\n',
            strengths: ["Clear"],
            tradeoffs: ["Short"],
            stats: [{ label: "Lines", value: "1" }],
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, {
      roundIndex: 0,
    });
    expect(generated.status).toBe(200);
    const first = generated.data.candidates[0];
    const second = generated.data.candidates[1];
    expect(first.tasteMatch).toBeTruthy();
    expect(typeof first.tasteMatch.score).toBe("number");

    await user.put(`/api/sessions/${session.data.id}/rounds/0/decisions/${first.id}`, {
      decision: "like",
    });
    await user.put(`/api/sessions/${session.data.id}/rounds/0/decisions/${second.id}`, {
      decision: "reject",
    });
    const validated = await user.post(`/api/implementations/${first.id}/validations`);
    expect(["SURVIVED", "BROKE", "UNCLEAR"]).toContain(validated.data.validation.verdict);

    const profile = await user.get("/api/memory/profile");
    expect(profile.data.swipeCount).toBe(2);
    expect(profile.data.memoryCount).toBeGreaterThanOrEqual(3);

    const cleared = await user.delete("/api/memory/reset");
    expect(cleared.status).toBe(200);
    expect(cleared.data.profile.memoryCount).toBe(0);
  });

  it("conditions later generation prompts and taste-match scores after PR ingest and swipes", async () => {
    process.env.XAI_API_KEY = "test-key";
    const prompts: string[] = [];
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      const handled = await handleProviderRequest(input, init);
      if (handled) return handled;
      if (!url.includes("/responses")) return originalFetch(input, init);
      const body = JSON.parse(String(init?.body || "{}"));
      prompts.push(JSON.stringify(body));
      if (body.text?.format?.name === "session_context") {
        return new Response(
          JSON.stringify({
            output_text: JSON.stringify({
              brief: "The submitted helper prints a short status line and can be changed safely.",
            }),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (body.text?.format?.name === "approach_plan") {
        const keys = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"];
        return new Response(
          JSON.stringify({
            output_text: JSON.stringify({
              approaches: keys.map((key) => ({
                key,
                title: `Approach ${key}`,
                family: key,
                summary: `${key} summary`,
                difference: `${key} is different`,
                filename: `${key}.ts`,
                tags: [key],
              })),
            }),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            code: "export function generated() { return true }\n",
            strengths: ["Clear"],
            tradeoffs: ["Short"],
            stats: [{ label: "Lines", value: "1" }],
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const user = new Client(base);
    await register(user, "personalize@example.com");
    await saveOwnXaiKey(user);
    await user.post("/api/memory/ingest-pr", {
      title: "Readable modular validators",
      description:
        "I prefer modular readable TypeScript with explicit error handling and guard clauses",
      code: 'export function parseQty(raw: string) {\n  if (!raw.trim()) return 0\n  const n = Number(raw)\n  if (!Number.isFinite(n) || n < 0) throw new Error("qty")\n  return n\n}\n',
      language: "typescript",
      tags: ["Modular", "Readable", "Defensive"],
    });

    const challenge = await user.post("/api/challenges", {
      kind: "project",
      title: "Quantity parser",
      description: "Parse cart quantity safely in TypeScript",
      language: "typescript",
    });
    const session = await user.post("/api/sessions", { challengeId: challenge.data.id });
    const generated = await user.post(`/api/sessions/${session.data.id}/generate`, {
      roundIndex: 0,
    });
    expect(generated.status).toBe(200);
    expect(generated.data.candidates.length).toBe(3);
    expect(
      generated.data.candidates.every(
        (c: { tasteMatch?: { matchedMemoryCount: number; score: number; reason: string } }) =>
          (c.tasteMatch?.matchedMemoryCount ?? 0) > 0,
      ),
    ).toBe(true);
    expect(prompts.some((prompt) => prompt.includes("Developer Taste Context"))).toBe(true);
    expect(prompts.some((prompt) => /modular|readable|error handling|guard/i.test(prompt))).toBe(
      true,
    );

    const liked = generated.data.candidates[0];
    await user.put(`/api/sessions/${session.data.id}/rounds/0/decisions/${liked.id}`, {
      decision: "like",
    });
    const profile = await user.get("/api/memory/profile");
    expect(profile.data.prCount).toBe(1);
    expect(profile.data.swipeCount).toBe(1);
  });
});

describe("mocked Pinecone HTTP", () => {
  it("upserts, queries, and deletes against the configured host with Api-Key headers", async () => {
    process.env.PINECONE_API_KEY = "pc-test-key";
    process.env.PINECONE_HOST = "taste-index.svc.pinecone.io";
    process.env.PINECONE_NAMESPACE = "code-tinder";
    resetPineconeSettingsForTests();
    await stopTestServer(server);
    const started = await startTestServer();
    server = started.server;
    base = started.base;

    const calls: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (!url.includes("taste-index.svc.pinecone.io")) return originalFetch(input, init);
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
      calls.push({ url, headers, body });
      if (url.endsWith("/query")) {
        const filter = body.filter as { userId?: { $eq?: string } };
        return new Response(
          JSON.stringify({
            matches: [{ id: "mem_missing", score: 0.9, metadata: { userId: filter?.userId?.$eq } }],
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({ upsertedCount: 1 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const user = new Client(base);
    await register(user, "pinecone@example.com");
    const health = await user.get("/api/health");
    expect(health.data.memory).toBe("pinecone");

    const ingested = await user.post("/api/memory/ingest-pr", {
      title: "Pinecone modular PR",
      description: "Store this modular TypeScript taste in Pinecone",
      code: "export function ok() { return true }",
      language: "typescript",
    });
    expect(ingested.status).toBe(200);
    expect(ingested.data.profile.backendMode).toBe("pinecone");

    const upsert = calls.find(
      (call) => call.url === "https://taste-index.svc.pinecone.io/vectors/upsert",
    );
    expect(upsert).toBeTruthy();
    expect(upsert!.headers.get("Api-Key")).toBe("pc-test-key");
    expect(upsert!.body.namespace).toBe("code-tinder");
    const vectors = upsert!.body.vectors as Array<{
      metadata: { userId: string; language: string };
    }>;
    expect(vectors[0].metadata.userId).toBeTruthy();
    expect(vectors[0].metadata.language).toBe("typescript");

    const challenge = await user.post("/api/challenges", {
      kind: "project",
      description: "A landing page for a habit tracker app",
      language: "typescript",
    });
    const session = await user.post("/api/sessions", { challengeId: challenge.data.id });
    await user.post(`/api/sessions/${session.data.id}/generate`, { roundIndex: 0 });
    const query = calls.find((call) => call.url === "https://taste-index.svc.pinecone.io/query");
    expect(query).toBeTruthy();
    expect(query!.headers.get("Api-Key")).toBe("pc-test-key");
    const filter = query!.body.filter as { userId: { $eq: string }; language: { $eq: string } };
    expect(filter.userId.$eq).toBeTruthy();
    expect(filter.language.$eq).toBe("typescript");

    const listed = await user.get("/api/memory/entries");
    const removed = await user.delete(`/api/memory/entries/${listed.data.entries[0].id}`);
    expect(removed.status).toBe(200);
    expect(calls.some((call) => call.url.endsWith("/vectors/delete"))).toBe(true);
  });

  it("surfaces a Pinecone error instead of falling back to local vectors", async () => {
    process.env.PINECONE_API_KEY = "pc-test-key";
    process.env.PINECONE_HOST = "taste-index.svc.pinecone.io";
    resetPineconeSettingsForTests();
    await stopTestServer(server);
    const started = await startTestServer();
    server = started.server;
    base = started.base;

    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (!url.includes("taste-index.svc.pinecone.io")) return originalFetch(input, init);
      return new Response(JSON.stringify({ message: "upstream down" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    };

    const user = new Client(base);
    await register(user, "pinecone-fallback@example.com");
    const ingested = await user.post("/api/memory/ingest-pr", {
      title: "Fallback modular PR",
      description: "Pinecone failure should be visible instead of a local substitute",
      code: "export function safe() { return 1 }",
      language: "typescript",
    });
    expect(ingested.status).toBe(502);
    expect(ingested.data.error.code).toBe("PINECONE_ERROR");
    const profile = await user.get("/api/memory/profile");
    expect(profile.data.memoryCount).toBe(0);
    expect(profile.data.backendMode).toBe("pinecone");
  });
});
