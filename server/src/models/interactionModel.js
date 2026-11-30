import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

// Historique des relances / échanges avec un contact
export const InteractionModel = {
  async findByContact(contactId) {
    return query('SELECT * FROM interactions WHERE contact_id = ? ORDER BY occurred_at DESC, created_at DESC', [contactId])
  },

  // `db` permet d'écrire dans une transaction en cours (voir contactController.addInteraction)
  async create(contactId, { channel, outcome, notes, occurred_at }, db = { query, queryOne }) {
    const id = newId()
    await db.query(
      `INSERT INTO interactions (id, contact_id, channel, outcome, notes, occurred_at)
       VALUES (?, ?, ?, ?, ?, COALESCE(?, NOW(3)))`,
      [id, contactId, channel, outcome ?? null, notes ?? null, occurred_at ?? null],
    )
    return db.queryOne('SELECT * FROM interactions WHERE id = ?', [id])
  },

  async remove(id) {
    return (await query('DELETE FROM interactions WHERE id = ?', [id])).affectedRows > 0
  },

  async recent(limit = 8) {
    return query(
      `SELECT i.*, c.first_name, c.last_name, c.company, c.kind
       FROM interactions i JOIN contacts c ON c.id = i.contact_id
       ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT ?`,
      [Number(limit)],
    )
  },
}
