import { SettingsModel, SETTINGS_FIELDS } from '../models/settingsModel.js'
import { isMailConfigured } from '../services/mailService.js'
import { pick } from '../utils/validate.js'

export const settingsController = {
  async show(req, res) {
    res.json({ ...(await SettingsModel.get()), mail_configured: isMailConfigured() })
  },

  async update(req, res) {
    const data = pick(req.body, SETTINGS_FIELDS)
    res.json({ ...(await SettingsModel.update(data)), mail_configured: isMailConfigured() })
  },
}
