// Enregistre la clé SMTP (Brevo) dans server/.env, saisie masquée.
// Usage : npm run set-smtp-key
import readline from 'node:readline'
import { readFile, writeFile, chmod } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ENV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env')

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
const question = 'Collez la clé SMTP Brevo (elle ne s’affichera pas) : '
const write = rl._writeToOutput
rl._writeToOutput = (s) => (s.includes(question) ? write.call(rl, s) : write.call(rl, s.replace(/[^\r\n]/g, '•')))

rl.question(question, async (answer) => {
  rl._writeToOutput = write
  rl.close()
  const key = answer.trim()
  if (!/^xsmtpsib-[A-Za-z0-9-]{20,}$/.test(key)) {
    console.error('\n✖ Ce n’est pas une clé SMTP Brevo (elle commence par « xsmtpsib- »). Rien n’a été modifié.')
    process.exit(1)
  }
  let env = await readFile(ENV, 'utf8')
  env = /^SMTP_PASS=.*$/m.test(env) ? env.replace(/^SMTP_PASS=.*$/m, `SMTP_PASS=${key}`) : `${env.trimEnd()}\nSMTP_PASS=${key}\n`
  await writeFile(ENV, env)
  await chmod(ENV, 0o600) // lisible uniquement par vous
  console.log(`\n✔ Clé enregistrée dans server/.env (…${key.slice(-4)}). Redémarrez l’API puis testez dans Paramètres → Envoi des emails.`)
})
