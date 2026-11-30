import { ClientModel } from '../models/clientModel.js'
import { InteractionModel } from '../models/interactionModel.js'
import { HttpError } from '../middlewares/errorHandler.js'

// CONTROLLER : reçoit la requête, valide, appelle le modèle, renvoie la réponse.
export const clientController = {
  async list(req, res) {
    res.json(await ClientModel.findAll())
  },

  async show(req, res) {
    const client = await ClientModel.findById(req.params.id)
    if (!client) throw new HttpError(404, 'Client introuvable')
    res.json(client)
  },

  async create(req, res) {
    const { first_name, last_name } = req.body
    if (!first_name || !last_name) throw new HttpError(400, 'Prénom et nom obligatoires')
    res.status(201).json(await ClientModel.create(req.body))
  },

  async update(req, res) {
    const client = await ClientModel.update(req.params.id, req.body)
    if (!client) throw new HttpError(404, 'Client introuvable')
    res.json(client)
  },

  async remove(req, res) {
    const deleted = await ClientModel.remove(req.params.id)
    if (!deleted) throw new HttpError(404, 'Client introuvable')
    res.status(204).end()
  },

  async listInteractions(req, res) {
    res.json(await InteractionModel.findByClient(req.params.id))
  },

  async addInteraction(req, res) {
    if (!req.body.type) throw new HttpError(400, "Type d'interaction obligatoire")
    res.status(201).json(await InteractionModel.create(req.params.id, req.body))
  },
}
