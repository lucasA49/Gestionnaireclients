import { query, queryOne, transaction } from '../config/db.js'
import { buildInsert, buildUpdate, likeTerm } from '../utils/sql.js'
import { TagModel } from './tagModel.js'

// Ajoute les étiquettes à une liste de contacts
async function withTags(contacts) {
  if (!contacts.length) return contacts
  const tags = await TagModel.forContacts(contacts.map((c) => c.id))
  return contacts.map((c) => ({ ...c, tags: tags.get(c.id) ?? [] }))
}

export const CONTACT_FIELDS = [
  'kind', 'owner_id', 'first_name', 'last_name', 'job_title', 'email', 'phone',
  'company', 'company_type', 'sector', 'website', 'siret', 'address', 'postal_code', 'city',
  'source', 'pipeline_stage', 'temperature', 'estimated_value', 'next_follow_up_at', 'next_follow_up_note',
  'client_status', 'contract_type', 'contract_start', 'contract_end', 'contract_amount',
  'billing_frequency', 'auto_renew', 'notice_days', 'notes',
]

// Colonnes calculées utiles aux listes : responsable, dernière relance, nombre d'échanges.
// (sous-requêtes corrélées : LEFT JOIN LATERAL n'existe pas sur MariaDB)
const LIST_SELECT = `
  SELECT c.*,
         u.name AS owner_name,
         (SELECT i.occurred_at FROM interactions i WHERE i.contact_id = c.id ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT 1) AS last_interaction_at,
         (SELECT i.channel     FROM interactions i WHERE i.contact_id = c.id ORDER BY i.occurred_at DESC, i.created_at DESC LIMIT 1) AS last_interaction_channel,
         (SELECT COUNT(*)      FROM interactions i WHERE i.contact_id = c.id) AS interaction_count
  FROM contacts c
  LEFT JOIN users u ON u.id = c.owner_id
`

/**
 * Filtre « responsable » : 'me' (mes contacts), 'none' (non attribués) ou l'identifiant d'un utilisateur.
 * Ajoute la condition à where / values.
 */
function ownerFilter(owner, userId, where, values) {
  if (!owner) return
  if (owner === 'none') return where.push('c.owner_id IS NULL')
  where.push('c.owner_id = ?')
  values.push(owner === 'me' ? userId : owner)
}

export const ContactModel = {
  async findAll({ kind, search, stage, status, owner, userId, tag } = {}) {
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
    ownerFilter(owner, userId, where, values)
    if (tag) {
      where.push('EXISTS (SELECT 1 FROM contact_tags ct WHERE ct.contact_id = c.id AND ct.tag_id = ?)')
      values.push(tag)
    }
    if (search) {
      // Collation utf8mb4_unicode_ci : recherche insensible à la casse et aux accents
      const term = likeTerm(search)
      where.push('(c.first_name LIKE ? OR c.last_name LIKE ? OR c.company LIKE ? OR c.email LIKE ?)')
      values.push(term, term, term, term)
    }
    return withTags(await query(`${LIST_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.updated_at DESC, c.id`, values))
  },

  async findById(id) {
    const contact = await queryOne(`${LIST_SELECT} WHERE c.id = ?`, [id])
    return contact ? (await withTags([contact]))[0] : null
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
  async findFollowUps({ owner, userId } = {}) {
    const where = ['c.next_follow_up_at IS NOT NULL', "(c.kind = 'client' OR c.pipeline_stage <> 'perdu')"]
    const values = []
    ownerFilter(owner, userId, where, values)
    return withTags(await query(`${LIST_SELECT} WHERE ${where.join(' AND ')} ORDER BY c.next_follow_up_at ASC, c.id`, values))
  },

  /** Emails déjà présents en base (comparaison insensible à la casse grâce à la collation) */
  async existingEmails(emails) {
    if (!emails.length) return new Set()
    const rows = []
    for (let i = 0; i < emails.length; i += 500) {
      const chunk = emails.slice(i, i + 500)
      rows.push(...(await query(`SELECT email FROM contacts WHERE email IN (${chunk.map(() => '?').join(', ')})`, chunk)))
    }
    return new Set(rows.map((r) => r.email.toLowerCase()))
  },

  /** Import en masse : tout ou rien (transaction) */
  async createMany(rows) {
    return transaction(async (db) => {
      for (const { tags, ...row } of rows) {
        const insert = buildInsert('contacts', row)
        await db.query(insert)
        if (tags?.length) await TagModel.setForContact(insert.id, await TagModel.idsForNames(tags, db), db)
      }
      return rows.length
    })
  },

  /** Recherche globale (palette Ctrl+K) */
  async search(term, limit = 8) {
    const t = likeTerm(term)
    return query(
      `SELECT c.id, c.kind, c.first_name, c.last_name, c.company, c.email, c.city, c.pipeline_stage, c.client_status
       FROM contacts c
       WHERE c.first_name LIKE ? OR c.last_name LIKE ? OR CONCAT(c.first_name, ' ', c.last_name) LIKE ?
          OR c.company LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.city LIKE ?
       ORDER BY (c.company LIKE ? OR c.last_name LIKE ?) DESC, c.updated_at DESC, c.id
       LIMIT ?`,
      [t, t, t, t, t, t, t, likeTerm(term).slice(1), likeTerm(term).slice(1), Number(limit)],
    )
  },
}
