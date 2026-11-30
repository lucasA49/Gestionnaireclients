// Applique les migrations en attente (sauvegarde automatique avant).
// Usage : npm run db:migrate            -> applique
//         npm run db:migrate -- --status -> affiche l'état sans rien modifier
import { pool, queryOne } from '../src/config/db.js'
import { migrationStatus, runMigrations } from '../src/db/migrator.js'
import { createBackup } from '../src/services/backupService.js'

try {
  const status = await migrationStatus()
  if (process.argv.includes('--status')) {
    for (const m of status.migrations) {
      const flag = status.pending.includes(m) ? '⏳ en attente' : status.modified.includes(m) ? '⚠️  MODIFIÉE' : '✔ appliquée'
      console.log(`${flag.padEnd(14)} ${m.file}`)
    }
  } else if (status.pending.length === 0) {
    console.log('✔ Base à jour, aucune migration en attente.')
  } else {
    // Sauvegarde de sécurité si la base contient déjà des tables de l'application
    const existing = await queryOne(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'contacts'",
    )
    if (existing.n > 0) {
      const b = await createBackup('avant-migration')
      console.log(`💾 Sauvegarde de sécurité : backups/${b.file}`)
    }
    const applied = await runMigrations()
    console.log(`✔ ${applied.length} migration(s) appliquée(s).`)
  }
} catch (err) {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
