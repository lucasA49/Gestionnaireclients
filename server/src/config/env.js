import { databaseParams } from './db.js'

// Vérifie la configuration au démarrage : mieux vaut refuser de démarrer qu'un serveur mal configuré
export function checkEnv() {
  const errors = []
  const warnings = []
  const prod = process.env.NODE_ENV === 'production'

  // Base : DATABASE_URL ou DB_HOST / DB_USER / DB_PASSWORD / DB_NAME (voir config/db.js)
  let db = null
  try {
    db = databaseParams()
  } catch (err) {
    errors.push(err.message)
  }

  const origins = (process.env.CLIENT_URL ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (prod) {
    if (!origins.length) errors.push("CLIENT_URL manquante (adresse publique de l'application, ex. https://crm.mondomaine.fr)")
    if (origins.some((o) => !o.startsWith('https://'))) errors.push('En production, CLIENT_URL doit être en https://')
    if (db && db.password === 'gestion') errors.push('Mot de passe de base de données par défaut : changez-le en production')
  }
  const smtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']
  const missing = smtp.filter((k) => !process.env[k])
  if (missing.length === smtp.length) warnings.push('SMTP non configuré : les emails (invitations, mot de passe oublié, devis) ne seront pas envoyés')
  else if (missing.length) warnings.push(`SMTP incomplet, envoi désactivé : renseignez ${missing.join(', ')}`)

  if (process.env.APP_TIMEZONE) {
    try {
      new Intl.DateTimeFormat('fr-FR', { timeZone: process.env.APP_TIMEZONE })
    } catch {
      errors.push(`APP_TIMEZONE inconnu : ${process.env.APP_TIMEZONE} (ex. Europe/Paris)`)
    }
  }
  return { errors, warnings }
}
