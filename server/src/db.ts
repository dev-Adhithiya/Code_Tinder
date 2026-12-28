import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { config } from './config.ts'

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql')

export function openDb(dbPath = config.dbPath) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys = ON;')
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;')
  db.exec(fs.readFileSync(schemaPath, 'utf8'))
  return db
}

export type Db = DatabaseSync
