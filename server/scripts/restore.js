// Restaure une sauvegarde : npm run db:restore            -> liste les sauvegardes
//                           npm run db:restore -- <fichier> -> restaure (confirmation demandée)
import readline from 'node:readline/promises'
import { listBackups, restoreBackup, createBackup } from '../src/services/backupService.js'

const file = process.argv[2]
const backups = await listBackups()

if (!file) {
  if (!backups.length) console.log('Aucune sauvegarde disponible.')
  for (const b of backups) console.log(`${b.created_at.slice(0, 19).replace('T', ' ')}  ${String(Math.round(b.size / 1024)).padStart(6)} Ko  ${b.file}`)
  console.log('\nPour restaurer : npm run db:restore -- <nom_du_fichier>')
  process.exit(0)
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const answer = await rl.question(`⚠️  Les données actuelles vont être REMPLACÉES par « ${file} ».\nArrêtez l'API avant de continuer. Tapez RESTAURER pour confirmer : `)
rl.close()
if (answer.trim() !== 'RESTAURER') {
  console.log('Annulé.')
  process.exit(0)
}
try {
  const safety = await createBackup('avant-restauration')
  console.log(`💾 État actuel sauvegardé dans ${safety.file}`)
  await restoreBackup(file)
  console.log('✔ Restauration terminée. Lancez « npm run db:migrate » puis redémarrez l’API.')
} catch (err) {
  console.error(`✖ ${err.message}`)
  process.exitCode = 1
}
