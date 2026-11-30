import { CatalogModel, CATALOG_FIELDS } from '../models/catalogModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, required, assertUuid, optionalNumber } from '../utils/validate.js'
import { log } from '../services/activityService.js'

function parse(body, { creating }) {
  const data = pick(body, CATALOG_FIELDS)
  if (creating) required(data, ['name'])
  else if ('name' in data && !data.name) throw new HttpError(400, 'Le champ « name » est obligatoire')
  for (const [f, opts] of [['unit_price', { min: -1e9, max: 1e9 }], ['vat_rate', { min: 0, max: 100 }]]) {
    const n = optionalNumber(data[f], f, opts)
    if (n === undefined) continue
    if (n === null) delete data[f] // colonne NOT NULL : valeur par défaut conservée
    else data[f] = n
  }
  if ('is_active' in data) data.is_active = Boolean(data.is_active)
  return data
}

async function findOr404(id) {
  assertUuid(id)
  const item = await CatalogModel.findById(id)
  if (!item) throw new HttpError(404, 'Prestation introuvable')
  return item
}

export const catalogController = {
  async list(req, res) {
    res.json(await CatalogModel.findAll({ includeInactive: req.query.all === '1' }))
  },

  async create(req, res) {
    const item = await CatalogModel.create(parse(req.body, { creating: true }))
    await log(req, { action: 'catalog.create', entity_type: 'catalog', entity_id: item.id, label: item.name })
    res.status(201).json(item)
  },

  async update(req, res) {
    await findOr404(req.params.id)
    const item = await CatalogModel.update(req.params.id, parse(req.body, { creating: false }))
    await log(req, { action: 'catalog.update', entity_type: 'catalog', entity_id: item.id, label: item.name })
    res.json(item)
  },

  async remove(req, res) {
    const item = await findOr404(req.params.id)
    await CatalogModel.remove(item.id)
    await log(req, { action: 'catalog.delete', entity_type: 'catalog', entity_id: item.id, label: item.name })
    res.status(204).end()
  },
}
