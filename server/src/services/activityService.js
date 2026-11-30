import { ActivityModel } from '../models/activityModel.js'
import { fullName } from '../utils/format.js'

/**
 * Enregistre une action dans le journal d'activité.
 * Ne fait jamais échouer la requête : une trace manquante vaut mieux qu'une action refusée.
 *
 * log(req, { action: 'contact.create', entity_type: 'contact', entity_id, contact_id, label, details })
 */
export async function log(req, entry, db) {
  try {
    await ActivityModel.create({ ...entry, user_id: req.user?.id, user_name: req.user?.name }, db)
  } catch (err) {
    console.error('[journal] trace impossible :', err.message)
  }
}

/** Libellé lisible d'un contact pour le journal */
export const contactLabel = (c) => [fullName(c), c?.company].filter(Boolean).join(' · ')
