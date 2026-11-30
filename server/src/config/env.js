// Vérifie la configuration au démarrage : mieux vaut refuser de démarrer qu'un serveur mal configuré
export function checkEnv() {
  const errors = []
  const warnings = []
  const prod = process.env.NODE_ENV === 'production'

  if (!process.env.DATABASE_URL) errors.push('DATABASE_URL manquante')
  else {
    try {
      new URL(process.env.DATABASE_URL)
    } catch {
      errors.push('DATABASE_URL invalide')
    }
  }

  const origins = (process.env.CLIENT_URL ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (prod) {
    if (!origins.length) errors.push("CLIENT_URL manquante (adresse publique de l'application, ex. https://crm.mondomaine.fr)")
    if (origins.some((o) => !o.startsWith('https://'))) errors.push('En production, CLIENT_URL doit être en https://')
    if (/gestion:gestion@/.test(process.env.DATABASE_URL ?? '')) errors.push('Mot de passe PostgreSQL par défaut : changez-le en production')
  }
  const smtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']
  const missing = smtp.filter((k) => !process.env[k])
  if (missing.length === smtp.length) warnings.push('SMTP non configuré : les emails (invitations, mot de passe oublié, devis) ne seront pas envoyés')
  else if (missing.length) warnings.push(`SMTP incomplet, envoi désactivé : renseignez ${missing.join(', ')}`)

  return { errors, warnings }
}
