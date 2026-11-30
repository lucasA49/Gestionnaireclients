import { PasswordTokenModel } from '../models/passwordTokenModel.js'
import { SessionModel } from '../models/sessionModel.js'
import { generateToken } from '../utils/crypto.js'
import { isMailConfigured, sendMail } from './mailService.js'
import { appUrl, RESET_TTL_MS, INVITE_TTL_MS, SESSION_COOKIE, SESSION_TTL_MS, cookieOptions } from '../config/security.js'

/** Ouvre une session et pose le cookie */
export async function startSession(req, res, userId) {
  const { token, hash } = generateToken()
  await SessionModel.create({ userId, tokenHash: hash, userAgent: req.get('user-agent'), ip: req.ip, ttlMs: SESSION_TTL_MS })
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS })
}

/**
 * Crée un lien d'invitation / de réinitialisation et l'envoie par email.
 * Renvoie { url, emailed } — l'URL n'est exposée qu'aux administrateurs.
 */
export async function issuePasswordLink(user, kind) {
  const { token, hash } = generateToken()
  await PasswordTokenModel.create({ userId: user.id, tokenHash: hash, kind, ttlMs: kind === 'invite' ? INVITE_TTL_MS : RESET_TTL_MS })
  const url = `${appUrl}/${kind === 'invite' ? 'invitation' : 'reinitialiser-mot-de-passe'}?token=${token}`

  const subject = kind === 'invite' ? 'Invitation : créez votre mot de passe' : 'Réinitialisation de votre mot de passe'
  const text =
    kind === 'invite'
      ? `Bonjour ${user.name},\n\nUn compte a été créé pour vous sur le Gestionnaire Clients.\nCréez votre mot de passe en suivant ce lien (valable 72 heures) :\n\n${url}\n\nSi vous n'attendiez pas cette invitation, ignorez ce message.`
      : `Bonjour ${user.name},\n\nVous avez demandé à réinitialiser votre mot de passe.\nChoisissez-en un nouveau en suivant ce lien (valable 1 heure, utilisable une seule fois) :\n\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.`

  if (isMailConfigured()) {
    await sendMail({ to: user.email, subject, text })
    return { url, emailed: true }
  }
  // Sans SMTP (développement) : le lien est affiché dans la console du serveur
  console.info(`\n[auth] ${subject} pour ${user.email} :\n${url}\n`)
  return { url, emailed: false }
}
