import nodemailer from 'nodemailer'

// ---------------------------------------------------------------
//  Envoi d'emails (optionnel) via SMTP — ex. Brevo :
//    SMTP_HOST=smtp-relay.brevo.com  SMTP_PORT=587
//    SMTP_USER=<identifiant SMTP Brevo>  SMTP_PASS=<clé SMTP Brevo>
//    SMTP_FROM="Mon Entreprise <contact@monentreprise.fr>"  (expéditeur validé dans Brevo)
// ---------------------------------------------------------------

export const isMailConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM)

let transporter
function getTransporter() {
  const port = Number(process.env.SMTP_PORT || 587)
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 : TLS direct ; 587 : STARTTLS obligatoire
    requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  })
  return transporter
}

// Traduit les erreurs SMTP courantes en messages compréhensibles
function explain(err) {
  const code = err.code ?? ''
  const status = err.responseCode
  if (/unauthori[sz]ed ip/i.test(err.response ?? '')) {
    return "Adresse IP non autorisée par Brevo : ajoutez l'IP de ce serveur dans Brevo → Sécurité → IP autorisées (ou désactivez le blocage des IP)"
  }
  if (code === 'EAUTH' || status === 535) return 'Identifiant ou clé SMTP refusés : vérifiez SMTP_USER et SMTP_PASS'
  if (['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ECONNREFUSED'].includes(code)) return `Serveur SMTP injoignable (${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587})`
  if (status === 550 || status === 553 || /sender|from/i.test(err.response ?? '')) {
    return "Expéditeur refusé : l'adresse de SMTP_FROM doit être validée dans votre compte d'envoi (Brevo → Expéditeurs)"
  }
  return `Échec de l'envoi : ${err.response ?? err.message}`
}

export async function sendMail({ to, subject, text, html, attachments }) {
  try {
    return await getTransporter().sendMail({ from: process.env.SMTP_FROM, to, subject, text, html, attachments })
  } catch (err) {
    const error = new Error(explain(err))
    error.cause = err
    throw error
  }
}
