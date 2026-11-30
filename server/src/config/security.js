// Paramètres de sécurité centralisés
export const isProd = process.env.NODE_ENV === 'production'

// Origines autorisées (CORS + protection CSRF) — plusieurs possibles, séparées par des virgules
export const allowedOrigins = (process.env.CLIENT_URL ?? 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)

// URL publique de l'interface (liens des emails)
export const appUrl = allowedOrigins[0]

export const SESSION_COOKIE = isProd ? '__Host-sid' : 'sid'
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 h, prolongée à l'usage
export const RESET_TTL_MS = 60 * 60 * 1000 // 1 h
export const INVITE_TTL_MS = 72 * 60 * 60 * 1000 // 72 h
export const MAX_FAILED_LOGINS = 5
export const LOCK_DURATION_MS = 15 * 60 * 1000 // 15 min

export const cookieOptions = {
  httpOnly: true, // inaccessible au JavaScript (protège contre le vol de session par XSS)
  secure: isProd, // HTTPS uniquement en production
  sameSite: 'strict', // jamais envoyé depuis un autre site (protège contre le CSRF)
  path: '/',
}
