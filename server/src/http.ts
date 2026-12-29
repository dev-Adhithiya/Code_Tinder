import type { IncomingMessage, ServerResponse } from "node:http";
import { config } from "./config.ts";
import { HttpError } from "./errors.ts";
import { applySecurityHeaders } from "./security.ts";

export type Params = Record<string, string>;

export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  params: Params;
  body: unknown;
  userId: string | null;
}

export type Handler = (ctx: Ctx) => Promise<unknown> | unknown;

interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
  auth: boolean;
}

export function json(res: ServerResponse, status: number, data: unknown) {
  applySecurityHeaders(res);
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

export function errorBody(err: unknown) {
  if (err instanceof HttpError)
    return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  console.error(err);
  return { status: 500, body: { error: { code: "INTERNAL", message: "Something went wrong" } } };
}

export function requireJsonContentType(req: IncomingMessage) {
  const length = Number(req.headers["content-length"] || 0);
  const transfer = String(req.headers["transfer-encoding"] || "");
  if (!length && !transfer) return;
  const type = String(req.headers["content-type"] || "").toLowerCase();
  if (!type.includes("application/json")) {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "JSON body required");
  }
}

async function readBody(req: IncomingMessage) {
  const parsed = (req as IncomingMessage & { body?: unknown }).body;
  if (parsed !== undefined && req.readableEnded) {
    if (parsed == null || parsed === "") return null;
    if (typeof parsed === "string") {
      try {
        return JSON.parse(parsed);
      } catch {
        throw new HttpError(400, "BAD_REQUEST", "Invalid JSON body");
      }
    }
    return parsed;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > config.jsonLimit)
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body is too large");
    chunks.push(buf);
  }
  if (!chunks.length) return null;
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "BAD_REQUEST", "Invalid JSON body");
  }
}

function compile(path: string) {
  const keys: string[] = [];
  const pattern = new RegExp(
    "^" +
      path.replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
        keys.push(key);
        return "([^/]+)";
      }) +
      "$",
  );
  return { pattern, keys };
}

export class Router {
  routes: Route[] = [];

  add(method: string, path: string, handler: Handler, auth = true) {
    const { pattern, keys } = compile(path);
    this.routes.push({ method, pattern, keys, handler, auth });
  }

  get(path: string, handler: Handler, auth = true) {
    this.add("GET", path, handler, auth);
  }
  post(path: string, handler: Handler, auth = true) {
    this.add("POST", path, handler, auth);
  }
  patch(path: string, handler: Handler, auth = true) {
    this.add("PATCH", path, handler, auth);
  }
  put(path: string, handler: Handler, auth = true) {
    this.add("PUT", path, handler, auth);
  }
  delete(path: string, handler: Handler, auth = true) {
    this.add("DELETE", path, handler, auth);
  }

  match(method: string, pathname: string) {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.pattern.exec(pathname);
      if (!m) continue;
      const params: Params = {};
      route.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      return { route, params };
    }
    return null;
  }
}

export { readBody };
