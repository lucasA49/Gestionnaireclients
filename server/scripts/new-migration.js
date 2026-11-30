// Crée un nouveau fichier de migration numéroté.
// Usage : npm run db:new-migration -- ajout_factures
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { loadMigrations, MIGRATIONS_DIR } from '../src/db/migrator.js'

const name = (process.argv[2] ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
if (!name) {
  console.error('Usage : npm run db:new-migration -- nom_de_la_migration')
  process.exit(1)
}
const migrations = await loadMigrations()
const next = String((Number(migrations.at(-1)?.version ?? 0) + 1)).padStart(3, '0')
const file = path.join(MIGRATIONS_DIR, `${next}_${name}.sql`)
await writeFile(file, `-- Migration ${next} : ${name.replace(/_/g, ' ')}\n-- Rappel : ne jamais modifier ce fichier une fois appliqué en production.\n\n`, { flag: 'wx' })
console.log(`✔ Créée : db/migrations/${next}_${name}.sql`)
