export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Route introuvable' })
}

// Traduit les erreurs MySQL / MariaDB courantes en messages compréhensibles (sans détail technique).
// Correspondance par NUMÉRO d'erreur : MariaDB réutilise certains numéros avec un autre sens que MySQL
// (ex. 4025 = contrainte CHECK chez MariaDB), donc les noms fournis par le pilote ne sont pas fiables.
const IN_USE = [409, 'Action impossible : cet élément est utilisé ailleurs (ex. devis liés à ce contact)']
const MISSING_LINK = [400, 'Élément lié introuvable (ex. contact inexistant)']
const INVALID = [400, 'Donnée invalide (format de date ou de nombre incorrect)']
const NOT_ALLOWED = [400, 'Valeur non autorisée']

const DB_ERRORS = {
  1451: IN_USE, // ER_ROW_IS_REFERENCED_2
  1217: IN_USE, // ER_ROW_IS_REFERENCED
  1452: MISSING_LINK, // ER_NO_REFERENCED_ROW_2
  1216: MISSING_LINK, // ER_NO_REFERENCED_ROW
  1062: [409, 'Cet élément existe déjà'], // ER_DUP_ENTRY
  1406: [400, 'Texte trop long pour l’un des champs'], // ER_DATA_TOO_LONG
  1292: INVALID, // ER_TRUNCATED_WRONG_VALUE (date impossible…)
  1366: INVALID, // ER_TRUNCATED_WRONG_VALUE_FOR_FIELD (texte dans un nombre…)
  1265: INVALID, // WARN_DATA_TRUNCATED
  1264: [400, 'Nombre hors limites'], // ER_WARN_DATA_OUT_OF_RANGE
  1441: [400, 'Date hors limites'], // ER_DATETIME_FUNCTION_OVERFLOW
  1048: [400, 'Un champ obligatoire est manquant'], // ER_BAD_NULL_ERROR
  3819: NOT_ALLOWED, // MySQL : ER_CHECK_CONSTRAINT_VIOLATED
  4025: NOT_ALLOWED, // MariaDB : ER_CONSTRAINT_FAILED
}

function fromDatabase(err) {
  const known = err.sqlState && DB_ERRORS[err.errno]
  return known ? new HttpError(...known) : err
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Erreurs de lecture du corps (JSON mal formé, trop volumineux) : message générique
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Requête trop volumineuse' })
  if (err.type?.startsWith('entity.') || err.type === 'charset.unsupported') return res.status(400).json({ message: 'Requête invalide' })
  const error = fromDatabase(err)
  const status = error.status ?? 500
  if (status === 500) console.error(err)
  res.status(status).json({ message: status === 500 ? 'Erreur serveur' : error.message })
}
