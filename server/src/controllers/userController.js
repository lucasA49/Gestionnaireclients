import { UserModel } from '../models/userModel.js'
import { SessionModel } from '../models/sessionModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { hashPassword, passwordPolicyError } from '../utils/crypto.js'
import { issuePasswordLink } from '../services/authService.js'
import { assertUuid } from '../utils/validate.js'

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/
const ROLES = ['admin', 'user']

async function findOr404(id) {
  assertUuid(id)
  const user = await UserModel.findById(id)
  if (!user) throw new HttpError(404, 'Utilisateur introuvable')
  return user
}

// Gestion des comptes : réservé aux administrateurs (voir routes)
export const userController = {
  // Annuaire accessible à tous les connectés : uniquement id, nom et rôle (pas d'email)
  async directory(req, res) {
    res.json(await UserModel.directory())
  },

  async list(req, res) {
    res.json(await UserModel.findAll())
  },

  /**
   * Crée un compte. Deux options :
   *  - mot de passe défini par l'admin
   *  - invitation : l'utilisateur choisit lui-même son mot de passe via un lien
   */
  async create(req, res) {
    const email = String(req.body.email ?? '').trim().toLowerCase()
    const name = String(req.body.name ?? '').trim().slice(0, 150)
    const role = req.body.role ?? 'user'
    if (!EMAIL.test(email)) throw new HttpError(400, 'Adresse email invalide')
    if (!name) throw new HttpError(400, 'Le nom est obligatoire')
    if (!ROLES.includes(role)) throw new HttpError(400, 'Rôle invalide')

    let password_hash = null
    if (req.body.password) {
      const policy = passwordPolicyError(req.body.password)
      if (policy) throw new HttpError(400, policy)
      password_hash = await hashPassword(req.body.password)
    }

    const user = await UserModel.create({ email, name, role, password_hash })
    let invite = null
    if (!password_hash) invite = await issuePasswordLink(user, 'invite')
    res.status(201).json({ user, invite })
  },

  async update(req, res) {
    const target = await findOr404(req.params.id)
    const { name, role, is_active } = req.body
    if (role !== undefined && !ROLES.includes(role)) throw new HttpError(400, 'Rôle invalide')
    const isSelf = target.id === req.user.id
    if (isSelf && (role === 'user' || is_active === false)) {
      throw new HttpError(400, 'Vous ne pouvez pas retirer vos propres droits ni désactiver votre compte')
    }
    // Il doit toujours rester au moins un administrateur actif
    if (target.role === 'admin' && (role === 'user' || is_active === false) && (await UserModel.countActiveAdmins(target.id)) === 0) {
      throw new HttpError(400, 'Il doit rester au moins un administrateur actif')
    }
    const updated = await UserModel.update(target.id, {
      name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 150) : undefined,
      role,
      is_active: typeof is_active === 'boolean' ? is_active : undefined,
    })
    if (is_active === false || (role && role !== target.role)) await SessionModel.removeAllForUser(target.id)
    res.json(updated)
  },

  // Génère un lien de (ré)initialisation du mot de passe pour un utilisateur
  async sendPasswordLink(req, res) {
    const target = await findOr404(req.params.id)
    if (!target.is_active) throw new HttpError(400, 'Ce compte est désactivé')
    const result = await issuePasswordLink(target, target.has_password ? 'reset' : 'invite')
    res.json(result)
  },

  async remove(req, res) {
    const target = await findOr404(req.params.id)
    if (target.id === req.user.id) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte')
    if (target.role === 'admin' && (await UserModel.countActiveAdmins(target.id)) === 0) {
      throw new HttpError(400, 'Il doit rester au moins un administrateur actif')
    }
    await UserModel.remove(target.id)
    res.status(204).end()
  },
}
