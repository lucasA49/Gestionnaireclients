import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, stat, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------------------------------------------------------------
//  Sauvegardes PostgreSQL (pg_dump, format compressé « custom »)
// ---------------------------------------------------------------

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const BACKUP_DIR = path.resolve(ROOT, process.env.BACKUP_DIR ?? 'backups')
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS ?? 14)
const FILE = /^[a-z0-9-]+-\d{8}-\d{6}\.dump$/

// Outils PostgreSQL : PG_BIN_DIR, sinon Postgres.app (macOS), sinon le PATH
function pgBin(tool) {
  const candidates = [process.env.PG_BIN_DIR, '/Applications/Postgres.app/Contents/Versions/latest/bin', '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']
  for (const dir of candidates.filter(Boolean)) {
    const p = path.join(dir, tool)
    if (existsSync(p)) return p
  }
  return tool
}

// Connexion via variables d'environnement : le mot de passe n'apparaît pas dans la liste des processus
function pgEnv() {
  const url = new URL(process.env.DATABASE_URL)
  return {
    env: {
      ...process.env,
      PGHOST: url.hostname,
      PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: url.pathname.slice(1),
    },
    database: url.pathname.slice(1),
  }
}

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d))
    child.on('error', (err) =>
      reject(new Error(err.code === 'ENOENT' ? `${cmd} introuvable : installez les outils PostgreSQL ou renseignez PG_BIN_DIR` : err.message)),
    )
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(stderr.trim() || `${cmd} a échoué (code ${code})`))))
  })
}

const stamp = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/** Crée une sauvegarde. label : 'auto', 'manuel', 'avant-migration'… */
export async function createBackup(label = 'manuel') {
  await mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 })
  const { env, database } = pgEnv()
  const file = `${database.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${label}-${stamp()}.dump`
  const full = path.join(BACKUP_DIR, file)
  try {
    await run(pgBin('pg_dump'), ['--format=custom', '--compress=9', '--no-owner', '--no-privileges', `--file=${full}`], env)
  } catch (err) {
    await unlink(full).catch(() => {})
    throw err
  }
  const { size } = await stat(full)
  return { file, size, created_at: new Date().toISOString() }
}

export async function listBackups() {
  if (!existsSync(BACKUP_DIR)) return []
  const files = (await readdir(BACKUP_DIR)).filter((f) => FILE.test(f))
  const items = await Promise.all(
    files.map(async (file) => {
      const s = await stat(path.join(BACKUP_DIR, file))
      return { file, size: s.size, created_at: s.mtime.toISOString() }
    }),
  )
  return items.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

/** Supprime les sauvegardes automatiques plus anciennes que la durée de rétention */
export async function pruneBackups() {
  const limit = Date.now() - RETENTION_DAYS * 86400000
  const removed = []
  for (const b of await listBackups()) {
    if (b.file.includes('-auto-') && new Date(b.created_at).getTime() < limit) {
      await unlink(path.join(BACKUP_DIR, b.file))
      removed.push(b.file)
    }
  }
  return removed
}

/** Restaure une sauvegarde (écrase les données actuelles) */
export async function restoreBackup(file) {
  const full = path.resolve(BACKUP_DIR, file)
  if (!full.startsWith(BACKUP_DIR + path.sep) || !existsSync(full)) throw new Error(`Sauvegarde introuvable : ${file}`)
  const { env, database } = pgEnv()
  await run(pgBin('pg_restore'), ['--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction', `--dbname=${database}`, full], env)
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
        const removed = await pruneBackups()
        log.info(`[sauvegarde] ${b.file} (${Math.round(b.size / 1024)} Ko)${removed.length ? `, ${removed.length} ancienne(s) supprimée(s)` : ''}`)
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
