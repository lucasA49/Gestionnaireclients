import { query, queryOne } from '../config/db.js'
import { buildInsert, buildUpdate } from '../utils/sql.js'

export const CATALOG_FIELDS = ['name', 'description', 'category', 'unit', 'unit_price', 'vat_rate', 'is_active']

// Catalogue des prestations et tarifs habituels
export const CatalogModel = {
  async findAll({ includeInactive = false } = {}) {
    return query(
      `SELECT * FROM catalog_items ${includeInactive ? '' : 'WHERE is_active = 1'}
       ORDER BY category IS NULL, category, name, id`,
    )
  },

  async findById(id) {
    return queryOne('SELECT * FROM catalog_items WHERE id = ?', [id])
  },

  async create(data) {
    const insert = buildInsert('catalog_items', data)
    await query(insert)
    return this.findById(insert.id)
  },

  async update(id, data) {
    if (Object.keys(data).length) await query(buildUpdate('catalog_items', id, data))
    return this.findById(id)
  },

  async remove(id) {
    return (await query('DELETE FROM catalog_items WHERE id = ?', [id])).affectedRows > 0
  },
}
