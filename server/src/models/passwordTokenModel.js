import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

export const PasswordTokenModel = {
  // Un seul jeton actif par utilisateur et par type : les anciens sont invalidés
  async create({ userId, tokenHash, kind, ttlMs }) {
    await query(
      'DELETE FROM password_tokens WHERE user_id = ? AND (kind = ? OR expires_at < NOW(3) OR used_at IS NOT NULL)',
      [userId, kind],
    )
    await query(
      `INSERT INTO password_tokens (id, user_id, token_hash, kind, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [newId(), userId, tokenHash, kind, new Date(Date.now() + ttlMs)],
    )
  },

  async findValid(tokenHash) {
    return queryOne(
      `SELECT t.id, t.kind, t.user_id, u.email, u.name
       FROM password_tokens t JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ? AND t.used_at IS NULL AND t.expires_at > NOW(3) AND u.is_active = 1`,
      [tokenHash],
    )
  },

  async markUsed(id) {
    await query('UPDATE password_tokens SET used_at = NOW(3) WHERE id = ?', [id])
  },
}
