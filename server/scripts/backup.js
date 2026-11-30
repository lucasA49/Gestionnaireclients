// Sauvegarde manuelle : npm run db:backup
import { createBackup, pruneBackups, BACKUP_DIR } from '../src/services/backupService.js'

try {
  const b = await createBackup('manuel')
  await pruneBackups()
  console.log(`✔ Sauvegarde créée : ${BACKUP_DIR}/${b.file} (${Math.round(b.size / 1024)} Ko)`)
} catch (err) {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
}
