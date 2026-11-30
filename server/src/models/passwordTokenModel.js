import { query } from '../config/db.js'

export const PasswordTokenModel = {
  // Un seul jeton actif par utilisateur et par type : les anciens sont invalidés
  async create({ userId, tokenHash, kind, ttlMs }) {
    await query('DELETE FROM password_tokens WHERE user_id = $1 AND (kind = $2 OR expires_at < NOW() OR used_at IS NOT NULL)', [userId, kind])
    await query(
      `INSERT INTO password_tokens (user_id, token_hash, kind, expires_at)
       VALUES ($1, $2, $3, NOW() + ($4 || ' milliseconds')::interval)`,
      [userId, tokenHash, kind, String(ttlMs)],
    )
  },

  async findValid(tokenHash) {
    const { rows } = await query(
      `SELECT t.id, t.kind, t.user_id, u.email, u.name
       FROM password_tokens t JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1 AND t.used_at IS NULL AND t.expires_at > NOW() AND u.is_active`,
      [tokenHash],
    )
    return rows[0] ?? null
  },

  async markUsed(id) {
    await query('UPDATE password_tokens SET used_at = NOW() WHERE id = $1', [id])
  },
}
