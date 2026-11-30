import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openConnection } from '../config/db.js'

// ---------------------------------------------------------------
//  Migrations SQL versionnées : db/migrations/NNN_nom.sql
//  - appliquées dans l'ordre, une seule fois chacune
//  - une migration déjà appliquée ne doit JAMAIS être modifiée
//    (contrôle par somme de contrôle) : on en crée une nouvelle
//
//  ⚠️ MySQL / MariaDB valident automatiquement chaque CREATE / ALTER / DROP
//  (pas de retour arrière possible sur la structure). D'où :
//    - écrire des migrations relançables (CREATE TABLE IF NOT EXISTS, INSERT IGNORE…)
//    - une sauvegarde est faite avant d'appliquer (scripts/migrate.js)
// ---------------------------------------------------------------

export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/migrations')
const FILE = /^(\d{3,})_([a-z0-9_]+)\.sql$/
const LOCK_NAME = 'gestion_clients_migrations' // verrou : empêche deux migrations simultanées
const LOCK_TIMEOUT_S = 30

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

async function ensureTable(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    VARCHAR(20)  NOT NULL,
      name       VARCHAR(200) NOT NULL,
      \`checksum\` CHAR(64)   NOT NULL,
      applied_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (version)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
}

async function statusWith(conn, dir) {
  const migrations = await loadMigrations(dir)
  await ensureTable(conn)
  const [rows] = await conn.query('SELECT version, `checksum` FROM schema_migrations')
  const applied = new Map(rows.map((r) => [r.version, r.checksum]))
  return {
    migrations,
    pending: migrations.filter((m) => !applied.has(m.version)),
    modified: migrations.filter((m) => applied.has(m.version) && applied.get(m.version) !== m.checksum),
    unknown: [...applied.keys()].filter((v) => !migrations.some((m) => m.version === v)),
  }
}

/** État des migrations : appliquées, en attente, et modifiées après coup */
export async function migrationStatus(dir) {
  const conn = await openConnection()
  try {
    return await statusWith(conn, dir)
  } finally {
    await conn.end()
  }
}

/** Applique les migrations en attente. Renvoie la liste des migrations appliquées. */
export async function runMigrations({ dir, log = console.log } = {}) {
  // Connexion dédiée : seule connexion autorisée à exécuter un fichier SQL complet (plusieurs requêtes)
  const conn = await openConnection({ multipleStatements: true })
  try {
    const [[lock]] = await conn.query('SELECT GET_LOCK(?, ?) AS ok', [LOCK_NAME, LOCK_TIMEOUT_S])
    if (lock.ok !== 1) throw new Error('Une autre migration est déjà en cours (verrou non obtenu)')

    const { pending, modified } = await statusWith(conn, dir)
    if (modified.length) {
      throw new Error(
        `Migration(s) déjà appliquée(s) mais modifiée(s) depuis : ${modified.map((m) => m.file).join(', ')}.\n` +
          'Ne modifiez jamais une migration appliquée : annulez la modification et créez une nouvelle migration.',
      )
    }
    // Aucune migration n'est appliquée si l'une d'elles efface des données sans autorisation explicite
    pending.forEach((m) => assertSafeMigration(m))
    for (const m of pending) {
      log(`→ ${m.file}`)
      try {
        await conn.query(m.sql)
      } catch (err) {
        throw new Error(
          `Échec de ${m.file} : ${err.message}\n` +
            'Les instructions précédant l’erreur ont pu être appliquées (MySQL ne peut pas annuler un changement de structure). ' +
            'Corrigez la migration pour qu’elle soit relançable, ou restaurez la sauvegarde faite juste avant.',
        )
      }
      await conn.query('INSERT INTO schema_migrations (version, name, `checksum`) VALUES (?, ?, ?)', [m.version, m.name, m.checksum])
    }
    return pending
  } finally {
    await conn.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]).catch(() => {})
    await conn.end()
  }
}

// ---------------------------------------------------------------
//  Garde-fou : une migration ne doit jamais effacer de données par accident.
//  Instructions bloquées : DROP TABLE / DATABASE / SCHEMA / COLUMN, TRUNCATE, DELETE sans WHERE.
//  Pour une suppression VOULUE : ajouter la ligne « -- @destructive » dans le fichier ET lancer
//  la migration avec ALLOW_DESTRUCTIVE_MIGRATION=<numéro> (ex. 004) — une sauvegarde est faite avant.
// ---------------------------------------------------------------
const DESTRUCTIVE = [
  [/\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i, 'DROP TABLE / DATABASE'],
  [/\bDROP\s+COLUMN\b/i, 'DROP COLUMN'],
  [/\bALTER\s+TABLE\s+\S+\s+DROP\s+(?!INDEX|KEY|FOREIGN|CONSTRAINT|CHECK|PRIMARY)\w/i, 'ALTER TABLE … DROP (colonne)'],
  [/\bTRUNCATE\b/i, 'TRUNCATE'],
  [/\bDELETE\s+FROM\s+[`\w.]+\s*(;|$)/im, 'DELETE sans WHERE'],
]

const stripComments = (sql) => sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '').replace(/#[^\n]*/g, '')

export function destructiveStatements(sql) {
  const code = stripComments(sql)
  return DESTRUCTIVE.filter(([re]) => re.test(code)).map(([, label]) => label)
}

export function assertSafeMigration(m, env = process.env) {
  const found = destructiveStatements(m.sql)
  if (!found.length) return
  const allowed = /^--\s*@destructive\b/m.test(m.sql) && env.ALLOW_DESTRUCTIVE_MIGRATION === m.version
  if (!allowed) {
    throw new Error(
      `Migration ${m.file} bloquée : elle supprime des données (${found.join(', ')}).\n` +
        `Si c'est voulu : ajoutez « -- @destructive » dans le fichier et relancez avec ALLOW_DESTRUCTIVE_MIGRATION=${m.version}.`,
    )
  }
}
