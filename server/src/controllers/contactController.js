import { ContactModel, CONTACT_FIELDS } from '../models/contactModel.js'
import { InteractionModel } from '../models/interactionModel.js'
import { QuoteModel } from '../models/quoteModel.js'
import { DocumentModel } from '../models/documentModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, required, assertUuid, optionalNumber } from '../utils/validate.js'
import { transaction } from '../config/db.js'
import { buildUpdate } from '../utils/sql.js'
import { deleteFile } from '../services/fileStorage.js'
import { log, contactLabel } from '../services/activityService.js'
import { STAGE_LABELS } from '../config/labels.js'
import { TagModel } from '../models/tagModel.js'
import { cleanTagName } from './tagController.js'

const ENUM_MAP = { kind: 'kind' }
const OWNER_FILTER = /^(me|none|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const MAX_IMPORT_ROWS = 2000

// Longueurs maximales (alignées sur le schéma) : vérifiées ligne par ligne à l'import
const MAX_LENGTH = {
  first_name: 100, last_name: 100, job_title: 120, email: 255, phone: 30, company: 150, sector: 120,
  website: 255, siret: 20, address: 255, postal_code: 10, city: 100, next_follow_up_note: 255,
}
const NUMBERS = { estimated_value: { min: 0, max: 1e10 }, contract_amount: { min: 0, max: 1e10 }, notice_days: { min: 0, max: 3650 } }

async function findOr404(id) {
  assertUuid(id)
  const contact = await ContactModel.findById(id)
  if (!contact) throw new HttpError(404, 'Contact introuvable')
  return contact
}

/** tag_ids : liste d'identifiants d'étiquettes (undefined = ne pas modifier) */
function tagIds(body) {
  if (body.tag_ids === undefined) return undefined
  if (!Array.isArray(body.tag_ids) || body.tag_ids.length > 50) throw new HttpError(400, 'Étiquettes invalides')
  body.tag_ids.forEach(assertUuid)
  return body.tag_ids
}

const ownerParam = (value) => {
  if (!value) return undefined
  if (!OWNER_FILTER.test(value)) throw new HttpError(400, 'Filtre « responsable » invalide')
  return value
}

// owner_id : identifiant d'utilisateur ou null (non attribué)
function checkOwner(data) {
  if (data.owner_id !== undefined && data.owner_id !== null) assertUuid(data.owner_id)
}

/** Valide et normalise une ligne d'import ; lève une HttpError explicite */
function importRow(raw, kind) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'Ligne invalide')
  const data = pick(raw, CONTACT_FIELDS.filter((f) => f !== 'kind' && f !== 'owner_id'))
  required(data, ['first_name', 'last_name'])
  for (const [f, max] of Object.entries(MAX_LENGTH)) {
    if (typeof data[f] === 'string' && data[f].length > max) throw new HttpError(400, `« ${f} » dépasse ${max} caractères`)
  }
  for (const [f, opts] of Object.entries(NUMBERS)) {
    const n = optionalNumber(data[f], f, opts)
    if (n !== undefined) data[f] = n
  }
  if ('auto_renew' in data) data.auto_renew = Boolean(data.auto_renew)
  // Étiquettes : liste de noms (« VIP, Salon 2026 » ou tableau), créées si elles n'existent pas
  if (raw.tags !== undefined && raw.tags !== null && raw.tags !== '') {
    const names = Array.isArray(raw.tags) ? raw.tags : String(raw.tags).split(/[,;|]/)
    data.tags = [...new Set(names.map((n) => String(n).replace(/\s+/g, ' ').trim()).filter(Boolean))].map(cleanTagName).slice(0, 20)
  }
  data.kind = kind
  if (kind === 'client') {
    data.client_status ??= 'actif'
    data.converted_at = new Date()
  }
  return data
}

