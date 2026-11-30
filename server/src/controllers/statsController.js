import { computeStats } from '../services/statsService.js'

export const statsController = {
  async show(req, res) {
    const months = Math.min(Math.max(Number.parseInt(req.query.months, 10) || 12, 1), 36)
    res.json(await computeStats({ months }))
  },
}
