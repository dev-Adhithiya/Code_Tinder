import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp } from "./app.ts";
import { openDb } from "./db.ts";

const db = openDb();
const handle = createApp(db);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handle(req, res);
}
