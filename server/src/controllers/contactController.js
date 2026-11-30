import { ContactModel, CONTACT_FIELDS } from '../models/contactModel.js'
import { InteractionModel } from '../models/interactionModel.js'
import { QuoteModel } from '../models/quoteModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, required, assertUuid } from '../utils/validate.js'
import { transaction } from '../config/db.js'
import { buildUpdate } from '../utils/sql.js'

const ENUM_MAP = { kind: 'kind' }

async function findOr404(id) {
  assertUuid(id)
  const contact = await ContactModel.findById(id)
  if (!contact) throw new HttpError(404, 'Contact introuvable')
  return contact
}

export const contactController = {
  async list(req, res) {
    const { kind, search, stage, status } = req.query
    res.json(await ContactModel.findAll({ kind, search, stage, status }))
  },

  // Fiche complète : contact + historique + devis
  async show(req, res) {
    const contact = await findOr404(req.params.id)
    const [interactions, quotes] = await Promise.all([
      InteractionModel.findByContact(contact.id),
      QuoteModel.findAll({ contact_id: contact.id }),
    ])
    res.json({ ...contact, interactions, quotes })
  },

  async create(req, res) {
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    required(data, ['first_name', 'last_name'])
    if (data.kind === 'client') {
      data.client_status ??= 'actif'
      data.converted_at = new Date()
    }
    res.status(201).json(await ContactModel.create(data))
  },

  async update(req, res) {
    await findOr404(req.params.id)
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    res.json(await ContactModel.update(req.params.id, data))
  },

  async remove(req, res) {
    await findOr404(req.params.id)
    await ContactModel.remove(req.params.id)
    res.status(204).end()
  },

  // Prospect gagné -> client (avec infos de contrat optionnelles)
  async convert(req, res) {
    const contact = await findOr404(req.params.id)
    if (contact.kind === 'client') throw new HttpError(400, 'Ce contact est déjà client')
    const data = pick(req.body, CONTACT_FIELDS, ENUM_MAP)
    delete data.kind
    res.json(await ContactModel.convertToClient(contact.id, data))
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
      const created = await InteractionModel.create(contact.id, data, db)
      // Un prospect "nouveau" qu'on relance passe automatiquement à "contacté"
      if (contact.kind === 'prospect' && contact.pipeline_stage === 'nouveau' && !contactUpdate.pipeline_stage) {
        contactUpdate.pipeline_stage = 'contacte'
      }
      if (Object.keys(contactUpdate).length) await db.query(buildUpdate('contacts', contact.id, contactUpdate))
      else await db.query('UPDATE contacts SET updated_at = NOW() WHERE id = $1', [contact.id])
      return created
    })
    res.status(201).json(interaction)
  },

  async removeInteraction(req, res) {
    assertUuid(req.params.id)
    const deleted = await InteractionModel.remove(req.params.id)
    if (!deleted) throw new HttpError(404, 'Relance introuvable')
    res.status(204).end()
  },

  async followUps(req, res) {
    res.json(await ContactModel.findFollowUps())
  },
}
