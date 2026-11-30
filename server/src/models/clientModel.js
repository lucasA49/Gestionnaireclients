import { query } from '../config/db.js'

// MODEL : uniquement l'accès aux données (SQL). Aucune logique HTTP ici.
const FIELDS = ['first_name', 'last_name', 'company', 'email', 'phone', 'status', 'notes']

export const ClientModel = {
  async findAll() {
    const { rows } = await query('SELECT * FROM clients ORDER BY created_at DESC')
    return rows
  },

  async findById(id) {
    const { rows } = await query('SELECT * FROM clients WHERE id = $1', [id])
    return rows[0] ?? null
  },

  async create(data) {
    const cols = FIELDS.filter((f) => data[f] !== undefined)
    const values = cols.map((c) => data[c])
    const placeholders = cols.map((_, i) => `$${i + 1}`)
    const { rows } = await query(
      `INSERT INTO clients (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`,
      values,
    )
    return rows[0]
  },

  async update(id, data) {
    const cols = FIELDS.filter((f) => data[f] !== undefined)
    if (cols.length === 0) return this.findById(id)
    const sets = cols.map((c, i) => `${c} = $${i + 1}`)
    const { rows } = await query(
      `UPDATE clients SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${cols.length + 1} RETURNING *`,
      [...cols.map((c) => data[c]), id],
    )
    return rows[0] ?? null
  },

  async remove(id) {
    const { rowCount } = await query('DELETE FROM clients WHERE id = $1', [id])
    return rowCount > 0
  },
}
