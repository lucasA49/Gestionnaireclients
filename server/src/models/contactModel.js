import { query } from '../config/db.js'
import { buildInsert, buildUpdate } from '../utils/sql.js'

export const CONTACT_FIELDS = [
  'kind', 'first_name', 'last_name', 'job_title', 'email', 'phone',
  'company', 'company_type', 'sector', 'website', 'siret', 'address', 'postal_code', 'city',
  'source', 'pipeline_stage', 'temperature', 'estimated_value', 'next_follow_up_at', 'next_follow_up_note',
  'client_status', 'contract_type', 'contract_start', 'contract_end', 'contract_amount',
  'billing_frequency', 'auto_renew', 'notice_days', 'notes',
]

// Colonnes calculées utiles aux listes : dernière relance + nombre d'échanges
const LIST_SELECT = `
  SELECT c.*,
         li.occurred_at AS last_interaction_at,
         li.channel     AS last_interaction_channel,
         (SELECT COUNT(*) FROM interactions i WHERE i.contact_id = c.id) AS interaction_count
  FROM contacts c
  LEFT JOIN LATERAL (
    SELECT occurred_at, channel FROM interactions i
    WHERE i.contact_id = c.id ORDER BY occurred_at DESC LIMIT 1
  ) li ON TRUE
`

export const ContactModel = {
  async findAll({ kind, search, stage, status } = {}) {
    const where = []
    const values = []
    if (kind) {
      values.push(kind)
      where.push(`c.kind = $${values.length}`)
    }
    if (stage) {
      values.push(stage)
      where.push(`c.pipeline_stage = $${values.length}`)
    }
    if (status) {
      values.push(status)
      where.push(`c.client_status = $${values.length}`)
    }
    if (search) {
      values.push(`%${search}%`)
      const p = `$${values.length}`
      where.push(`(c.first_name ILIKE ${p} OR c.last_name ILIKE ${p} OR c.company ILIKE ${p} OR c.email ILIKE ${p})`)
    }
    const sql = `${LIST_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.updated_at DESC`
    const { rows } = await query(sql, values)
    return rows
  },

  async findById(id) {
    const { rows } = await query(`${LIST_SELECT} WHERE c.id = $1`, [id])
    return rows[0] ?? null
  },

  async create(data) {
    const { rows } = await query(buildInsert('contacts', data))
    return rows[0]
  },

  async update(id, data) {
    if (Object.keys(data).length === 0) return this.findById(id)
    const { rows } = await query(buildUpdate('contacts', id, data))
    return rows[0] ?? null
  },

  async convertToClient(id, data) {
    const { rows } = await query(
      buildUpdate('contacts', id, {
        ...data,
        kind: 'client',
        client_status: data.client_status ?? 'actif',
        converted_at: new Date(),
      }),
    )
    return rows[0] ?? null
  },

  async remove(id) {
    const { rowCount } = await query('DELETE FROM contacts WHERE id = $1', [id])
    return rowCount > 0
  },

  // Agenda des relances (prospects + clients)
  async findFollowUps() {
    const { rows } = await query(`
      ${LIST_SELECT}
      WHERE c.next_follow_up_at IS NOT NULL
        AND (c.kind = 'client' OR c.pipeline_stage <> 'perdu')
      ORDER BY c.next_follow_up_at ASC
    `)
    return rows
  },
}
