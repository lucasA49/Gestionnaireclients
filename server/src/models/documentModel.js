import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

const SELECT = `SELECT d.id, d.contact_id, d.original_name, d.mime_type, d.size, d.category, d.uploaded_by, d.created_at,
                       u.name AS uploaded_by_name
                FROM documents d LEFT JOIN users u ON u.id = d.uploaded_by`

export const DocumentModel = {
  async findByContact(contactId) {
    return query(`${SELECT} WHERE d.contact_id = ? ORDER BY d.created_at DESC, d.id`, [contactId])
  },

  /** Usage interne : inclut le nom de stockage sur le disque */
  async findByIdWithFile(id) {
    return queryOne('SELECT * FROM documents WHERE id = ?', [id])
  },

  async storedNamesForContact(contactId) {
    return (await query('SELECT stored_name FROM documents WHERE contact_id = ?', [contactId])).map((r) => r.stored_name)
  },

  async create({ contact_id, original_name, stored_name, mime_type, size, category, uploaded_by }) {
    const id = newId()
    await query(
      `INSERT INTO documents (id, contact_id, original_name, stored_name, mime_type, size, category, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, contact_id, original_name, stored_name, mime_type, size, category ?? null, uploaded_by ?? null],
    )
    return queryOne(`${SELECT} WHERE d.id = ?`, [id])
  },

  async remove(id) {
    return (await query('DELETE FROM documents WHERE id = ?', [id])).affectedRows > 0
  },
}
