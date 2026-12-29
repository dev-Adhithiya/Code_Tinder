import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { del, get, head, put } from "@vercel/blob";
import { openDb, type Db } from "./db.ts";

const DB_BLOB = "code-tinder/db.sqlite";
const LOCK_BLOB = "code-tinder/lock.json";
const LOCK_STALE_MS = 320_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function messageOf(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

async function readBlob(pathname: string) {
  const file = await get(pathname, { access: "private", useCache: false });
  if (!file?.stream) return null;
  const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
  return { bytes, etag: file.blob.etag };
}

async function acquireLock() {
  const started = Date.now();
  while (Date.now() - started < 25_000) {
    const id = randomBytes(8).toString("hex");
    try {
      const created = await put(LOCK_BLOB, JSON.stringify({ id, at: Date.now() }), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "application/json",
      });
      return created.etag;
    } catch (err) {
      const existing = await head(LOCK_BLOB).catch(() => null);
      if (!existing) {
        await sleep(80);
        continue;
      }
      const age = Date.now() - new Date(existing.uploadedAt).getTime();
      if (age > LOCK_STALE_MS) {
        await del(LOCK_BLOB, { ifMatch: existing.etag }).catch(() => undefined);
        continue;
      }
      if (!/exist|conflict|precondition/i.test(messageOf(err)) && age < 1000) {
        throw err;
      }
      await sleep(120);
    }
  }
  throw new Error("The account store is busy. Try again.");
}

async function releaseLock(etag: string) {
  await del(LOCK_BLOB, { ifMatch: etag }).catch(() => undefined);
}

export async function withSharedDb<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const lockEtag = await acquireLock();
  const localPath = `/tmp/code-tinder-${randomBytes(6).toString("hex")}.sqlite`;
  let db: Db | null = null;
  try {
    const current = await readBlob(DB_BLOB);
    if (current) fs.writeFileSync(localPath, current.bytes);
    db = openDb(localPath, "DELETE");
    const result = await work(db);
    db.close();
    db = null;
    const bytes = fs.readFileSync(localPath);
    if (current) {
      await put(DB_BLOB, bytes, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        ifMatch: current.etag,
        contentType: "application/vnd.sqlite3",
      });
    } else {
      await put(DB_BLOB, bytes, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "application/vnd.sqlite3",
      });
    }
    return result;
  } finally {
    try {
      db?.close();
    } catch {
      /* already closed */
    }
    fs.rmSync(localPath, { force: true });
    fs.rmSync(`${localPath}-wal`, { force: true });
    fs.rmSync(`${localPath}-shm`, { force: true });
    await releaseLock(lockEtag);
  }
}
