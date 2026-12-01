// Restaure les documents clients depuis une archive :
//   npm run files:restore                 -> liste les archives disponibles
//   npm run files:restore -- <archive>    -> restaure (les fichiers déjà présents ne sont jamais remplacés)
import path from 'node:path'
import { listBackups, BACKUP_DIR } from '../src/services/backupService.js'
import { restoreDocumentsArchive } from '../src/services/documentBackupService.js'
import { FILES_DIR } from '../src/services/fileStorage.js'
import { pool } from '../src/config/db.js'

const file = process.argv[2]
try {
  if (!file) {
    const archives = (await listBackups()).filter((b) => b.file.startsWith('documents-'))
    if (!archives.length) console.log('Aucune archive de documents.')
    for (const b of archives) console.log(`${b.created_at.slice(0, 19).replace('T', ' ')}  ${String(Math.round(b.size / 1024)).padStart(8)} Ko  ${b.file}`)
    console.log('\nPour restaurer : npm run files:restore -- <nom_du_fichier>')
  } else {
    if (!/^documents-[a-z0-9_-]+-\d{8}-\d{6}\.tar\.gz$/.test(path.basename(file))) throw new Error(`Nom d'archive invalide : ${file}`)
    const { restored, skipped } = await restoreDocumentsArchive(path.join(BACKUP_DIR, path.basename(file)))
    console.log(`✔ ${restored} document(s) restauré(s) dans ${FILES_DIR}${skipped ? ` (${skipped} déjà présent(s), conservé(s))` : ''}`)
  }
} catch (err) {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
