import { query, transaction } from '../config/db.js'

export const QUOTE_FIELDS = ['contact_id', 'title', 'status', 'issue_date', 'valid_until', 'discount_rate', 'notes', 'terms']

const round = (n) => Math.round(n * 100) / 100

// Calcule les totaux à partir des lignes (remise globale appliquée sur le HT)
export function computeTotals(items, discountRate = 0, vatExempt = false) {
  const factor = 1 - (Number(discountRate) || 0) / 100
  let ht = 0
  let tva = 0
  for (const it of items) {
    const line = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0) * factor
    ht += line
    if (!vatExempt) tva += line * ((Number(it.vat_rate) || 0) / 100)
  }
  return { total_ht: round(ht), total_tva: round(tva), total_ttc: round(ht + tva) }
}

async function nextNumber(db, prefix) {
  const year = new Date().getFullYear()
  const base = `${prefix}-${year}-`
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(number FROM $2::int) AS INTEGER)), 0) + 1 AS n
     FROM quotes WHERE number LIKE $1`,
    [`${base}%`, base.length + 1],
  )
  return `${base}${String(rows[0].n).padStart(4, '0')}`
}

async function insertItems(db, quoteId, items) {
  for (const [position, it] of items.entries()) {
    await db.query(
      `INSERT INTO quote_items (quote_id, position, description, quantity, unit, unit_price, vat_rate)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [quoteId, position, it.description, it.quantity ?? 1, it.unit || null, it.unit_price ?? 0, it.vat_rate ?? 0],
    )
  }
}

const LIST_SELECT = `
  SELECT q.*, c.first_name, c.last_name, c.company, c.email AS contact_email, c.kind AS contact_kind
  FROM quotes q JOIN contacts c ON c.id = q.contact_id
`

export const QuoteModel = {
  async findAll({ contact_id, status } = {}) {
    const where = []
    const values = []
    if (contact_id) {
      values.push(contact_id)
      where.push(`q.contact_id = $${values.length}`)
    }
    if (status) {
      values.push(status)
      where.push(`q.status = $${values.length}`)
    }
    const { rows } = await query(
      `${LIST_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY q.created_at DESC`,
      values,
    )
    return rows
  },

  async findById(id) {
    const { rows } = await query(`${LIST_SELECT} WHERE q.id = $1`, [id])
    if (!rows[0]) return null
    const items = await query('SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY position', [id])
    return { ...rows[0], items: items.rows }
  },

  async create(data, items, { prefix, vatExempt }) {
    return transaction(async (db) => {
      const number = await nextNumber(db, prefix)
      const totals = computeTotals(items, data.discount_rate, vatExempt)
      const cols = { ...data, ...totals, number }
      const keys = Object.keys(cols)
      const { rows } = await db.query(
        `INSERT INTO quotes (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
        keys.map((k) => cols[k]),
      )
      await insertItems(db, rows[0].id, items)
      return rows[0].id
    })
  },

  async update(id, data, items, { vatExempt }) {
    return transaction(async (db) => {
      const cols = { ...data }
      if (items) {
        const discount = data.discount_rate ?? (await db.query('SELECT discount_rate FROM quotes WHERE id = $1', [id])).rows[0]?.discount_rate
        Object.assign(cols, computeTotals(items, discount, vatExempt))
      }
      const keys = Object.keys(cols)
      if (keys.length) {
        const { rowCount } = await db.query(
          `UPDATE quotes SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, updated_at = NOW() WHERE id = $${keys.length + 1}`,
          [...keys.map((k) => cols[k]), id],
        )
        if (!rowCount) return false
      }
      if (items) {
        await db.query('DELETE FROM quote_items WHERE quote_id = $1', [id])
        await insertItems(db, id, items)
      }
      return true
    })
  },

  async setStatus(id, status) {
    const { rows } = await query(
      `UPDATE quotes SET status = $1::varchar,
              sent_at = CASE WHEN $1::varchar = 'envoye' AND sent_at IS NULL THEN NOW() ELSE sent_at END,
              updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [status, id],
    )
    return rows[0] ?? null
  },

  async remove(id) {
    const { rowCount } = await query('DELETE FROM quotes WHERE id = $1', [id])
    return rowCount > 0
  },
}
