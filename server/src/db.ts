import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { config } from "./config.ts";

function schemaSql() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(here, "schema.sql"),
    path.join(process.cwd(), "server", "schema.sql"),
    path.join(process.cwd(), "server", "src", "schema.sql"),
    path.join(config.root, "server", "src", "schema.sql"),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error("schema.sql is missing");
  return fs.readFileSync(found, "utf8");
}

export function openDb(dbPath = config.dbPath, journal: "WAL" | "DELETE" = "WAL") {
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (dbPath !== ":memory:") db.exec(`PRAGMA journal_mode = ${journal};`);
  db.exec(schemaSql());
  if (dbPath !== ":memory:" && journal === "DELETE") db.exec("PRAGMA journal_mode = DELETE;");
  return db;
}

export type Db = DatabaseSync;
