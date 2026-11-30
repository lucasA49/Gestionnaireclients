import { query, queryOne } from '../config/db.js'
import { buildInsert, buildUpdate } from '../utils/sql.js'

export const TEMPLATE_FIELDS = ['name', 'channel', 'subject', 'body']

// Modèles de messages de relance
export const TemplateModel = {
  async findAll() {
    return query('SELECT * FROM message_templates ORDER BY channel, name, id')
  },

  async findById(id) {
    return queryOne('SELECT * FROM message_templates WHERE id = ?', [id])
  },

  async create(data) {
    const insert = buildInsert('message_templates', data)
    await query(insert)
    return this.findById(insert.id)
  },

  async update(id, data) {
    if (Object.keys(data).length) await query(buildUpdate('message_templates', id, data))
    return this.findById(id)
  },

  async remove(id) {
    return (await query('DELETE FROM message_templates WHERE id = ?', [id])).affectedRows > 0
  },
}
