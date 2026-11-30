import { mkdir, writeFile, unlink, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import path from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { newId } from '../utils/sql.js'
import { HttpError } from '../middlewares/errorHandler.js'

// ---------------------------------------------------------------
//  Stockage des documents clients sur le disque.
//  - En production : dossier personnel du compte d'hébergement, HORS de l'application
//    (chez Hostinger, chaque déploiement remplace le dossier de l'application).
//  - Fichiers enregistrés sous un nom aléatoire, sans extension : jamais exécutables,
//    jamais servis directement — uniquement via l'API, après vérification de la session.
//  - Types autorisés : liste blanche par extension ET vérification du contenu réel
//    (signature du fichier) : un .exe renommé en .pdf est refusé.
// ---------------------------------------------------------------

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DEFAULT_DIR = process.env.NODE_ENV === 'production' ? path.join(homedir(), 'gestion-clients-fichiers') : path.join(ROOT, 'uploads')
export const FILES_DIR = process.env.FILES_DIR ? path.resolve(ROOT, process.env.FILES_DIR) : DEFAULT_DIR
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024

const starts = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b)
const PDF = (b) => starts(b, [0x25, 0x50, 0x44, 0x46]) // %PDF
const PNG = (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPG = (b) => starts(b, [0xff, 0xd8, 0xff])
const WEBP = (b) => starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)
const ZIP = (b) => starts(b, [0x50, 0x4b, 0x03, 0x04]) // docx, xlsx, pptx, odt, ods, zip
const OLE = (b) => starts(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) // anciens .doc / .xls
// Texte : pas d'octet nul et UTF-8 valide
const TEXT = (b) => !b.includes(0) && Buffer.from(b.toString('utf8'), 'utf8').equals(b)

export const ALLOWED = {
  pdf: { mime: 'application/pdf', check: PDF, inline: true },
  png: { mime: 'image/png', check: PNG, inline: true },
  jpg: { mime: 'image/jpeg', check: JPG, inline: true },
  jpeg: { mime: 'image/jpeg', check: JPG, inline: true },
  webp: { mime: 'image/webp', check: WEBP, inline: true },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', check: ZIP },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', check: ZIP },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', check: ZIP },
  odt: { mime: 'application/vnd.oasis.opendocument.text', check: ZIP },
  ods: { mime: 'application/vnd.oasis.opendocument.spreadsheet', check: ZIP },
  zip: { mime: 'application/zip', check: ZIP },
  doc: { mime: 'application/msword', check: OLE },
  xls: { mime: 'application/vnd.ms-excel', check: OLE },
  txt: { mime: 'text/plain; charset=utf-8', check: TEXT },
  csv: { mime: 'text/csv; charset=utf-8', check: TEXT },
}
export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED)

/** Nom de fichier affichable : sans chemin, sans caractères de contrôle ni caractères réservés */
export function cleanFileName(raw) {
  let name = String(raw ?? '')
  try {
    name = decodeURIComponent(name)
  } catch {
    /* nom non encodé : utilisé tel quel */
  }
  name = name
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f"<>:|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(-200)
  return name.replace(/^\.+/, '')
}

/** Vérifie un fichier envoyé ; renvoie { name, ext, mime } ou lève une erreur 400 / 413 */
export function validateUpload(rawName, buffer) {
  const name = cleanFileName(rawName)
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : ''
  const type = ALLOWED[ext]
  if (!name || !type) {
    throw new HttpError(400, `Type de fichier non autorisé. Formats acceptés : ${ALLOWED_EXTENSIONS.join(', ')}`)
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new HttpError(400, 'Fichier vide')
  if (buffer.length > MAX_UPLOAD_BYTES) throw new HttpError(413, `Fichier trop volumineux (maximum ${MAX_UPLOAD_BYTES / 1024 / 1024} Mo)`)
  if (!type.check(buffer)) throw new HttpError(400, `Le contenu du fichier ne correspond pas à son extension (.${ext})`)
  return { name, ext, mime: type.mime }
}

export async function saveFile(buffer) {
  await mkdir(FILES_DIR, { recursive: true, mode: 0o700 })
  const stored = newId()
  await writeFile(path.join(FILES_DIR, stored), buffer, { mode: 0o600, flag: 'wx' })
  return stored
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const fullPath = (stored) => {
  if (!UUID.test(stored)) throw new Error('Nom de fichier stocké invalide')
  return path.join(FILES_DIR, stored)
}

export async function openFile(stored) {
  const full = fullPath(stored)
  await stat(full) // lève une erreur si le fichier a disparu
  return createReadStream(full)
}

export async function deleteFile(stored) {
  await unlink(fullPath(stored)).catch((err) => {
    if (err.code !== 'ENOENT') console.error('[fichiers] suppression impossible :', err.message)
  })
}
