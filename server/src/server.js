import path from 'node:path'
import app from './app.js'
import { pool, queryOne } from './config/db.js'
import { checkEnv } from './config/env.js'
import { migrationStatus, runMigrations } from './db/migrator.js'
import { scheduleDailyBackup, createBackup, pruneBackups, BACKUP_DIR } from './services/backupService.js'
import { bootstrapAdmin } from './services/bootstrapService.js'
import { scheduleAlerts } from './services/alertService.js'
import { schedulePushReminders } from './services/pushService.js'

// ---------------------------------------------------------------
//  Point d'entrée du serveur.
//  ⚠️ Aucun « await » au niveau du fichier : certains hébergeurs (Hostinger / LiteSpeed)
//  chargent ce fichier avec require(), qui refuse les modules contenant un await de premier niveau.
//  Tout le démarrage se fait donc dans la fonction main().
// ---------------------------------------------------------------

const PORT = Number(process.env.PORT ?? 3000)

// 1. Configuration
function checkConfiguration() {
  const { errors, warnings } = checkEnv()
  warnings.forEach((w) => console.warn(`⚠️  ${w}`))
  if (errors.length) {
    errors.forEach((e) => console.error(`✖ ${e}`))
    process.exit(1)
  }
}

// 2. Base de données joignable et à jour
//    AUTO_MIGRATE=true (hébergements qui lancent directement ce fichier, ex. Hostinger) :
//    les migrations en attente sont appliquées ici, après une sauvegarde de sécurité.
async function prepareDatabase() {
  let { pending, modified } = await migrationStatus()
  if (modified.length) throw new Error(`migration(s) modifiée(s) après application : ${modified.map((m) => m.file).join(', ')}`)
  if (pending.length && process.env.AUTO_MIGRATE === 'true') {
    const existing = await queryOne("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'contacts'")
    if (existing.n > 0) console.log(`💾 Sauvegarde avant migration : ${(await createBackup('avant-migration')).file}`)
    const applied = await runMigrations()
    console.log(`✔ ${applied.length} migration(s) appliquée(s) au démarrage`)
    ;({ pending } = await migrationStatus())
  }
  if (pending.length) {
    throw new Error(`${pending.length} migration(s) en attente (${pending.map((m) => m.file).join(', ')}). Lancez : npm run db:migrate (ou AUTO_MIGRATE=true)`)
  }
}

// Sauvegarde à chaque démarrage (donc à chaque déploiement) dès que la base contient des données.
// Un échec n'empêche pas le démarrage, mais il est signalé dans les journaux.
async function startupBackup() {
  if (process.env.BACKUP_DISABLED === 'true') return
  try {
    const { n } = await queryOne('SELECT COUNT(*) AS n FROM users')
    if (n === 0) return
    const b = await createBackup('demarrage')
    await pruneBackups()
    console.log(`💾 Sauvegarde de démarrage : ${path.join(BACKUP_DIR, b.file)}`)
  } catch (err) {
    console.error(`⚠️  Sauvegarde de démarrage impossible : ${err.message}`)
  }
}

// 3. Démarrage + 4. sauvegarde et alertes quotidiennes + 5. arrêt propre
function startServer() {
  const server = app.listen(PORT, (err) => {
    if (err) {
      console.error(`✖ Impossible de démarrer l'API sur le port ${PORT} :`, err.message)
      process.exit(1)
    }
    console.log(`✔ API démarrée sur le port ${PORT} (${process.env.NODE_ENV ?? 'development'})`)
  })

  const stopBackups = scheduleDailyBackup()
  const stopAlerts = scheduleAlerts() // récapitulatif quotidien par email (relances, contrats, devis)
  const stopPush = schedulePushReminders() // notification à l'heure de chaque relance

  // Arrêt propre : on termine les requêtes en cours avant de fermer la base
  let stopping = false
  async function shutdown(signal) {
    if (stopping) return
    stopping = true
    console.log(`\n${signal} reçu : arrêt en cours…`)
    stopBackups?.()
    stopAlerts?.()
    stopPush?.()
    const force = setTimeout(() => process.exit(1), 10_000).unref()
    server.close(async () => {
      await pool.end().catch(() => {})
      clearTimeout(force)
      process.exit(0)
    })
    server.closeIdleConnections?.()
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

async function main() {
  checkConfiguration()
  try {
    await prepareDatabase()
    await startupBackup()
    await bootstrapAdmin() // premier administrateur via INITIAL_ADMIN_EMAIL (sans effet si des comptes existent)
  } catch (err) {
    console.error(`✖ Base de données : ${err.message}`)
    process.exit(1)
  }
  startServer()
}

process.on('unhandledRejection', (err) => console.error('Promesse rejetée non gérée :', err))

main().catch((err) => {
  console.error('✖ Démarrage impossible :', err)
  process.exit(1)
})
