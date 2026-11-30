import { query, queryOne } from '../config/db.js'
import { buildInsert, buildUpdate, likeTerm } from '../utils/sql.js'

export const CONTACT_FIELDS = [
  'kind', 'first_name', 'last_name', 'job_title', 'email', 'phone',
  'company', 'company_type', 'sector', 'website', 'siret', 'address', 'postal_code', 'city',
  'source', 'pipeline_stage', 'temperature', 'estimated_value', 'next_follow_up_at', 'next_follow_up_note',
  'client_status', 'contract_type', 'contract_start', 'contract_end', 'contract_amount',
  'billing_frequency', 'auto_renew', 'notice_days', 'notes',
]

// Colonnes calculées utiles aux listes : dernière relance + nombre d'échanges.
// (sous-requêtes corrélées : LEFT JOIN LATERAL n'existe pas sur MariaDB)
const LIST_SELECT = `
  SELECT c.*,
         (SELECT i.occurred_at FROM interactions i WHERE i.contact_id = c.id ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT 1) AS last_interaction_at,
         (SELECT i.channel     FROM interactions i WHERE i.contact_id = c.id ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT 1) AS last_interaction_channel,
         (SELECT COUNT(*)      FROM interactions i WHERE i.contact_id = c.id) AS interaction_count
  FROM contacts c
`

export const ContactModel = {
  async findAll({ kind, search, stage, status } = {}) {
    const where = []
    const values = []
    if (kind) {
      where.push('c.kind = ?')
      values.push(kind)
    }
    if (stage) {
      where.push('c.pipeline_stage = ?')
      values.push(stage)
    }
    if (status) {
      where.push('c.client_status = ?')
      values.push(status)
    }
    if (search) {
      // Collation utf8mb4_unicode_ci : recherche insensible à la casse et aux accents
      const term = likeTerm(search)
      where.push('(c.first_name LIKE ? OR c.last_name LIKE ? OR c.company LIKE ? OR c.email LIKE ?)')
      values.push(term, term, term, term)
    }
    return query(`${LIST_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.updated_at DESC, c.id`, values)
  },

  async findById(id) {
    return queryOne(`${LIST_SELECT} WHERE c.id = ?`, [id])
  },

  async create(data) {
    const insert = buildInsert('contacts', data)
    await query(insert)
    return this.findById(insert.id)
  },

  async update(id, data) {
    if (Object.keys(data).length) await query(buildUpdate('contacts', id, data))
    return this.findById(id)
  },

  async convertToClient(id, data) {
    await query(
      buildUpdate('contacts', id, {
        ...data,
        kind: 'client',
        client_status: data.client_status ?? 'actif',
        converted_at: new Date(),
      }),
    )
    return this.findById(id)
  },

  async remove(id) {
    return (await query('DELETE FROM contacts WHERE id = ?', [id])).affectedRows > 0
  },

  // Agenda des relances (prospects + clients)
  async findFollowUps() {
    return query(`
      ${LIST_SELECT}
      WHERE c.next_follow_up_at IS NOT NULL
        AND (c.kind = 'client' OR c.pipeline_stage <> 'perdu')
      ORDER BY c.next_follow_up_at ASC, c.id
    `)
  },
}
