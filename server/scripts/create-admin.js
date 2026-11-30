// Crée (ou réinitialise) un compte administrateur en ligne de commande.
// Usage : npm run create-admin
import readline from 'node:readline'
import { randomUUID } from 'node:crypto'
import { pool, query } from '../src/config/db.js'
import { hashPassword, passwordPolicyError } from '../src/utils/crypto.js'

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
const ask = (q) => new Promise((resolve) => rl.question(q, resolve))

// Saisie masquée du mot de passe
function askHidden(q) {
  return new Promise((resolve) => {
    const write = rl._writeToOutput
    rl._writeToOutput = (s) => (s.includes(q) ? write.call(rl, s) : write.call(rl, s.replace(/[^\r\n]/g, '•')))
    rl.question(q, (answer) => {
      rl._writeToOutput = write
      resolve(answer)
    })
  })
}

try {
  console.log('\n— Création d’un compte administrateur —\n')
  const email = (await ask('Email : ')).trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Email invalide')
  const name = (await ask('Nom complet : ')).trim()
  if (!name) throw new Error('Nom obligatoire')

  let password
  for (;;) {
    password = await askHidden('Mot de passe (10 caractères min., 3 types parmi : minuscules, majuscules, chiffres, symboles) : ')
    const err = passwordPolicyError(password)
    if (err) {
      console.log(`✖ ${err}`)
      continue
    }
    if ((await askHidden('Confirmez le mot de passe : ')) !== password) {
      console.log('✖ Les mots de passe ne correspondent pas')
      continue
    }
    break
  }

  const hash = await hashPassword(password)
  // Crée le compte, ou le promeut administrateur avec ce nouveau mot de passe s'il existe déjà
  const result = await query(
    `INSERT INTO users (id, email, name, role, password_hash, password_changed_at)
     VALUES (?, ?, ?, 'admin', ?, NOW(3))
     ON DUPLICATE KEY UPDATE role = 'admin', is_active = 1, password_hash = ?,
       password_changed_at = NOW(3), failed_attempts = 0, locked_until = NULL, updated_at = NOW(3)`,
    [randomUUID(), email, name, hash, hash],
  )
  // MySQL : affectedRows = 1 pour une création, 2 pour une mise à jour
  console.log(result.affectedRows === 1 ? `\n✔ Administrateur ${email} créé.` : `\n✔ Compte ${email} mis à jour (admin, nouveau mot de passe).`)
} catch (err) {
  console.error(`\n✖ ${err.message}`)
  process.exitCode = 1
} finally {
  rl.close()
  await pool.end()
}
