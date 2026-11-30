import { QuoteModel, QUOTE_FIELDS } from '../models/quoteModel.js'
import { SettingsModel } from '../models/settingsModel.js'
import { ContactModel } from '../models/contactModel.js'
import { InteractionModel } from '../models/interactionModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, required, assertUuid } from '../utils/validate.js'
import { buildQuotePdf } from '../services/pdfService.js'
import { isMailConfigured, sendMail } from '../services/mailService.js'

const ENUM_MAP = { status: 'quote_status' }

function parseItems(items) {
  if (items === undefined) return undefined
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(400, 'Le devis doit contenir au moins une ligne')
  return items.map((it, i) => {
    const description = String(it.description ?? '').trim()
    if (!description) throw new HttpError(400, `Ligne ${i + 1} : la désignation est obligatoire`)
    const quantity = Number(it.quantity ?? 1)
    const unit_price = Number(it.unit_price ?? 0)
    const vat_rate = Number(it.vat_rate ?? 0)
    if ([quantity, unit_price, vat_rate].some(Number.isNaN)) throw new HttpError(400, `Ligne ${i + 1} : montant invalide`)
    return { description, quantity, unit_price, vat_rate, unit: it.unit ? String(it.unit).trim() : null }
  })
}

const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

async function findOr404(id) {
  assertUuid(id)
  const quote = await QuoteModel.findById(id)
  if (!quote) throw new HttpError(404, 'Devis introuvable')
  return quote
}

// Le PDF a besoin de l'adresse complète du contact
async function quoteWithContact(id) {
  const quote = await findOr404(id)
  const contact = await ContactModel.findById(quote.contact_id)
  return {
    ...quote,
    address: contact.address,
    postal_code: contact.postal_code,
    city: contact.city,
    siret: contact.siret,
  }
}

export const quoteController = {
  async list(req, res) {
    const { contact_id, status } = req.query
    res.json(await QuoteModel.findAll({ contact_id, status }))
  },

  async show(req, res) {
    res.json(await findOr404(req.params.id))
  },

  async create(req, res) {
    const settings = await SettingsModel.get()
    const data = pick(req.body, QUOTE_FIELDS, ENUM_MAP)
    required(data, ['contact_id'])
    assertUuid(data.contact_id)
    const items = parseItems(req.body.items ?? [])
    data.issue_date ??= new Date().toISOString().slice(0, 10)
    data.valid_until ??= addDays(data.issue_date, settings.quote_validity_days)
    data.terms ??= settings.default_terms
    const id = await QuoteModel.create(data, items, { prefix: settings.quote_prefix, vatExempt: settings.vat_exempt })
    res.status(201).json(await QuoteModel.findById(id))
  },

  async update(req, res) {
    await findOr404(req.params.id)
    const settings = await SettingsModel.get()
    const data = pick(req.body, QUOTE_FIELDS, ENUM_MAP)
    const items = parseItems(req.body.items)
    await QuoteModel.update(req.params.id, data, items, { vatExempt: settings.vat_exempt })
    res.json(await QuoteModel.findById(req.params.id))
  },

  async setStatus(req, res) {
    await findOr404(req.params.id)
    const { status } = pick(req.body, ['status'], ENUM_MAP)
    required({ status }, ['status'])
    res.json(await QuoteModel.setStatus(req.params.id, status))
  },

  async duplicate(req, res) {
    const quote = await findOr404(req.params.id)
    const settings = await SettingsModel.get()
    const issue_date = new Date().toISOString().slice(0, 10)
    const id = await QuoteModel.create(
      {
        contact_id: quote.contact_id,
        title: quote.title,
        discount_rate: quote.discount_rate,
        notes: quote.notes,
        terms: quote.terms,
        issue_date,
        valid_until: addDays(issue_date, settings.quote_validity_days),
      },
      quote.items,
      { prefix: settings.quote_prefix, vatExempt: settings.vat_exempt },
    )
    res.status(201).json(await QuoteModel.findById(id))
  },

  async remove(req, res) {
    await findOr404(req.params.id)
    await QuoteModel.remove(req.params.id)
    res.status(204).end()
  },

  async pdf(req, res) {
    const [quote, settings] = await Promise.all([quoteWithContact(req.params.id), SettingsModel.get()])
    const buffer = await buildQuotePdf(quote, settings)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${quote.number}.pdf"`)
    res.send(buffer)
  },

  // Envoi du devis par email (PDF en pièce jointe) + trace dans l'historique du contact
  async send(req, res) {
    if (!isMailConfigured()) {
      throw new HttpError(400, "L'envoi d'emails n'est pas configuré (variables SMTP_* du fichier server/.env)")
    }
    const [quote, settings] = await Promise.all([quoteWithContact(req.params.id), SettingsModel.get()])
    const { to, subject, message } = req.body
    if (!to) throw new HttpError(400, 'Adresse email du destinataire obligatoire')

    const buffer = await buildQuotePdf(quote, settings)
    await sendMail({
      to,
      subject: subject || `Devis ${quote.number}`,
      text: message || '',
      attachments: [{ filename: `${quote.number}.pdf`, content: buffer }],
    })
    const updated = await QuoteModel.setStatus(quote.id, quote.status === 'brouillon' ? 'envoye' : quote.status)
    await InteractionModel.create(quote.contact_id, {
      channel: 'email',
      outcome: null,
      notes: `Devis ${quote.number} envoyé à ${to}`,
    })
    res.json(updated)
  },
}
