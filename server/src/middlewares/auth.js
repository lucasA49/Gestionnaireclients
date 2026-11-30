import { SessionModel } from '../models/sessionModel.js'
import { SESSION_COOKIE, SESSION_TTL_MS, cookieOptions } from '../config/security.js'
import { sha256 } from '../utils/crypto.js'
import { HttpError } from './errorHandler.js'

/** Charge l'utilisateur connecté depuis le cookie de session (req.user) */
export async function loadSession(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token || typeof token !== 'string' || token.length > 100) return next()
  const tokenHash = sha256(token)
  const session = await SessionModel.findValid(tokenHash)
  if (!session) {
    res.clearCookie(SESSION_COOKIE, cookieOptions)
    return next()
  }
  // Session glissante : prolongée si elle a dépassé la moitié de sa durée
  if (new Date(session.expires_at) - Date.now() < SESSION_TTL_MS / 2) {
    await SessionModel.extend(session.session_id, SESSION_TTL_MS)
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS })
  }
  req.user = { id: session.id, email: session.email, name: session.name, role: session.role }
  req.sessionId = session.session_id
  req.sessionTokenHash = tokenHash
  next()
}

export function requireAuth(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'Authentification requise'))
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'Authentification requise'))
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Réservé aux administrateurs'))
  next()
}
