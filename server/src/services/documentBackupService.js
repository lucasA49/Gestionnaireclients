import { createWriteStream, createReadStream, existsSync } from 'node:fs'
import { mkdir, readFile, writeFile, unlink, stat } from 'node:fs/promises'
import { createGzip, gunzipSync } from 'node:zlib'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { query, queryOne } from '../config/db.js'
import { FILES_DIR } from './fileStorage.js'

// ---------------------------------------------------------------
//  Sauvegarde des documents clients (contrats, cahiers des charges…) dans une archive .tar.gz
//  (format standard : s'ouvre avec n'importe quel outil d'archives), à côté des sauvegardes de la base.
//   - documents/<identifiant>  : les fichiers, sous leur nom de stockage
//   - manifeste.json           : correspondance identifiant -> nom d'origine, contact, date
//  Archive automatique uniquement si les documents ont changé ; les 3 dernières sont conservées.
// ---------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const KEEP_AUTO_ARCHIVES = 3

const stamp = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

// ---- Format tar (USTAR) minimal : en-tête de 512 octets + contenu complété à 512 ----
function tarHeader(name, size, mtime) {
  const h = Buffer.alloc(512)
  const put = (value, offset, length) => h.write(value, offset, length, 'ascii')
  const octal = (n, length) => n.toString(8).padStart(length - 1, '0') + '\0'
  put(name, 0, 100)
  put(octal(0o600, 8), 100, 8)
  put(octal(0, 8), 108, 8)
  put(octal(0, 8), 116, 8)
  put(octal(size, 12), 124, 12)
  put(octal(Math.floor(mtime / 1000), 12), 136, 12)
  put('        ', 148, 8) // somme de contrôle : espaces pendant le calcul
  put('0', 156, 1)
  put('ustar\0', 257, 6)
  put('00', 263, 2)
  let sum = 0
  for (const b of h) sum += b
  put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8)
  return h
}
const padding = (size) => Buffer.alloc((512 - (size % 512)) % 512)

/** Lit une archive tar (non compressée) -> [{ name, data }] */
export function readTar(buffer) {
  const entries = []
  for (let offset = 0; offset + 512 <= buffer.length; ) {
    const header = buffer.subarray(offset, offset + 512)
    if (header.every((b) => b === 0)) break
    const name = header.subarray(0, 100).toString('ascii').replace(/\0.*$/s, '')
    const size = parseInt(header.subarray(124, 136).toString('ascii').replace(/\0.*$/s, '').trim() || '0', 8)
    const start = offset + 512
    entries.push({ name, data: buffer.subarray(start, start + size) })
    offset = start + size + padding(size).length
  }
  return entries
}

async function documentsOnDisk() {
  const rows = await query(
    `SELECT d.id, d.stored_name, d.original_name, d.mime_type, d.size, d.category, d.created_at, d.contact_id,
            c.first_name, c.last_name, c.company
     FROM documents d JOIN contacts c ON c.id = d.contact_id ORDER BY d.created_at, d.id`,
  )
  return rows.filter((r) => UUID.test(r.stored_name) && existsSync(path.join(FILES_DIR, r.stored_name)))
}

const fingerprint = (docs) => createHash('sha256').update(docs.map((d) => `${d.stored_name}:${d.size}`).join('|')).digest('hex')

/**
 * Crée une archive des documents dans backupDir.
 * onlyIfChanged : ne fait rien si les documents n'ont pas changé depuis la dernière archive automatique.
 * Renvoie { file, size, count } ou null (rien à sauvegarder).
 */
export async function createDocumentsArchive(backupDir, { label = 'manuel', onlyIfChanged = false } = {}) {
  const docs = await documentsOnDisk()
  if (!docs.length) return null
  const print = fingerprint(docs)
  if (onlyIfChanged) {
    const last = await queryOne("SELECT value FROM app_keys WHERE name = 'documents_backup_fingerprint'")
    if (last?.value === print) return null
  }

  await mkdir(backupDir, { recursive: true, mode: 0o700 })
  const file = `documents-${label}-${stamp()}.tar.gz`
  const full = path.join(backupDir, file)
  const gzip = createGzip({ level: 6 })
  const out = createWriteStream(full, { mode: 0o600 })
  gzip.pipe(out)
  const write = async (chunk) => {
    if (!gzip.write(chunk)) await once(gzip, 'drain')
  }

  try {
    const manifest = Buffer.from(
      JSON.stringify(
        {
          application: 'Gestionnaire Clients',
          created_at: new Date().toISOString(),
          documents: docs.map((d) => ({
            file: `documents/${d.stored_name}`,
            original_name: d.original_name,
            mime_type: d.mime_type,
            size: d.size,
            category: d.category,
            created_at: d.created_at,
            contact_id: d.contact_id,
            contact: [d.first_name, d.last_name].filter(Boolean).join(' ') + (d.company ? ` · ${d.company}` : ''),
          })),
        },
        null,
        2,
      ),
    )
    await write(tarHeader('manifeste.json', manifest.length, Date.now()))
    await write(manifest)
    await write(padding(manifest.length))
    for (const d of docs) {
      const source = path.join(FILES_DIR, d.stored_name)
      const { size, mtimeMs } = await stat(source)
      await write(tarHeader(`documents/${d.stored_name}`, size, mtimeMs))
      for await (const chunk of createReadStream(source)) await write(chunk)
      await write(padding(size))
    }
    await write(Buffer.alloc(1024)) // fin d'archive
    gzip.end()
    await once(out, 'finish')
  } catch (err) {
    gzip.destroy()
    out.destroy()
    await unlink(full).catch(() => {})
    throw err
  }

  if (onlyIfChanged) {
    await query(
      "INSERT INTO app_keys (name, value) VALUES ('documents_backup_fingerprint', ?) ON DUPLICATE KEY UPDATE value = ?",
      [print, print],
    )
  }
  const { size } = await stat(full)
  return { file, size, count: docs.length }
}

/**
 * Restaure les documents d'une archive dans le dossier des documents.
 * Ne remplace JAMAIS un fichier existant ; seuls les noms de stockage valides (identifiants) sont acceptés.
 */
export async function restoreDocumentsArchive(archivePath) {
  const entries = readTar(gunzipSync(await readFile(archivePath)))
  if (!entries.some((e) => e.name === 'manifeste.json')) throw new Error("Ce fichier n'est pas une archive de documents de l'application")
  await mkdir(FILES_DIR, { recursive: true, mode: 0o700 })
  let restored = 0
  let skipped = 0
  for (const e of entries) {
    const m = e.name.match(/^documents\/([0-9a-f-]{36})$/)
    if (!m || !UUID.test(m[1])) continue
    const target = path.join(FILES_DIR, m[1])
    if (existsSync(target)) {
      skipped++
      continue
    }
    await writeFile(target, e.data, { mode: 0o600, flag: 'wx' })
    restored++
  }
  return { restored, skipped }
}
