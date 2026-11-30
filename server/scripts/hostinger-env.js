// Remplit ~/Desktop/hostinger.env en posant les questions une par une (secrets masqués).
// Usage : npm run hostinger-env --prefix server
import readline from 'node:readline'
import { writeFile, chmod } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

const FILE = path.join(homedir(), 'Desktop', 'hostinger.env')
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
const write = rl._writeToOutput

function ask(question, { hidden = false, def = '', check } = {}) {
  return new Promise((resolve) => {
    const prompt = `${question}${def ? ` [${def}]` : ''} : `
    rl._writeToOutput = hidden ? (s) => (s.includes(prompt) ? write.call(rl, s) : write.call(rl, s.replace(/[^\r\n]/g, '•'))) : write
    rl.question(prompt, (answer) => {
      rl._writeToOutput = write
      if (hidden) process.stdout.write('\n')
      const value = answer.trim() || def
      const error = check?.(value)
      if (error) {
        console.log(`  ✖ ${error}`)
        return resolve(ask(question, { hidden, def, check }))
      }
      resolve(value)
    })
  })
}

const required = (v) => (v ? null : 'Valeur obligatoire')

console.log('\nRemplissage de hostinger.env — les secrets ne s’affichent pas pendant la saisie.\n')
const domain = await ask('Ton domaine (ex. crm.monentreprise.fr)', {
  check: (v) => (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v.replace(/^https?:\/\//, '').replace(/\/$/, '')) ? null : 'Domaine invalide'),
})
const dbHost = await ask('Hôte MySQL (hPanel → Bases de données)', { def: 'localhost', check: required })
const dbUser = await ask('Utilisateur MySQL (ex. u123456789_gestion)', { check: required })
const dbName = await ask('Nom de la base MySQL (ex. u123456789_gestion)', { check: required })
const dbPass = await ask('Mot de passe MySQL', { hidden: true, check: required })
const smtpPass = await ask('Clé SMTP Brevo (Entrée pour laisser vide)', {
  hidden: true,
  check: (v) => (!v || /^xsmtpsib-[A-Za-z0-9-]{20,}$/.test(v) ? null : 'Ce n’est pas une clé SMTP Brevo (elle commence par « xsmtpsib- »)'),
})
rl.close()

const url = `https://${domain.replace(/^https?:\/\//, '').replace(/\/$/, '')}`
await writeFile(
  FILE,
  `# Variables d'environnement — Gestionnaire Clients (Hostinger)
# À recopier dans hPanel → application Node.js → Variables d'environnement, puis SUPPRIMER ce fichier.

NODE_ENV=production
CLIENT_URL=${url}
AUTO_MIGRATE=true
APP_TIMEZONE=Europe/Paris

DB_HOST=${dbHost}
DB_PORT=3306
DB_USER=${dbUser}
DB_PASSWORD=${dbPass}
DB_NAME=${dbName}

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=lucasaksu@gmail.com
SMTP_PASS=${smtpPass || '<nouvelle-cle-smtp-brevo>'}
SMTP_FROM=Gestionnaire Clients <lucasaksu@gmail.com>

BACKUP_HOUR=2
BACKUP_RETENTION_DAYS=14

# À NE PAS ajouter : DATABASE_URL (conflit avec DB_*) et PORT (fourni par Hostinger)
`,
  { mode: 0o600 },
)
await chmod(FILE, 0o600)
console.log(`\n✔ Fichier rempli : ${FILE} (lisible par toi seul).${smtpPass ? '' : '\n  SMTP_PASS reste à compléter.'}`)
