import { query } from '../config/db.js'
import { newId } from '../utils/sql.js'

// Journal d'activité : qui a fait quoi, et quand
export const ActivityModel = {
  async create(entry, db = { query }) {
    await db.query(
      `INSERT INTO activity_log (id, user_id, user_name, action, entity_type, entity_id, contact_id, label, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        entry.user_id ?? null,
        entry.user_name?.slice(0, 150) ?? null,
        entry.action,
        entry.entity_type,
        entry.entity_id ?? null,
        entry.contact_id ?? null,
        entry.label?.slice(0, 255) ?? null,
        entry.details?.slice(0, 500) ?? null,
      ],
    )
  },

  /** Liste paginée par date (before = curseur ISO de la dernière ligne reçue) */
  async findAll({ contact_id, user_id, before, limit = 50 } = {}) {
    const where = []
    const values = []
    if (contact_id) {
      where.push('contact_id = ?')
      values.push(contact_id)
    }
    if (user_id) {
      where.push('user_id = ?')
      values.push(user_id)
    }
    if (before) {
      where.push('created_at < ?')
      values.push(before)
    }
    values.push(Math.min(Math.max(Number(limit) || 50, 1), 200))
    return query(
      `SELECT * FROM activity_log ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, id DESC LIMIT ?`,
      values,
    )
  },
}
