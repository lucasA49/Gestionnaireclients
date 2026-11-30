import { HttpError } from '../middlewares/errorHandler.js'
import { ENUMS } from '../config/enums.js'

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
