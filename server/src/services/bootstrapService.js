import { queryOne } from '../config/db.js'
import { UserModel } from '../models/userModel.js'
import { PasswordTokenModel } from '../models/passwordTokenModel.js'
import { generateToken } from '../utils/crypto.js'
import { appUrl, INVITE_TTL_MS } from '../config/security.js'

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/

/**
 * Premier administrateur sans terminal (hébergements sans accès SSH, ex. Hostinger) :
 * si INITIAL_ADMIN_EMAIL est défini ET qu'aucun compte n'existe, crée cet administrateur
 * et écrit dans les journaux un lien d'invitation (usage unique, 72 h) pour choisir le mot de passe.
 *
 * Sécurité :
 *  - ne fait RIEN dès qu'un compte existe (impossible de s'en servir pour prendre la main sur un site en service),
 *    sauf renvoyer un lien à ce même administrateur tant qu'il n'a pas encore choisi son mot de passe ;
 *  - le lien n'apparaît que dans les journaux, accessibles au seul propriétaire de l'hébergement ;
 *  - aucun mot de passe n'est jamais stocké dans une variable d'environnement.
 * Une fois connecté, supprimez INITIAL_ADMIN_EMAIL.
 */
export async function bootstrapAdmin({ log = console.log } = {}) {
  const email = String(process.env.INITIAL_ADMIN_EMAIL ?? '').trim().toLowerCase()
  if (!email) return { action: 'none' }
  if (!EMAIL.test(email)) {
    log(`⚠️  INITIAL_ADMIN_EMAIL invalide (« ${email} ») : ignoré`)
    return { action: 'invalid' }
  }

  const { n } = await queryOne('SELECT COUNT(*) AS n FROM users')
  let user
  if (n === 0) {
    try {
      user = await UserModel.create({ email, name: process.env.INITIAL_ADMIN_NAME?.trim().slice(0, 150) || 'Administrateur', role: 'admin' })
    } catch (err) {
      // Plusieurs processus démarrés en même temps : un autre vient de créer ce compte
      if (err.code !== 'ER_DUP_ENTRY') throw err
      return { action: 'none' }
    }
  } else {
    const existing = await UserModel.findByEmailWithSecret(email)
    if (!existing || existing.role !== 'admin' || !existing.is_active || existing.password_hash) {
      log('ℹ️  Des comptes existent déjà : INITIAL_ADMIN_EMAIL est ignoré, vous pouvez supprimer cette variable.')
      return { action: 'ignored' }
    }
    user = existing // administrateur créé ainsi mais mot de passe pas encore choisi : nouveau lien
  }

  const { token, hash } = generateToken()
  await PasswordTokenModel.create({ userId: user.id, tokenHash: hash, kind: 'invite', ttlMs: INVITE_TTL_MS })
  const url = `${appUrl}/invitation?token=${token}`
  log(
    `\n==================== PREMIER ADMINISTRATEUR ====================\n` +
      `Compte : ${email}\n` +
      `Ouvrez ce lien pour choisir votre mot de passe (usage unique, 72 h) :\n${url}\n` +
      `Ensuite, supprimez la variable INITIAL_ADMIN_EMAIL.\n` +
      `================================================================\n`,
  )
  return { action: n === 0 ? 'created' : 'relinked', userId: user.id, url }
}
