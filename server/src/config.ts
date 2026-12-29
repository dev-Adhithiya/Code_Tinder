import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const isProd = process.env.NODE_ENV === "production";

export const config = {
  port: Number(process.env.API_PORT || (isProd ? process.env.PORT : undefined) || 8787),
  host: process.env.API_HOST || (isProd ? "0.0.0.0" : "127.0.0.1"),
  dbPath:
    process.env.DB_PATH ||
    process.env.DATABASE_PATH ||
    (process.env.VERCEL
      ? "/tmp/code-tinder.sqlite"
      : path.join(root, "data", "code-tinder.sqlite")),
  cookieName: "ct_session",
  sessionTtlMs: 30 * 24 * 60 * 60 * 1000,
  passwordMin: 8,
  passwordMax: 128,
  jsonLimit: Number(process.env.JSON_BODY_LIMIT || 1_000_000),
  isProd,
  root,
};

export function grokApiKey() {
  return process.env.XAI_API_KEY || "";
}

export function grokBaseUrl() {
  return process.env.XAI_BASE_URL || "https://api.grok.com/v1";
}

export function grokModel() {
  return process.env.XAI_MODEL || "grok-4.7";
}

export function grokEnabled() {
  return Boolean(grokApiKey());
}
