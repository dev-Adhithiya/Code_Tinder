import { getActivePineconeSettings, pineconeHost } from "./settings.ts";
import type { MemoryPolarity, TasteMemory } from "./types.ts";

export interface PineconeMatch {
  id: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface PineconeClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function pineconeUrl(path: string) {
  const host = pineconeHost();
  if (!host) throw new Error("Pinecone host is not configured");
  return `https://${host}${path}`;
}

function headers() {
  const settings = getActivePineconeSettings();
  return {
    "Api-Key": settings.apiKey,
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Pinecone-API-Version": "2025-04",
  };
}

async function pineconeFetch(path: string, body: unknown, opts: PineconeClientOptions = {}) {
  const fetchImpl = opts.fetchImpl || fetch;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(pineconeUrl(path), {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let data: unknown = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text.slice(0, 300) };
      }
    }
    if (!res.ok) {
      const message =
        typeof data === "object" && data && "message" in data
          ? String((data as { message: unknown }).message)
          : `Pinecone HTTP ${res.status}`;
      throw new Error(message);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function namespaceBody() {
  const ns = getActivePineconeSettings().namespace;
  return ns ? { namespace: ns } : {};
}

export function pineconeMetadata(memory: TasteMemory) {
  return {
    userId: memory.userId,
    source: memory.source,
    outcome: memory.outcome,
    polarity: memory.polarity,
    language: memory.language || "",
    title: memory.title.slice(0, 200),
    traits: memory.traits.slice(0, 16),
    tags: memory.tags.slice(0, 8),
  };
}

export async function pineconeUpsert(memory: TasteMemory, opts?: PineconeClientOptions) {
  return pineconeFetch(
    "/vectors/upsert",
    {
      vectors: [{ id: memory.id, values: memory.vector, metadata: pineconeMetadata(memory) }],
      ...namespaceBody(),
    },
    opts,
  );
}

export async function pineconeQuery(
  input: {
    vector: number[];
    userId: string;
    language?: string | null;
    topK: number;
    polarity?: MemoryPolarity[];
  },
  opts?: PineconeClientOptions,
): Promise<PineconeMatch[]> {
  const filter: Record<string, unknown> = { userId: { $eq: input.userId } };
  if (input.language) filter.language = { $eq: input.language };
  if (input.polarity?.length === 1) filter.polarity = { $eq: input.polarity[0] };
  const data = (await pineconeFetch(
    "/query",
    {
      vector: input.vector,
      topK: input.topK,
      includeMetadata: true,
      filter,
      ...namespaceBody(),
    },
    opts,
  )) as { matches?: PineconeMatch[] };
  if (!Array.isArray(data.matches)) throw new Error("Pinecone query response was missing matches");
  return data.matches;
}

export async function pineconeDelete(ids: string[], opts?: PineconeClientOptions) {
  if (!ids.length) return { deleted: 0 };
  return pineconeFetch("/vectors/delete", { ids, ...namespaceBody() }, opts);
}

export async function pineconeDeleteUser(userId: string, opts?: PineconeClientOptions) {
  return pineconeFetch(
    "/vectors/delete",
    {
      filter: { userId: { $eq: userId } },
      ...namespaceBody(),
    },
    opts,
  );
}