export const contactController = {
  async list(req, res) {
    const { kind, search, stage, status, tag } = req.query
    if (tag) assertUuid(tag)
    res.json(await ContactModel.findAll({ kind, search, stage, status, tag, owner: ownerParam(req.query.owner), userId: req.user.id }))
  },

  // Fiche complète : contact + historique + devis + documents
  async show(req, res) {
    const contact = await findOr404(req.params.id)
    const [interactions, quotes, documents] = await Promise.all([
      InteractionModel.findByContact(contact.id),
      QuoteModel.findAll({ contact_id: contact.id }),
      DocumentModel.findByContact(contact.id),
    ])
    res.json({ ...contact, interactions, quotes, documents })
  },

  async create(req, res) {
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    required(data, ['first_name', 'last_name'])
    checkOwner(data)
    const tags = tagIds(req.body)
    if (data.owner_id === undefined) data.owner_id = req.user.id // par défaut : la personne qui crée la fiche
    if (data.kind === 'client') {
      data.client_status ??= 'actif'
      data.converted_at = new Date()
    }
    let contact = await ContactModel.create(data)
    if (tags?.length) {
      await TagModel.setForContact(contact.id, tags)
      contact = await ContactModel.findById(contact.id)
    }
    await log(req, { action: 'contact.create', entity_type: 'contact', entity_id: contact.id, contact_id: contact.id, label: contactLabel(contact), details: contact.kind === 'client' ? 'Client' : 'Prospect' })
    res.status(201).json(contact)
  },

  async update(req, res) {
    const before = await findOr404(req.params.id)
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    checkOwner(data)
    const tags = tagIds(req.body)
    if (tags) await TagModel.setForContact(req.params.id, tags)
    const contact = await ContactModel.update(req.params.id, data)

    // Journal : on détaille les changements qui comptent
    const changes = []
    if (data.pipeline_stage && data.pipeline_stage !== before.pipeline_stage) changes.push(`Étape : ${STAGE_LABELS[before.pipeline_stage] ?? '—'} → ${STAGE_LABELS[data.pipeline_stage]}`)
    if (data.owner_id !== undefined && data.owner_id !== before.owner_id) changes.push(`Responsable : ${contact.owner_name ?? 'non attribué'}`)
    if (tags) {
      const names = (list) => list.map((t) => t.name).sort().join(', ')
      if (names(before.tags) !== names(contact.tags)) changes.push(`Étiquettes : ${names(contact.tags) || 'aucune'}`)
    }
    const action = changes.length && Object.keys(data).length === 1 && data.pipeline_stage ? 'contact.stage' : 'contact.update'
    await log(req, { action, entity_type: 'contact', entity_id: contact.id, contact_id: contact.id, label: contactLabel(contact), details: changes.join(' · ') || null })
    res.json(contact)
  },

  async remove(req, res) {
    const contact = await findOr404(req.params.id)
    const files = await DocumentModel.storedNamesForContact(contact.id)
    await ContactModel.remove(contact.id)
    await Promise.all(files.map(deleteFile)) // les documents suivent la fiche
    await log(req, { action: 'contact.delete', entity_type: 'contact', entity_id: contact.id, label: contactLabel(contact), details: files.length ? `${files.length} document(s) supprimé(s)` : null })
    res.status(204).end()
  },

  // Prospect gagné -> client (avec infos de contrat optionnelles)
  async convert(req, res) {
    const contact = await findOr404(req.params.id)
    if (contact.kind === 'client') throw new HttpError(400, 'Ce contact est déjà client')
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    delete data.kind
    checkOwner(data)
    const updated = await ContactModel.convertToClient(contact.id, data)
    await log(req, { action: 'contact.convert', entity_type: 'contact', entity_id: contact.id, contact_id: contact.id, label: contactLabel(updated) })
    res.json(updated)
  },

  async listInteractions(req, res) {
    await findOr404(req.params.id)
    res.json(await InteractionModel.findByContact(req.params.id))
  },

  /**
   * Enregistre une relance effectuée, et en option :
   *  - planifie la prochaine (next_follow_up_at / next_follow_up_note, null pour effacer)
   *  - fait avancer le prospect dans le pipeline (pipeline_stage)
   */
  async addInteraction(req, res) {
    const contact = await findOr404(req.params.id)
    const data = pick(req.body, ['channel', 'outcome', 'notes', 'occurred_at'])
    required(data, ['channel'])
    const contactUpdate = pick(req.body, ['next_follow_up_at', 'next_follow_up_note', 'pipeline_stage'])

    const interaction = await transaction(async (db) => {
      const created = await InteractionModel.create(contact.id, { ...data, user_id: req.user.id }, db)
      // Un prospect "nouveau" qu'on relance passe automatiquement à "contacté"
      if (contact.kind === 'prospect' && contact.pipeline_stage === 'nouveau' && !contactUpdate.pipeline_stage) {
        contactUpdate.pipeline_stage = 'contacte'
      }
      if (Object.keys(contactUpdate).length) await db.query(buildUpdate('contacts', contact.id, contactUpdate))
      else await db.query('UPDATE contacts SET updated_at = NOW(3) WHERE id = ?', [contact.id])
      return created
    })
    await log(req, { action: 'interaction.create', entity_type: 'interaction', entity_id: interaction.id, contact_id: contact.id, label: contactLabel(contact), details: data.channel })
    res.status(201).json(interaction)
  },

  async removeInteraction(req, res) {
    assertUuid(req.params.id)
    const interaction = await InteractionModel.findById(req.params.id)
    if (!interaction) throw new HttpError(404, 'Relance introuvable')
    await InteractionModel.remove(interaction.id)
    const contact = await ContactModel.findById(interaction.contact_id)
    await log(req, { action: 'interaction.delete', entity_type: 'interaction', entity_id: interaction.id, contact_id: interaction.contact_id, label: contactLabel(contact), details: interaction.channel })
    res.status(204).end()
  },

  async followUps(req, res) {
    res.json(await ContactModel.findFollowUps({ owner: ownerParam(req.query.owner), userId: req.user.id }))
  },

  /**
   * Import en masse (fichier CSV analysé par l'interface).
   * Corps : { kind, rows: [{ first_name, last_name, … }], skip_duplicates = true, dry_run = false, owner_id? }
   * Les lignes valides sont importées ensemble (tout ou rien) ; les lignes invalides sont listées.
   */
  async import(req, res) {
    const { kind = 'prospect', rows, skip_duplicates = true, dry_run = false } = req.body
    if (!['prospect', 'client'].includes(kind)) throw new HttpError(400, 'Type de contact invalide')
    if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(400, 'Aucune ligne à importer')
    if (rows.length > MAX_IMPORT_ROWS) throw new HttpError(400, `Maximum ${MAX_IMPORT_ROWS} lignes par import`)
    const owner = req.body.owner_id === undefined ? req.user.id : req.body.owner_id
    if (owner !== null) assertUuid(owner)

    const valid = []
    const errors = []
    rows.forEach((raw, index) => {
      try {
        valid.push({ index, data: { ...importRow(raw, kind), owner_id: owner } })
      } catch (err) {
        if (!(err instanceof HttpError)) throw err
        errors.push({ row: index + 1, message: err.message })
      }
    })

    // Doublons : email déjà en base, ou présent plus haut dans le fichier
    const duplicates = []
    let toCreate = valid
    if (skip_duplicates) {
      const known = await ContactModel.existingEmails([...new Set(valid.map((v) => v.data.email?.toLowerCase()).filter(Boolean))])
      toCreate = valid.filter((v) => {
        const email = v.data.email?.toLowerCase()
        if (!email) return true
        if (known.has(email)) {
          duplicates.push({ row: v.index + 1, email: v.data.email })
          return false
        }
        known.add(email)
        return true
      })
    }

    const created = dry_run ? 0 : await ContactModel.createMany(toCreate.map((v) => v.data))
    if (created) {
      await log(req, { action: 'contact.import', entity_type: 'contact', label: `${created} ${kind === 'client' ? 'client' : 'prospect'}${created > 1 ? 's' : ''} importé${created > 1 ? 's' : ''}` })
    }
    res.json({ created, ready: toCreate.length, duplicates, errors, dry_run: Boolean(dry_run) })
  },
}
