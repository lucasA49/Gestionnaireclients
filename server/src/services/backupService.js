import { existsSync, createWriteStream } from 'node:fs'
import { mkdir, readdir, stat, unlink, readFile } from 'node:fs/promises'
import { createGzip, gunzipSync } from 'node:zlib'
import { once } from 'node:events'
import path from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { openConnection } from '../config/db.js'
import { createDocumentsArchive, KEEP_AUTO_ARCHIVES } from './documentBackupService.js'

// ---------------------------------------------------------------
//  Sauvegardes MySQL / MariaDB en JavaScript pur (aucun outil externe) :
//  fonctionne en local, sur Hostinger (pas de mysqldump) et sur un VPS.
//  Format : fichier SQL standard compressé (.sql.gz) = structure + données,
//  restaurable par l'application (npm run db:restore) ou via phpMyAdmin.
// ---------------------------------------------------------------

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
// En production, les sauvegardes vont dans le dossier personnel du compte d'hébergement, HORS du dossier
// de l'application : chez Hostinger, chaque déploiement installe une nouvelle copie de l'application
// (hbuilds/versions/<id>) et tout ce qui est rangé à l'intérieur disparaît au déploiement suivant.
const DEFAULT_DIR = process.env.NODE_ENV === 'production' ? path.join(homedir(), 'gestion-clients-backups') : path.join(ROOT, 'backups')
export const BACKUP_DIR = process.env.BACKUP_DIR ? path.resolve(ROOT, process.env.BACKUP_DIR) : DEFAULT_DIR
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS ?? 14)
// Sauvegardes de la base (.sql.gz) et archives des documents (.tar.gz)
export const BACKUP_FILE = /^[a-z0-9_-]+-\d{8}-\d{6}\.(sql|tar)\.gz$/
const BATCH = 500 // lignes par instruction INSERT

// Connexion « brute » : valeurs relues exactement comme stockées (dates, montants en texte),
// sans les conversions pratiques de l'application -> copie fidèle à l'octet près.
const RAW = { dateStrings: true, decimalNumbers: false, supportBigNumbers: true, bigNumberStrings: true, typeCast: true }

const stamp = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
const q = (name) => `\`${String(name).replace(/`/g, '``')}\``

/** Crée une sauvegarde. label : 'auto', 'manuel', 'avant-migration'… */
export async function createBackup(label = 'manuel') {
  await mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 })
  const conn = await openConnection(RAW)
  const [[{ db }]] = await conn.query('SELECT DATABASE() AS db')
  const file = `${db.replace(/[^a-z0-9_]/gi, '').toLowerCase()}-${label}-${stamp()}.sql.gz`
  const full = path.join(BACKUP_DIR, file)

  const gzip = createGzip({ level: 9 })
  const out = createWriteStream(full, { mode: 0o600 })
  gzip.pipe(out)
  const write = async (chunk) => {
    if (!gzip.write(chunk)) await once(gzip, 'drain')
  }

  try {
    // Lecture cohérente : toutes les tables vues au même instant
    await conn.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ')
    await conn.query('START TRANSACTION WITH CONSISTENT SNAPSHOT')
    const [[{ version }]] = await conn.query('SELECT VERSION() AS version')

    await write(
      `-- Sauvegarde Gestionnaire Clients\n-- Base : ${db} — serveur ${version}\n-- Date : ${new Date().toISOString()}\n\n` +
        "SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET FOREIGN_KEY_CHECKS = 0;\nSET UNIQUE_CHECKS = 0;\n\n",
    )

    const [tables] = await conn.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
    for (const t of tables.map((r) => Object.values(r)[0])) {
      const [[create]] = await conn.query(`SHOW CREATE TABLE ${q(t)}`)
      await write(`-- Table ${t}\nDROP TABLE IF EXISTS ${q(t)};\n${create['Create Table']};\n\n`)

      const [cols] = await conn.query(`SHOW COLUMNS FROM ${q(t)}`)
      const names = cols.map((c) => c.Field)
      const order = cols.filter((c) => c.Key === 'PRI').map((c) => q(c.Field)).join(', ') || q(names[0])
      for (let offset = 0; ; offset += BATCH) {
        const [rows] = await conn.query(`SELECT * FROM ${q(t)} ORDER BY ${order} LIMIT ? OFFSET ?`, [BATCH, offset])
        if (!rows.length) break
        const values = rows.map((r) => `(${names.map((n) => conn.escape(r[n])).join(', ')})`).join(',\n  ')
        await write(`INSERT INTO ${q(t)} (${names.map(q).join(', ')}) VALUES\n  ${values};\n`)
        if (rows.length < BATCH) break
      }
      await write('\n')
    }
    await write('SET UNIQUE_CHECKS = 1;\nSET FOREIGN_KEY_CHECKS = 1;\n')
    await conn.query('COMMIT')
    gzip.end()
    await once(out, 'finish')
  } catch (err) {
    gzip.destroy()
    out.destroy()
    await unlink(full).catch(() => {})
    throw err
  } finally {
    await conn.end().catch(() => {})
  }

  const { size } = await stat(full)
  return { file, size, created_at: new Date().toISOString() }
}

