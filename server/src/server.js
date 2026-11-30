import app from './app.js'
import { pool, queryOne } from './config/db.js'
import { checkEnv } from './config/env.js'
import { migrationStatus, runMigrations } from './db/migrator.js'
import { scheduleDailyBackup, createBackup } from './services/backupService.js'
import { bootstrapAdmin } from './services/bootstrapService.js'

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

// 3. Démarrage + 4. sauvegarde quotidienne + 5. arrêt propre
function startServer() {
  const server = app.listen(PORT, (err) => {
    if (err) {
      console.error(`✖ Impossible de démarrer l'API sur le port ${PORT} :`, err.message)
      process.exit(1)
    }
    console.log(`✔ API démarrée sur le port ${PORT} (${process.env.NODE_ENV ?? 'development'})`)
  })

  const stopBackups = scheduleDailyBackup()

  // Arrêt propre : on termine les requêtes en cours avant de fermer la base
  let stopping = false
  async function shutdown(signal) {
    if (stopping) return
    stopping = true
    console.log(`\n${signal} reçu : arrêt en cours…`)
    stopBackups?.()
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
