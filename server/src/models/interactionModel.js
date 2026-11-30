import { query } from '../config/db.js'

// Suivi : chaque appel, email, rendez-vous ou note lié à un client
export const InteractionModel = {
  async findByClient(clientId) {
    const { rows } = await query(
      'SELECT * FROM interactions WHERE client_id = $1 ORDER BY occurred_at DESC',
      [clientId],
    )
    return rows
  },

  async create(clientId, { type, notes, occurred_at, follow_up_at }) {
    const { rows } = await query(
      `INSERT INTO interactions (client_id, type, notes, occurred_at, follow_up_at)
       VALUES ($1, $2, $3, COALESCE($4, NOW()), $5) RETURNING *`,
      [clientId, type, notes, occurred_at, follow_up_at],
    )
    return rows[0]
  },
}
