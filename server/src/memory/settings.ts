import type { Db } from "../db.ts";
import { badRequest } from "../errors.ts";
import { nowIso } from "../ids.ts";
import { maskApiKey } from "../llm/settings.ts";
import type { MemoryBackendMode } from "./types.ts";

export interface PineconeSettings {
  apiKey: string;
  host: string;
  indexName: string;
  namespace: string;
  source: "runtime" | "env";
}

export interface PublicPineconeSettings {
  hasApiKey: boolean;
  apiKeyPreview: string | null;
  host: string;
  indexName: string;
  namespace: string;
  source: "runtime" | "env";
  backendMode: MemoryBackendMode;
  configured: boolean;
}

export interface PineconeSettingsUpdate {
  apiKey?: unknown;
  clearApiKey?: unknown;
  host?: unknown;
  indexName?: unknown;
  namespace?: unknown;
}

interface StoredRow {
  api_key: string | null;
  host: string | null;
  index_name: string | null;
  namespace: string | null;
}

let boundDb: Db | null = null;
let stored: PineconeSettings | null = null;

function envValue(name: string) {
  return (process.env[name] || "").trim();
}

export function normalizePineconeHost(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (trimmed.length > 500) throw badRequest("Pinecone host is too long");
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw badRequest("Pinecone host is invalid");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw badRequest("Pinecone host must be http or https");
  if (url.username || url.password) throw badRequest("Pinecone host must not include credentials");
  return url.host;
}

function parseOptionalText(value: unknown, name: string, max: number) {
  if (value == null) return undefined;
  if (typeof value !== "string") throw badRequest(`${name} must be text`);
  const text = value.trim();
  if (text.length > max) throw badRequest(`${name} is too long`);
  return text;
}

function parseApiKey(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string") throw badRequest("apiKey must be text");
  const key = value.trim();
  if (key.length > 2048) throw badRequest("apiKey is too long");
  return key;
}

export function resolveEnvPineconeSettings(): PineconeSettings {
  return {
    apiKey: envValue("PINECONE_API_KEY"),
    host: envValue("PINECONE_HOST") ? normalizePineconeHost(envValue("PINECONE_HOST")) : "",
    indexName: envValue("PINECONE_INDEX"),
    namespace: envValue("PINECONE_NAMESPACE"),
    source: "env",
  };
}

function readStored(db: Db): PineconeSettings | null {
  const row = db
    .prepare("SELECT api_key, host, index_name, namespace FROM pinecone_settings WHERE id = 1")
    .get() as StoredRow | undefined;
  if (!row) return null;
  return {
    apiKey: row.api_key || "",
    host: row.host || "",
    indexName: row.index_name || "",
    namespace: row.namespace || "",
    source: "runtime",
  };
}

export function bindPineconeSettings(db: Db) {
  boundDb = db;
  stored = readStored(db);
}

export function getActivePineconeSettings(): PineconeSettings {
  const env = resolveEnvPineconeSettings();
  if (stored) {
    return {
      apiKey: stored.apiKey || env.apiKey,
      host: stored.host || env.host,
      indexName: stored.indexName || env.indexName,
      namespace: stored.namespace || env.namespace,
      source: stored.source,
    };
  }
  return env;
}

export function pineconeHost(settings = getActivePineconeSettings()) {
  if (settings.host) return settings.host;
  if (settings.indexName.includes(".")) {
    try {
      return normalizePineconeHost(settings.indexName);
    } catch {
      return "";
    }
  }
  return "";
}

export function pineconeConfigured() {
  const settings = getActivePineconeSettings();
  return Boolean(settings.apiKey && pineconeHost(settings));
}

export function memoryBackendMode(): MemoryBackendMode {
  return pineconeConfigured() ? "pinecone" : "local-vector";
}

export function publicPineconeSettings(): PublicPineconeSettings {
  const active = getActivePineconeSettings();
  return {
    hasApiKey: Boolean(active.apiKey),
    apiKeyPreview: maskApiKey(active.apiKey),
    host: active.host || pineconeHost(active),
    indexName: active.indexName,
    namespace: active.namespace,
    source: active.source,
    backendMode: memoryBackendMode(),
    configured: pineconeConfigured(),
  };
}

export function updatePineconeSettings(input: PineconeSettingsUpdate): PublicPineconeSettings {
  if (!boundDb) throw badRequest("Pinecone settings are not ready");
  const current = getActivePineconeSettings();
  const incomingKey = parseApiKey(input.apiKey);
  const clear = input.clearApiKey === true;
  const apiKey = clear ? "" : incomingKey || stored?.apiKey || "";
  const hostRaw = parseOptionalText(input.host, "host", 500);
  const indexName = parseOptionalText(input.indexName, "indexName", 200);
  const namespace = parseOptionalText(input.namespace, "namespace", 120);
  const host = hostRaw === undefined ? current.host : hostRaw ? normalizePineconeHost(hostRaw) : "";

  boundDb
    .prepare(
      `INSERT INTO pinecone_settings (id, api_key, host, index_name, namespace, updated_at)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         api_key = excluded.api_key,
         host = excluded.host,
         index_name = excluded.index_name,
         namespace = excluded.namespace,
         updated_at = excluded.updated_at`,
    )
    .run(
      apiKey || null,
      host || null,
      (indexName === undefined ? current.indexName : indexName) || null,
      (namespace === undefined ? current.namespace : namespace) || null,
      nowIso(),
    );

  stored = {
    apiKey,
    host,
    indexName: indexName === undefined ? current.indexName : indexName,
    namespace: namespace === undefined ? current.namespace : namespace,
    source: "runtime",
  };
  return publicPineconeSettings();
}

export function resetPineconeSettingsForTests() {
  boundDb = null;
  stored = null;
}
