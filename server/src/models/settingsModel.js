import { query } from '../config/db.js'
import { buildUpdate } from '../utils/sql.js'

export const SETTINGS_FIELDS = [
  'company_name', 'legal_form', 'owner_name', 'address', 'postal_code', 'city',
  'email', 'phone', 'website', 'siret', 'vat_number', 'vat_exempt', 'iban', 'bic',
  'default_vat_rate', 'quote_validity_days', 'quote_prefix', 'default_terms', 'accent_color',
]

export const SettingsModel = {
  async get() {
    const { rows } = await query('SELECT * FROM settings WHERE id = 1')
    return rows[0]
  },

  async update(data) {
    if (Object.keys(data).length === 0) return this.get()
    const { rows } = await query(buildUpdate('settings', 1, data))
    return rows[0]
  },
}
