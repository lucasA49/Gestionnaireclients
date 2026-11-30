import { query, queryOne, transaction } from '../config/db.js'
import { buildInsert, newId, likeTerm } from '../utils/sql.js'
import { currentYear } from '../utils/dates.js'
import { computeTotals } from '../utils/totals.js'

export const QUOTE_FIELDS = ['contact_id', 'title', 'status', 'issue_date', 'valid_until', 'discount_rate', 'notes', 'terms']

export { computeTotals } // ré-export : utilisé par les contrôleurs et les tests

// Numéro suivant pour l'année en cours : PREFIXE-AAAA-0001, 0002…
async function nextNumber(db, prefix) {
  const base = `${prefix}-${currentYear()}-`
  const pattern = `${base.replace(/[\\%_]/g, (c) => `\\${c}`)}%` // le préfixe ne doit pas servir de joker
  const row = await db.queryOne(
    'SELECT COALESCE(MAX(CAST(SUBSTRING(`number`, ?) AS UNSIGNED)), 0) + 1 AS n FROM quotes WHERE `number` LIKE ?',
    [base.length + 1, pattern],
  )
  return `${base}${String(row.n).padStart(4, '0')}`
}

async function insertItems(db, quoteId, items) {
  for (const [position, it] of items.entries()) {
    await db.query(
      'INSERT INTO quote_items (id, quote_id, `position`, description, quantity, unit, unit_price, vat_rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [newId(), quoteId, position, it.description, it.quantity ?? 1, it.unit || null, it.unit_price ?? 0, it.vat_rate ?? 0],
    )
  }
}

// Deux devis créés au même instant peuvent calculer le même numéro : le second est rejoué
const isNumberConflict = (err) => err.code === 'ER_DUP_ENTRY' && /uq_quotes_number/.test(err.message)
const isDeadlock = (err) => err.code === 'ER_LOCK_DEADLOCK' || err.code === 'ER_LOCK_WAIT_TIMEOUT'

const LIST_SELECT = `
  SELECT q.*, c.first_name, c.last_name, c.company, c.email AS contact_email, c.kind AS contact_kind
  FROM quotes q JOIN contacts c ON c.id = q.contact_id
`

export const QuoteModel = {
  async findAll({ contact_id, status } = {}) {
    const where = []
    const values = []
    if (contact_id) {
      where.push('q.contact_id = ?')
      values.push(contact_id)
    }
    if (status) {
      where.push('q.status = ?')
      values.push(status)
    }
    return query(
      `${LIST_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY q.created_at DESC, q.\`number\` DESC`,
      values,
    )
  },

  async findById(id) {
    const quote = await queryOne(`${LIST_SELECT} WHERE q.id = ?`, [id])
    if (!quote) return null
    const items = await query('SELECT * FROM quote_items WHERE quote_id = ? ORDER BY `position`', [id])
    return { ...quote, items }
  },

  async create(data, items, { prefix, vatExempt }) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await transaction(async (db) => {
          const number = await nextNumber(db, prefix)
          const totals = computeTotals(items, data.discount_rate, vatExempt)
          const insert = buildInsert('quotes', { ...data, ...totals, number })
          await db.query(insert)
          await insertItems(db, insert.id, items)
          return insert.id
        })
      } catch (err) {
        if (attempt < 5 && (isNumberConflict(err) || isDeadlock(err))) continue
        throw err
      }
    }
  },

  async update(id, data, items, { vatExempt }) {
    return transaction(async (db) => {
      const cols = { ...data }
      if (items) {
        const discount = data.discount_rate ?? (await db.queryOne('SELECT discount_rate FROM quotes WHERE id = ?', [id]))?.discount_rate
        Object.assign(cols, computeTotals(items, discount, vatExempt))
      }
      const keys = Object.keys(cols)
      if (keys.length) {
        const result = await db.query(
          `UPDATE quotes SET ${keys.map((k) => `\`${k}\` = ?`).join(', ')}, updated_at = NOW(3) WHERE id = ?`,
          [...keys.map((k) => cols[k]), id],
        )
        if (!result.affectedRows) return false
      }
      if (items) {
        await db.query('DELETE FROM quote_items WHERE quote_id = ?', [id])
        await insertItems(db, id, items)
      }
      return true
    })
  },

  // Passer à « envoyé » mémorise la date du premier envoi ; « accepté », la date de signature
  async setStatus(id, status) {
    await query(
      `UPDATE quotes SET
              sent_at = CASE WHEN ? = 'envoye' AND sent_at IS NULL THEN NOW(3) ELSE sent_at END,
              accepted_at = CASE WHEN ? = 'accepte' THEN COALESCE(CASE WHEN status = 'accepte' THEN accepted_at END, NOW(3)) ELSE NULL END,
              status = ?,
              updated_at = NOW(3)
       WHERE id = ?`,
      [status, status, status, id],
    )
    return queryOne('SELECT * FROM quotes WHERE id = ?', [id])
  },

  async remove(id) {
    return (await query('DELETE FROM quotes WHERE id = ?', [id])).affectedRows > 0
  },

  /** Recherche globale (palette Ctrl+K) : numéro, titre, entreprise ou nom du contact */
  async search(term, limit = 6) {
    const t = likeTerm(term)
    return query(
      `${LIST_SELECT}
       WHERE q.\`number\` LIKE ? OR q.title LIKE ? OR c.company LIKE ? OR c.last_name LIKE ? OR c.first_name LIKE ?
       ORDER BY q.created_at DESC, q.id LIMIT ?`,
      [t, t, t, t, t, Number(limit)],
    )
  },
}
