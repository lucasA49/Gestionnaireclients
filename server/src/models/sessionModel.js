import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

// Les échéances sont calculées côté application (objets Date, stockés en UTC)
const inMs = (ms) => new Date(Date.now() + ms)

export const SessionModel = {
  async create({ userId, tokenHash, userAgent, ip, ttlMs }) {
    await query(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [newId(), userId, tokenHash, userAgent?.slice(0, 255) ?? null, ip?.slice(0, 64) ?? null, inMs(ttlMs)],
    )
  },

  // Session valide + utilisateur actif
  async findValid(tokenHash) {
    return queryOne(
      `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > NOW(3) AND u.is_active = 1`,
      [tokenHash],
    )
  },

  async extend(sessionId, ttlMs) {
    await query('UPDATE sessions SET expires_at = ? WHERE id = ?', [inMs(ttlMs), sessionId])
  },

  async removeByHash(tokenHash) {
    await query('DELETE FROM sessions WHERE token_hash = ?', [tokenHash])
  },

  // Déconnecte l'utilisateur partout (sauf éventuellement la session courante)
  async removeAllForUser(userId, exceptSessionId = null) {
    await query('DELETE FROM sessions WHERE user_id = ? AND (? IS NULL OR id <> ?)', [userId, exceptSessionId, exceptSessionId])
  },

  async purgeExpired() {
    await query('DELETE FROM sessions WHERE expires_at < NOW(3)')
  },
}
