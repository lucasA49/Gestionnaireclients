import { UserModel } from '../models/userModel.js'
import { SessionModel } from '../models/sessionModel.js'
import { PasswordTokenModel } from '../models/passwordTokenModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { hashPassword, verifyPassword, burnTime, sha256, passwordPolicyError } from '../utils/crypto.js'
import { startSession, issuePasswordLink } from '../services/authService.js'
import { SESSION_COOKIE, MAX_FAILED_LOGINS, LOCK_DURATION_MS, cookieOptions } from '../config/security.js'

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/
const normalizeEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '')
const INVALID = 'Email ou mot de passe incorrect'

export const authController = {
  async login(req, res) {
    const email = normalizeEmail(req.body.email)
    const password = req.body.password
    if (!EMAIL.test(email) || typeof password !== 'string' || !password || password.length > 128) {
      throw new HttpError(400, INVALID)
    }

    const user = await UserModel.findByEmailWithSecret(email)
    if (!user || !user.password_hash) {
      await burnTime(password) // même durée de réponse : on ne révèle pas si le compte existe
      throw new HttpError(401, INVALID)
    }
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw new HttpError(429, 'Compte temporairement verrouillé suite à plusieurs échecs. Réessayez dans 15 minutes.')
    }
    const ok = await verifyPassword(password, user.password_hash)
    if (!ok || !user.is_active) {
      if (!ok) await UserModel.recordFailedLogin(user.id, MAX_FAILED_LOGINS, LOCK_DURATION_MS)
      throw new HttpError(401, INVALID)
    }

    await UserModel.recordSuccessfulLogin(user.id)
    await SessionModel.purgeExpired()
    await startSession(req, res, user.id)
    res.json(await UserModel.findById(user.id))
  },

  async logout(req, res) {
    if (req.sessionTokenHash) await SessionModel.removeByHash(req.sessionTokenHash)
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    res.status(204).end()
  },

  async me(req, res) {
    res.json(await UserModel.findById(req.user.id))
  },

  // Profil : nom et préférence du récapitulatif quotidien par email (champs facultatifs)
  async updateMe(req, res) {
    const changes = {}
    if (req.body.name !== undefined) {
      const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 150) : ''
      if (!name) throw new HttpError(400, 'Le nom est obligatoire')
      changes.name = name
    }
    if (req.body.digest_enabled !== undefined) changes.digest_enabled = Boolean(req.body.digest_enabled)
    if (req.body.digest_push !== undefined) changes.digest_push = Boolean(req.body.digest_push)
    if (!Object.keys(changes).length) throw new HttpError(400, 'Aucune modification')
    res.json(await UserModel.update(req.user.id, changes))
  },

  // Changement de mot de passe : demande l'ancien, déconnecte les autres appareils
  async changePassword(req, res) {
    const { current_password, new_password } = req.body
    const user = await UserModel.findByIdWithSecret(req.user.id)
    if (typeof current_password !== 'string' || !(await verifyPassword(current_password, user.password_hash))) {
      throw new HttpError(400, 'Mot de passe actuel incorrect')
    }
    const policy = passwordPolicyError(new_password)
    if (policy) throw new HttpError(400, policy)
    await UserModel.setPassword(user.id, await hashPassword(new_password))
    await SessionModel.removeAllForUser(user.id, req.sessionId)
    res.status(204).end()
  },

  // Mot de passe oublié : réponse identique que l'email existe ou non (anti-énumération)
  async forgotPassword(req, res) {
    const email = normalizeEmail(req.body.email)
    if (EMAIL.test(email)) {
      const user = await UserModel.findByEmailWithSecret(email)
      if (user?.is_active) {
        await issuePasswordLink(user, user.password_hash ? 'reset' : 'invite').catch((err) => console.error('[auth] envoi du lien impossible', err.message))
      }
    }
    res.json({ message: 'Si un compte existe pour cette adresse, un email de réinitialisation vient d’être envoyé.' })
  },

  // Vérifie un lien avant d'afficher le formulaire
  async checkToken(req, res) {
    const token = typeof req.body.token === 'string' ? req.body.token : ''
    const record = token ? await PasswordTokenModel.findValid(sha256(token)) : null
    if (!record) throw new HttpError(400, 'Ce lien est invalide ou a expiré. Faites une nouvelle demande.')
    res.json({ email: record.email, name: record.name, kind: record.kind })
  },

  async resetPassword(req, res) {
    const token = typeof req.body.token === 'string' ? req.body.token : ''
    const record = token ? await PasswordTokenModel.findValid(sha256(token)) : null
    if (!record) throw new HttpError(400, 'Ce lien est invalide ou a expiré. Faites une nouvelle demande.')
    const policy = passwordPolicyError(req.body.password)
    if (policy) throw new HttpError(400, policy)

    await UserModel.setPassword(record.user_id, await hashPassword(req.body.password))
    await PasswordTokenModel.markUsed(record.id)
    await SessionModel.removeAllForUser(record.user_id) // déconnecte toutes les sessions existantes
    await startSession(req, res, record.user_id) // et connecte directement l'utilisateur
    res.json(await UserModel.findById(record.user_id))
  },
}
