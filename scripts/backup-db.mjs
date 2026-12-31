import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = path.resolve(import.meta.dirname, "..");
const source = process.env.DB_PATH || process.env.DATABASE_PATH || path.join(root, "data", "code-tinder.sqlite");
const backupDir = process.env.BACKUP_DIR || path.join(root, "data", "backups");
const keep = Math.max(1, Number(process.env.BACKUP_KEEP || 7));

if (!fs.existsSync(source)) {
  console.error("Database file is missing");
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dest = path.join(backupDir, `code-tinder-${stamp}.sqlite`);

const db = new DatabaseSync(source);
try {
  db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
  db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
} finally {
  db.close();
}

const files = fs
  .readdirSync(backupDir)
  .filter((name) => name.startsWith("code-tinder-") && name.endsWith(".sqlite"))
  .sort();
for (const extra of files.slice(0, Math.max(0, files.length - keep))) {
  fs.unlinkSync(path.join(backupDir, extra));
}

console.log(`Backup written to ${dest}`);
console.log(`Keeping the newest ${keep} backups in ${backupDir}`);
