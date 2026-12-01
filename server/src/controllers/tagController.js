import { TagModel } from '../models/tagModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { assertUuid } from '../utils/validate.js'
import { ENUMS } from '../config/enums.js'
import { log } from '../services/activityService.js'

export const MAX_TAG_LENGTH = 40

/** Nom d'étiquette propre : espaces normalisés, 40 caractères maximum */
export function cleanTagName(value) {
  const name = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
  if (!name) throw new HttpError(400, "Le nom de l'étiquette est obligatoire")
  if (name.length > MAX_TAG_LENGTH) throw new HttpError(400, `Nom d'étiquette trop long (${MAX_TAG_LENGTH} caractères maximum)`)
  return name
}

function color(value) {
  if (value === undefined || value === null) return undefined
  if (!ENUMS.tag_color.includes(value)) throw new HttpError(400, 'Couleur invalide')
  return value
}

async function findOr404(id) {
  assertUuid(id)
  const tag = await TagModel.findById(id)
  if (!tag) throw new HttpError(404, 'Étiquette introuvable')
  return tag
}

export const tagController = {
  async list(req, res) {
    res.json(await TagModel.findAll())
  },

  async create(req, res) {
    const tag = await TagModel.create({ name: cleanTagName(req.body.name), color: color(req.body.color) })
    await log(req, { action: 'tag.create', entity_type: 'tag', entity_id: tag.id, label: tag.name })
    res.status(201).json(tag)
  },

  async update(req, res) {
    await findOr404(req.params.id)
    const tag = await TagModel.update(req.params.id, {
      name: req.body.name === undefined ? undefined : cleanTagName(req.body.name),
      color: color(req.body.color),
    })
    res.json(tag)
  },

  async remove(req, res) {
    const tag = await findOr404(req.params.id)
    await TagModel.remove(tag.id)
    await log(req, { action: 'tag.delete', entity_type: 'tag', entity_id: tag.id, label: tag.name })
    res.status(204).end()
  },
}
