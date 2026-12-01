import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'

// Étiquettes des contacts
export const TagModel = {
  async findAll() {
    return query(
      `SELECT t.*, (SELECT COUNT(*) FROM contact_tags ct WHERE ct.tag_id = t.id) AS contact_count
       FROM tags t ORDER BY t.name, t.id`,
    )
  },

  async findById(id) {
    return queryOne('SELECT * FROM tags WHERE id = ?', [id])
  },

  async create({ name, color }) {
    const id = newId()
    await query('INSERT INTO tags (id, name, color) VALUES (?, ?, ?)', [id, name, color ?? 'slate'])
    return this.findById(id)
  },

  async update(id, { name, color }) {
    await query('UPDATE tags SET name = COALESCE(?, name), color = COALESCE(?, color) WHERE id = ?', [name ?? null, color ?? null, id])
    return this.findById(id)
  },

  async remove(id) {
    return (await query('DELETE FROM tags WHERE id = ?', [id])).affectedRows > 0
  },

  /** Étiquettes de plusieurs contacts : Map contact_id -> [{ id, name, color }] */
  async forContacts(ids) {
    const map = new Map(ids.map((id) => [id, []]))
    for (let i = 0; i < ids.length; i += 500) {
      const chunk = ids.slice(i, i + 500)
      const rows = await query(
        `SELECT ct.contact_id, t.id, t.name, t.color FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id
         WHERE ct.contact_id IN (${chunk.map(() => '?').join(', ')}) ORDER BY t.name`,
        chunk,
      )
      for (const r of rows) map.get(r.contact_id)?.push({ id: r.id, name: r.name, color: r.color })
    }
    return map
  },

  /** Remplace les étiquettes d'un contact */
  async setForContact(contactId, tagIds, db = { query }) {
    await db.query('DELETE FROM contact_tags WHERE contact_id = ?', [contactId])
    for (const tagId of new Set(tagIds)) await db.query('INSERT INTO contact_tags (contact_id, tag_id) VALUES (?, ?)', [contactId, tagId])
  },

  /** Identifiants des étiquettes nommées, créées si besoin (import CSV) */
  async idsForNames(names, db = { query, queryOne }) {
    const ids = []
    for (const name of new Set(names)) {
      const found = await db.queryOne('SELECT id FROM tags WHERE name = ?', [name])
      if (found) ids.push(found.id)
      else {
        const id = newId()
        await db.query('INSERT INTO tags (id, name) VALUES (?, ?)', [id, name])
        ids.push(id)
      }
    }
    return ids
  },
}
