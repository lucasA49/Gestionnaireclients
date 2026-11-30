import { query } from '../config/db.js'

export const SessionModel = {
  async create({ userId, tokenHash, userAgent, ip, ttlMs }) {
    await query(
      `INSERT INTO sessions (user_id, token_hash, user_agent, ip, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + ($5 || ' milliseconds')::interval)`,
      [userId, tokenHash, userAgent?.slice(0, 255) ?? null, ip ?? null, String(ttlMs)],
    )
  },

  // Session valide + utilisateur actif
  async findValid(tokenHash) {
    const { rows } = await query(
      `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.is_active`,
      [tokenHash],
    )
    return rows[0] ?? null
  },

  async extend(sessionId, ttlMs) {
    await query(`UPDATE sessions SET expires_at = NOW() + ($2 || ' milliseconds')::interval WHERE id = $1`, [sessionId, String(ttlMs)])
  },

  async removeByHash(tokenHash) {
    await query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash])
  },

  // Déconnecte l'utilisateur partout (sauf éventuellement la session courante)
  async removeAllForUser(userId, exceptSessionId = null) {
    await query('DELETE FROM sessions WHERE user_id = $1 AND ($2::uuid IS NULL OR id <> $2)', [userId, exceptSessionId])
  },

  async purgeExpired() {
    await query('DELETE FROM sessions WHERE expires_at < NOW()')
  },
}
