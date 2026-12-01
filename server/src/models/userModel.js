import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

// Colonnes renvoyées au client : jamais le hash du mot de passe
const PUBLIC = `id, email, name, role, is_active, digest_enabled, digest_push, last_login_at, created_at, updated_at,
  (password_hash IS NOT NULL) AS has_password`

// MySQL renvoie une expression booléenne calculée sous forme 0 / 1 : on la convertit
const toPublic = (row) => (row ? { ...row, has_password: Boolean(row.has_password) } : null)

export const UserModel = {
  async findAll() {
    return (await query(`SELECT ${PUBLIC} FROM users ORDER BY created_at ASC`)).map(toPublic)
  },

  async findById(id) {
    return toPublic(await queryOne(`SELECT ${PUBLIC} FROM users WHERE id = ?`, [id]))
  },

  // Usage interne uniquement (authentification) : inclut le hash
  async findByEmailWithSecret(email) {
    return queryOne('SELECT * FROM users WHERE email = ?', [email])
  },
  async findByIdWithSecret(id) {
    return queryOne('SELECT * FROM users WHERE id = ?', [id])
  },

  async create({ email, name, role, password_hash }) {
    const id = newId()
    await query(
      `INSERT INTO users (id, email, name, role, password_hash, password_changed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, email, name, role, password_hash ?? null, password_hash ? new Date() : null],
    )
    return this.findById(id)
  },

  async update(id, { name, role, is_active, digest_enabled, digest_push }) {
    const result = await query(
      `UPDATE users SET
         name = COALESCE(?, name),
         role = COALESCE(?, role),
         is_active = COALESCE(?, is_active),
         digest_enabled = COALESCE(?, digest_enabled),
         digest_push = COALESCE(?, digest_push),
         updated_at = NOW(3)
       WHERE id = ?`,
      [name ?? null, role ?? null, is_active ?? null, digest_enabled ?? null, digest_push ?? null, id],
    )
    return result.affectedRows ? this.findById(id) : null
  },

  async setPassword(id, password_hash) {
    await query(
      `UPDATE users SET password_hash = ?, password_changed_at = NOW(3), failed_attempts = 0, locked_until = NULL, updated_at = NOW(3)
       WHERE id = ?`,
      [password_hash, id],
    )
  },

  /**
   * Échec de connexion : incrémente le compteur ; au seuil, verrouille le compte et remet le compteur à 0.
   * MySQL et MariaDB évaluent les affectations de gauche à droite (MariaDB : tant que le mode
   * SIMULTANEOUS_ASSIGNMENT n'est pas actif — il ne l'est pas, voir config/db.js) : locked_until est
   * calculé AVANT la mise à jour de failed_attempts, il voit donc encore l'ancienne valeur.
   */
  async recordFailedLogin(id, maxAttempts, lockMs) {
    await query(
      `UPDATE users SET
         locked_until    = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE locked_until END,
         failed_attempts = CASE WHEN failed_attempts + 1 >= ? THEN 0 ELSE failed_attempts + 1 END
       WHERE id = ?`,
      [maxAttempts, new Date(Date.now() + lockMs), maxAttempts, id],
    )
  },

  async recordSuccessfulLogin(id) {
    await query('UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW(3) WHERE id = ?', [id])
  },

  async countActiveAdmins(excludeId = null) {
    const row = await queryOne(
      `SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1 AND (? IS NULL OR id <> ?)`,
      [excludeId, excludeId],
    )
    return Number(row.n)
  },

  /** Annuaire (tous les utilisateurs connectés) : pour attribuer un contact à un collègue */
  async directory() {
    return query('SELECT id, name, role FROM users WHERE is_active = 1 ORDER BY name, id')
  },

  /** Destinataires du récapitulatif quotidien */
  async digestRecipients() {
    return query('SELECT id, email, name, role, digest_enabled, digest_push FROM users WHERE is_active = 1 AND (digest_enabled = 1 OR digest_push = 1) AND password_hash IS NOT NULL ORDER BY name, id')
  },

  async remove(id) {
    return (await query('DELETE FROM users WHERE id = ?', [id])).affectedRows > 0
  },
}
