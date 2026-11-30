import { ActivityModel } from '../models/activityModel.js'
import { assertUuid, toDateTime } from '../utils/validate.js'

// Journal d'activité : complet pour les administrateurs, par fiche pour tout le monde
export const activityController = {
  async list(req, res) {
    const { user_id, before, limit } = req.query
    if (user_id) assertUuid(user_id)
    res.json(await ActivityModel.findAll({ user_id, before: before ? toDateTime(before, 'before') : undefined, limit }))
  },

  async forContact(req, res) {
    assertUuid(req.params.id)
    res.json(await ActivityModel.findAll({ contact_id: req.params.id, limit: 100 }))
  },
}
