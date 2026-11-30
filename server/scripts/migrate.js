// Applique les migrations en attente (sauvegarde automatique avant).
// Usage : npm run db:migrate            -> applique
//         npm run db:migrate -- --status -> affiche l'état sans rien modifier
import { pool } from '../src/config/db.js'
import { migrationStatus, runMigrations } from '../src/db/migrator.js'
import { createBackup } from '../src/services/backupService.js'

try {
  const status = await migrationStatus(pool)
  if (process.argv.includes('--status')) {
    for (const m of status.migrations) {
      const flag = status.pending.includes(m) ? '⏳ en attente' : status.modified.includes(m) ? '⚠️  MODIFIÉE' : '✔ appliquée'
      console.log(`${flag.padEnd(14)} ${m.file}`)
    }
    process.exit(0)
  }
  if (status.pending.length === 0) {
    console.log('✔ Base à jour, aucune migration en attente.')
  } else {
    // Sauvegarde de sécurité si la base contient déjà des données
    const { rows } = await pool.query(`SELECT to_regclass('public.contacts') IS NOT NULL AS has_tables`)
    if (rows[0].has_tables) {
      const b = await createBackup('avant-migration')
      console.log(`💾 Sauvegarde de sécurité : backups/${b.file}`)
    }
    const applied = await runMigrations(pool)
    console.log(`✔ ${applied.length} migration(s) appliquée(s).`)
  }
} catch (err) {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
} finally {
  await pool.end()
}
