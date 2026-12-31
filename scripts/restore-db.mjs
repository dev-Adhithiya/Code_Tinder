import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = path.resolve(import.meta.dirname, "..");
const backup = process.argv[2];
const target = process.argv[3] || process.env.RESTORE_TARGET;
const live = path.resolve(process.env.DB_PATH || process.env.DATABASE_PATH || path.join(root, "data", "code-tinder.sqlite"));

if (!backup || !target) {
  console.error("Usage: node scripts/restore-db.mjs <backup.sqlite> <target.sqlite>");
  process.exit(1);
}

const source = path.resolve(backup);
const dest = path.resolve(target);
if (!fs.existsSync(source)) {
  console.error("Backup file is missing");
  process.exit(1);
}
if (dest === live && process.env.RESTORE_ALLOW_LIVE !== "1") {
  console.error("Refusing to restore over the live database. Restore into a separate file, or set RESTORE_ALLOW_LIVE=1.");
  process.exit(1);
}

fs.mkdirSync(path.dirname(dest), { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) {
  const file = dest + suffix;
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

const db = new DatabaseSync(source);
try {
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
} finally {
  db.close();
}

const restored = new DatabaseSync(dest, { readOnly: true });
try {
  const users = restored.prepare("SELECT COUNT(*) AS n FROM users").get();
  console.log(`Restored ${dest}`);
  console.log(`User rows in restored copy: ${users.n}`);
} finally {
  restored.close();
}
