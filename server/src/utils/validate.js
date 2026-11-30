import { HttpError } from '../middlewares/errorHandler.js'
import { ENUMS } from '../config/enums.js'

// Champs date + heure : l'interface envoie de l'ISO 8601 (« 2026-12-03T10:00:00.000Z »),
// converti ici en objet Date (stocké en UTC). MariaDB refuserait le format ISO tel quel.
const DATETIME_FIELDS = new Set(['next_follow_up_at', 'occurred_at'])
// Champs date seule : format 'AAAA-MM-JJ' (une date impossible comme le 30 février est refusée par la base)
const DATE_FIELDS = new Set(['contract_start', 'contract_end', 'issue_date', 'valid_until'])
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function toDateTime(value, field = 'date') {
  if (value === null || value === undefined || value === '') return null
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Date invalide pour « ${field} »`)
  return d
}

/**
 * Garde uniquement les champs autorisés, convertit '' en null,
 * et vérifie les valeurs des champs à liste fermée (enums).
 * enumMap : { champ: 'nomEnum' } quand le nom diffère.
 */
export function pick(body, fields, enumMap = {}) {
  const out = {}
  for (const f of fields) {
    if (body[f] === undefined) continue
    let v = body[f]
    if (typeof v === 'string') v = v.trim()
    if (v === '') v = null
    if (DATETIME_FIELDS.has(f)) v = toDateTime(v, f)
    if (DATE_FIELDS.has(f) && v !== null && !(typeof v === 'string' && ISO_DATE.test(v))) {
      throw new HttpError(400, `Date invalide pour « ${f} » (format attendu : AAAA-MM-JJ)`)
    }
    const enumName = enumMap[f] ?? (ENUMS[f] ? f : null)
    if (enumName && v !== null && !ENUMS[enumName].includes(v)) {
      throw new HttpError(400, `Valeur invalide pour « ${f} » : ${v}`)
    }
    out[f] = v
  }
  return out
}

export function required(data, fields) {
  for (const f of fields) {
    if (data[f] === undefined || data[f] === null || data[f] === '') {
      throw new HttpError(400, `Le champ « ${f} » est obligatoire`)
    }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function assertUuid(id) {
  if (!UUID.test(id)) throw new HttpError(404, 'Ressource introuvable')
}

/** Nombre facultatif borné : '' / null -> null ; « 12,5 » accepté ; sinon erreur 400 */
export function optionalNumber(value, field, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  const n = typeof value === 'number' ? value : Number(String(value).replace(/\s/g, '').replace(',', '.'))
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `Valeur numérique invalide pour « ${field} »`)
  return n
}
