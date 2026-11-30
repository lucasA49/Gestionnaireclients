import { TemplateModel, TEMPLATE_FIELDS } from '../models/templateModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, required, assertUuid } from '../utils/validate.js'
import { log } from '../services/activityService.js'

async function findOr404(id) {
  assertUuid(id)
  const t = await TemplateModel.findById(id)
  if (!t) throw new HttpError(404, 'Modèle introuvable')
  return t
}

function parse(body, { creating }) {
  const data = pick(body, TEMPLATE_FIELDS)
  if (creating) required(data, ['name', 'body'])
  for (const f of ['name', 'body', 'channel']) {
    if (!creating && f in data && !data[f]) throw new HttpError(400, `Le champ « ${f} » est obligatoire`)
  }
  return data
}

export const templateController = {
  async list(req, res) {
    res.json(await TemplateModel.findAll())
  },

  async create(req, res) {
    const t = await TemplateModel.create(parse(req.body, { creating: true }))
    await log(req, { action: 'template.create', entity_type: 'template', entity_id: t.id, label: t.name })
    res.status(201).json(t)
  },

  async update(req, res) {
    await findOr404(req.params.id)
    const t = await TemplateModel.update(req.params.id, parse(req.body, { creating: false }))
    await log(req, { action: 'template.update', entity_type: 'template', entity_id: t.id, label: t.name })
    res.json(t)
  },

  async remove(req, res) {
    const t = await findOr404(req.params.id)
    await TemplateModel.remove(t.id)
    await log(req, { action: 'template.delete', entity_type: 'template', entity_id: t.id, label: t.name })
    res.status(204).end()
  },
}
