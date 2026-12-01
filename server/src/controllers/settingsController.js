import { SettingsModel, SETTINGS_FIELDS } from '../models/settingsModel.js'
import { isMailConfigured, sendMail } from '../services/mailService.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick, optionalNumber } from '../utils/validate.js'
import { sendDigestPreview } from '../services/alertService.js'

// Bornes des réglages numériques
const NUMBERS = {
  alert_hour: { min: 0, max: 23 },
  contract_alert_days: { min: 1, max: 365 },
  quote_reminder_days: { min: 1, max: 90 },
}

export const settingsController = {
  async show(req, res) {
    res.json({ ...(await SettingsModel.get()), mail_configured: isMailConfigured() })
  },

  async update(req, res) {
    const data = pick(req.body, SETTINGS_FIELDS)
    for (const [f, opts] of Object.entries(NUMBERS)) {
      const n = optionalNumber(data[f], f, opts)
      if (n === undefined) continue
      if (n === null || !Number.isInteger(n)) throw new HttpError(400, `Valeur invalide pour « ${f} »`)
      data[f] = n
    }
    if ('alerts_enabled' in data) data.alerts_enabled = Boolean(data.alerts_enabled)
    delete data.last_digest_on
    res.json({ ...(await SettingsModel.update(data)), mail_configured: isMailConfigured() })
  },

  // Envoie un email de test à l'administrateur connecté pour valider la configuration SMTP
  async testEmail(req, res) {
    if (!isMailConfigured()) throw new HttpError(400, 'Envoi non configuré : renseignez SMTP_HOST, SMTP_USER, SMTP_PASS et SMTP_FROM dans server/.env puis redémarrez l’API')
    try {
      await sendMail({
        to: req.user.email,
        subject: 'Test d’envoi — Gestionnaire Clients',
        text: `Bonjour ${req.user.name},\n\nCet email confirme que l'envoi depuis le Gestionnaire Clients fonctionne.\nInvitations, mots de passe oubliés et devis partiront désormais automatiquement.\n\nExpéditeur : ${process.env.SMTP_FROM}`,
      })
    } catch (err) {
      throw new HttpError(502, err.message)
    }
    res.json({ message: `Email de test envoyé à ${req.user.email}` })
  },

  // Envoie tout de suite à l'utilisateur connecté un aperçu du récapitulatif, sur les canaux qu'il a choisis
  async testDigest(req, res) {
    let result
    try {
      result = await sendDigestPreview(req.user.id)
    } catch (err) {
      throw new HttpError(err.status ?? 502, err.message)
    }
    const via = result.channels.join(' et ').replace('email', 'par email').replace('notification', 'en notification')
    res.json({ message: `Aperçu envoyé ${via}`, ...result })
  },
}
