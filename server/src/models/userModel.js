import { query } from '../config/db.js'

// Colonnes renvoyées au client : jamais le hash du mot de passe
const PUBLIC = `id, email, name, role, is_active, last_login_at, created_at, updated_at,
  (password_hash IS NOT NULL) AS has_password`

export const UserModel = {
  async findAll() {
    const { rows } = await query(`SELECT ${PUBLIC} FROM users ORDER BY created_at ASC`)
    return rows
  },

  async findById(id) {
    const { rows } = await query(`SELECT ${PUBLIC} FROM users WHERE id = $1`, [id])
    return rows[0] ?? null
  },

  // Usage interne uniquement (authentification) : inclut le hash
  async findByEmailWithSecret(email) {
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email])
    return rows[0] ?? null
  },
  async findByIdWithSecret(id) {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [id])
    return rows[0] ?? null
  },

  async create({ email, name, role, password_hash }) {
    const { rows } = await query(
      `INSERT INTO users (email, name, role, password_hash, password_changed_at)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN NOW() END)
       RETURNING ${PUBLIC}`,
      [email, name, role, password_hash ?? null, Boolean(password_hash)],
    )
    return rows[0]
  },

  async update(id, { name, role, is_active }) {
    const { rows } = await query(
      `UPDATE users SET
         name = COALESCE($2, name),
         role = COALESCE($3, role),
         is_active = COALESCE($4, is_active),
         updated_at = NOW()
       WHERE id = $1 RETURNING ${PUBLIC}`,
      [id, name ?? null, role ?? null, is_active ?? null],
    )
    return rows[0] ?? null
  },

  async setPassword(id, password_hash) {
    await query(
      `UPDATE users SET password_hash = $2, password_changed_at = NOW(), failed_attempts = 0, locked_until = NULL, updated_at = NOW()
       WHERE id = $1`,
      [id, password_hash],
    )
  },

  async recordFailedLogin(id, maxAttempts, lockMs) {
    await query(
      `UPDATE users SET
         failed_attempts = CASE WHEN failed_attempts + 1 >= $2 THEN 0 ELSE failed_attempts + 1 END,
         locked_until    = CASE WHEN failed_attempts + 1 >= $2 THEN NOW() + ($3 || ' milliseconds')::interval ELSE locked_until END
       WHERE id = $1`,
      [id, maxAttempts, String(lockMs)],
    )
  },

  async recordSuccessfulLogin(id) {
    await query('UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = $1', [id])
  },

  async countActiveAdmins(excludeId = null) {
    const { rows } = await query(
      `SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active AND ($1::uuid IS NULL OR id <> $1)`,
      [excludeId],
    )
    return rows[0].n
  },

  async remove(id) {
    const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id])
    return rowCount > 0
  },
}
