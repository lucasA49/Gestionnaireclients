import { ContactModel } from '../models/contactModel.js'
import { QuoteModel } from '../models/quoteModel.js'

// Recherche globale (palette Ctrl+K) : contacts et devis
export const searchController = {
  async search(req, res) {
    const q = String(req.query.q ?? '').trim().slice(0, 100)
    if (q.length < 2) return res.json({ contacts: [], quotes: [] })
    const [contacts, quotes] = await Promise.all([ContactModel.search(q), QuoteModel.search(q)])
    res.json({
      contacts,
      quotes: quotes.map(({ id, number, title, status, total_ttc, first_name, last_name, company }) => ({ id, number, title, status, total_ttc, first_name, last_name, company })),
    })
  },
}
