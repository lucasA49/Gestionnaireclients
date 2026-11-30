import { SettingsModel, SETTINGS_FIELDS } from '../models/settingsModel.js'
import { isMailConfigured, sendMail } from '../services/mailService.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { pick } from '../utils/validate.js'

export const settingsController = {
  async show(req, res) {
    res.json({ ...(await SettingsModel.get()), mail_configured: isMailConfigured() })
  },

  async update(req, res) {
    const data = pick(req.body, SETTINGS_FIELDS)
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
}
