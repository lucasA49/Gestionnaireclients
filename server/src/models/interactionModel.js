import { query } from '../config/db.js'

// Historique des relances / échanges avec un contact
export const InteractionModel = {
  async findByContact(contactId) {
    const { rows } = await query(
      'SELECT * FROM interactions WHERE contact_id = $1 ORDER BY occurred_at DESC',
      [contactId],
    )
    return rows
  },

  async create(contactId, { channel, outcome, notes, occurred_at }, db = { query }) {
    const { rows } = await db.query(
      `INSERT INTO interactions (contact_id, channel, outcome, notes, occurred_at)
       VALUES ($1, $2, $3, $4, COALESCE($5, NOW())) RETURNING *`,
      [contactId, channel, outcome, notes, occurred_at],
    )
    return rows[0]
  },

  async remove(id) {
    const { rowCount } = await query('DELETE FROM interactions WHERE id = $1', [id])
    return rowCount > 0
  },

  async recent(limit = 8) {
    const { rows } = await query(
      `SELECT i.*, c.first_name, c.last_name, c.company, c.kind
       FROM interactions i JOIN contacts c ON c.id = i.contact_id
       ORDER BY i.occurred_at DESC LIMIT $1`,
      [limit],
    )
    return rows
  },
}
