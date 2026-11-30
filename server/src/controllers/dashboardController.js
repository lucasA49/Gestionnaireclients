import { DashboardModel } from '../models/dashboardModel.js'
import { InteractionModel } from '../models/interactionModel.js'
import { QuoteModel } from '../models/quoteModel.js'

export const dashboardController = {
  async show(req, res) {
    const [stats, pipeline, expiringContracts, followUps, recentInteractions, quotes] = await Promise.all([
      DashboardModel.stats(),
      DashboardModel.pipeline(),
      DashboardModel.expiringContracts(),
      DashboardModel.upcomingFollowUps(),
      InteractionModel.recent(),
      QuoteModel.findAll(),
    ])
    res.json({ stats, pipeline, expiringContracts, followUps, recentInteractions, recentQuotes: quotes.slice(0, 6) })
  },
}
