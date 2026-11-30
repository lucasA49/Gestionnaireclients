import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------------------------------------------------------------
//  Migrations SQL versionnées : db/migrations/NNN_nom.sql
//  - appliquées dans l'ordre, chacune dans une transaction
//  - une migration déjà appliquée ne doit JAMAIS être modifiée
//    (contrôle par somme de contrôle) : on en crée une nouvelle
// ---------------------------------------------------------------

export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/migrations')
const FILE = /^(\d{3,})_([a-z0-9_]+)\.sql$/
const LOCK_ID = 727_100_001 // verrou : empêche deux migrations simultanées

const checksum = (sql) => createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex')

export async function loadMigrations(dir = MIGRATIONS_DIR) {
  const files = (await readdir(dir)).filter((f) => FILE.test(f)).sort()
  const migrations = []
  for (const file of files) {
    const [, version, name] = file.match(FILE)
    const sql = await readFile(path.join(dir, file), 'utf8')
    migrations.push({ version, name, file, sql, checksum: checksum(sql) })
  }
  const versions = migrations.map((m) => m.version)
  const dup = versions.find((v, i) => versions.indexOf(v) !== i)
  if (dup) throw new Error(`Deux migrations ont le même numéro : ${dup}`)
  return migrations
}

async function ensureTable(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    VARCHAR(20) PRIMARY KEY,
      name       VARCHAR(200) NOT NULL,
      checksum   CHAR(64) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`)
}

/** État des migrations : appliquées, en attente, et modifiées après coup */
export async function migrationStatus(pool, dir) {
  const migrations = await loadMigrations(dir)
  await ensureTable(pool)
  const { rows } = await pool.query('SELECT version, checksum FROM schema_migrations')
  const applied = new Map(rows.map((r) => [r.version, r.checksum]))
  return {
    migrations,
    pending: migrations.filter((m) => !applied.has(m.version)),
    modified: migrations.filter((m) => applied.has(m.version) && applied.get(m.version) !== m.checksum),
    unknown: [...applied.keys()].filter((v) => !migrations.some((m) => m.version === v)),
  }
}

/** Applique les migrations en attente. Renvoie la liste des migrations appliquées. */
export async function runMigrations(pool, { dir, log = console.log } = {}) {
  const client = await pool.connect()
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID])
    const { pending, modified } = await migrationStatus(client, dir)
    if (modified.length) {
      throw new Error(
        `Migration(s) déjà appliquée(s) mais modifiée(s) depuis : ${modified.map((m) => m.file).join(', ')}.\n` +
          'Ne modifiez jamais une migration appliquée : annulez la modification et créez une nouvelle migration.',
      )
    }
    for (const m of pending) {
      log(`→ ${m.file}`)
      try {
        await client.query('BEGIN')
        await client.query(m.sql)
        await client.query('INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)', [m.version, m.name, m.checksum])
        await client.query('COMMIT')
      } catch (err) {
        await client.query('ROLLBACK')
        throw new Error(`Échec de ${m.file} (aucune modification appliquée pour ce fichier) : ${err.message}`)
      }
    }
    return pending
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {})
    client.release()
  }
}
