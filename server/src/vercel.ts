import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp } from "./app.ts";
import { withSharedDb } from "./blob-db.ts";

function holdResponse(res: ServerResponse) {
  const headers = new Map<string, number | string | readonly string[]>();
  const chunks: Buffer[] = [];
  let status = 200;
  const held = {
    headersSent: false,
    setHeader(name: string, value: number | string | readonly string[]) {
      headers.set(name, value);
      return held;
    },
    getHeader(name: string) {
      return headers.get(name);
    },
    writeHead(code: number, extra?: Record<string, string>) {
      status = code;
      if (extra) {
        for (const [name, value] of Object.entries(extra)) headers.set(name, value);
      }
      held.headersSent = true;
      return held;
    },
    write(chunk: string | Buffer) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    },
    end(chunk?: string | Buffer) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      held.headersSent = true;
      return held;
    },
  };
  return {
    held: held as unknown as ServerResponse,
    flush() {
      for (const [name, value] of headers) res.setHeader(name, value);
      res.writeHead(status);
      res.end(chunks.length ? Buffer.concat(chunks) : undefined);
    },
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const response = holdResponse(res);
  try {
    await withSharedDb(async (db) => {
      await createApp(db)(req, response.held);
    });
    response.flush();
  } catch (err) {
    const message = err instanceof Error ? err.message : "The account store failed";
    if (!res.headersSent) {
      res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ error: { code: "STORE_UNAVAILABLE", message } }));
    }
  }
}
