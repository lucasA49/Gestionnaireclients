export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Route introuvable' })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status ?? 500
  if (status === 500) console.error(err)
  res.status(status).json({ message: status === 500 ? 'Erreur serveur' : err.message })
}
