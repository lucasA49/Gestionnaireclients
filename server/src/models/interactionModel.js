import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

const SELECT = 'SELECT i.*, u.name AS user_name FROM interactions i LEFT JOIN users u ON u.id = i.user_id'

// Historique des relances / échanges avec un contact
export const InteractionModel = {
  async findByContact(contactId) {
    return query(`${SELECT} WHERE i.contact_id = ? ORDER BY i.occurred_at DESC, i.created_at DESC`, [contactId])
  },

  async findById(id) {
    return queryOne(`${SELECT} WHERE i.id = ?`, [id])
  },

  // `db` permet d'écrire dans une transaction en cours (voir contactController.addInteraction)
  async create(contactId, { channel, outcome, notes, occurred_at, user_id }, db = { query, queryOne }) {
    const id = newId()
    await db.query(
      `INSERT INTO interactions (id, contact_id, user_id, channel, outcome, notes, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, NOW(3)))`,
      [id, contactId, user_id ?? null, channel, outcome ?? null, notes ?? null, occurred_at ?? null],
    )
    return db.queryOne(`${SELECT} WHERE i.id = ?`, [id])
  },

  async remove(id) {
    return (await query('DELETE FROM interactions WHERE id = ?', [id])).affectedRows > 0
  },

  async recent(limit = 8) {
    return query(
      `SELECT i.*, c.first_name, c.last_name, c.company, c.kind, u.name AS user_name
       FROM interactions i JOIN contacts c ON c.id = i.contact_id LEFT JOIN users u ON u.id = i.user_id
       ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT ?`,
      [Number(limit)],
    )
  },
}