export async function listBackups() {
  if (!existsSync(BACKUP_DIR)) return []
  const files = (await readdir(BACKUP_DIR)).filter((f) => BACKUP_FILE.test(f))
  const items = await Promise.all(
    files.map(async (file) => {
      const s = await stat(path.join(BACKUP_DIR, file))
      return { file, size: s.size, created_at: s.mtime.toISOString() }
    }),
  )
  return items.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

/** Archive des documents clients, rangée avec les sauvegardes de la base */
export const createDocumentsBackup = (options) => createDocumentsArchive(BACKUP_DIR, options)

/** Supprime les sauvegardes automatiques plus anciennes que la durée de rétention */
export async function pruneBackups() {
  const limit = Date.now() - RETENTION_DAYS * 86400000
  const removed = []
  // Archives automatiques des documents (volumineuses) : seules les plus récentes sont gardées
  const docArchives = (await listBackups()).filter((b) => b.file.startsWith('documents-auto-'))
  for (const b of docArchives.slice(KEEP_AUTO_ARCHIVES)) {
    await unlink(path.join(BACKUP_DIR, b.file))
    removed.push(b.file)
  }
  for (const b of await listBackups()) {
    // seules les sauvegardes automatiques (nuit, démarrage) expirent ; les manuelles sont conservées
    if ((b.file.includes('-auto-') || b.file.includes('-demarrage-')) && new Date(b.created_at).getTime() < limit) {
      await unlink(path.join(BACKUP_DIR, b.file))
      removed.push(b.file)
    }
  }
  return removed
}

/**
 * Restaure une sauvegarde : REMPLACE toutes les tables présentes dans le fichier.
 * (MySQL ne permet pas d'annuler un changement de structure : faites une sauvegarde avant — le script s'en charge.)
 */
export async function restoreBackup(file) {
  if (!BACKUP_FILE.test(file) || !file.endsWith('.sql.gz')) throw new Error(`Nom de sauvegarde invalide : ${file}`)
  const full = path.join(BACKUP_DIR, file)
  if (!existsSync(full)) throw new Error(`Sauvegarde introuvable : ${file}`)
  const sql = gunzipSync(await readFile(full)).toString('utf8')
  if (!sql.startsWith('-- Sauvegarde Gestionnaire Clients')) throw new Error("Ce fichier n'est pas une sauvegarde de l'application")
  const conn = await openConnection({ multipleStatements: true })
  try {
    await conn.query(sql)
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {})
    await conn.end().catch(() => {})
  }
}

/** Sauvegarde quotidienne planifiée dans le processus du serveur (BACKUP_HOUR, défaut 2 h) */
export function scheduleDailyBackup(log = console) {
  const hour = Number(process.env.BACKUP_HOUR ?? 2)
  if (process.env.BACKUP_DISABLED === 'true' || Number.isNaN(hour)) return null
  let timer
  const planNext = () => {
    const next = new Date()
    next.setHours(hour, 0, 0, 0)
    if (next <= new Date()) next.setDate(next.getDate() + 1)
    timer = setTimeout(async () => {
      try {
        const b = await createBackup('auto')
        const docs = await createDocumentsBackup({ label: 'auto', onlyIfChanged: true })
        const removed = await pruneBackups()
        log.info(`[sauvegarde] ${b.file} (${Math.round(b.size / 1024)} Ko)${docs ? ` + ${docs.file} (${docs.count} documents)` : ''}${removed.length ? `, ${removed.length} ancienne(s) supprimée(s)` : ''}`)
      } catch (err) {
        log.error(`[sauvegarde] ÉCHEC : ${err.message}`)
      }
      planNext()
    }, next - Date.now())
    timer.unref()
  }
  planNext()
  return () => clearTimeout(timer)
}
