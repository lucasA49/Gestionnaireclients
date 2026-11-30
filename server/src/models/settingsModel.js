import { query, queryOne } from '../config/db.js'
import { buildUpdate } from '../utils/sql.js'

export const SETTINGS_FIELDS = [
  'company_name', 'legal_form', 'owner_name', 'address', 'postal_code', 'city',
  'email', 'phone', 'website', 'siret', 'vat_number', 'vat_exempt', 'iban', 'bic',
  'default_vat_rate', 'quote_validity_days', 'quote_prefix', 'default_terms', 'accent_color',
  'alerts_enabled', 'alert_hour', 'contract_alert_days', 'quote_reminder_days',
]

export const SettingsModel = {
  async get() {
    return queryOne('SELECT * FROM settings WHERE id = 1')
  },

  async update(data) {
    if (Object.keys(data).length) await query(buildUpdate('settings', 1, data))
    return this.get()
  },
}
