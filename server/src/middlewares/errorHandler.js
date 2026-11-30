export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Route introuvable' })
}

// Traduit les erreurs PostgreSQL courantes en messages compréhensibles
function fromPostgres(err) {
  if (err.code === '23503' || err.code === '23001') return new HttpError(409, 'Action impossible : cet élément est utilisé ailleurs (ex. devis liés à ce contact)')
  if (err.code === '23505') return new HttpError(409, 'Cet élément existe déjà')
  if (err.code?.startsWith('22')) return new HttpError(400, 'Donnée invalide (format de date ou de nombre incorrect)')
  return err
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Erreurs de lecture du corps (JSON mal formé, trop volumineux) : message générique
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Requête trop volumineuse' })
  if (err.type?.startsWith('entity.') || err.type === 'charset.unsupported') return res.status(400).json({ message: 'Requête invalide' })
  const error = fromPostgres(err)
  const status = error.status ?? 500
  if (status === 500) console.error(err)
  res.status(status).json({ message: status === 500 ? 'Erreur serveur' : error.message })
}
