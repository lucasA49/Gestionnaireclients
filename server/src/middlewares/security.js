import { allowedOrigins } from '../config/security.js'
import { HttpError } from './errorHandler.js'

/**
 * Anti-CSRF : toute requête qui modifie des données doit venir de notre interface.
 * Les navigateurs envoient toujours l'en-tête Origin sur ces requêtes.
 */
export function originCheck(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.get('origin')
  if (origin && !allowedOrigins.includes(origin)) {
    return next(new HttpError(403, 'Origine non autorisée'))
  }
  next()
}

/**
 * Anti-pollution des paramètres (HPP) : ?status=a&status=b -> on garde une seule valeur
 * et on refuse les objets imbriqués (?a[b]=c).
 */
export function cleanQuery(req, res, next) {
  const clean = {}
  for (const [key, value] of Object.entries(req.query ?? {})) {
    const v = Array.isArray(value) ? value.at(-1) : value
    if (typeof v === 'string') clean[key] = v.slice(0, 200)
  }
  Object.defineProperty(req, 'query', { value: clean, writable: true, configurable: true })
  next()
}

// Supprime les balises HTML/script et les caractères de contrôle des chaînes reçues
const SCRIPT_BLOCKS = /<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi
const TAGS = /<\/?[a-z!][^>]*>/gi
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const DANGEROUS_PROTOCOL = /^\s*(javascript|vbscript|data):/i
const SKIP = new Set(['password', 'current_password', 'new_password', 'token'])

function sanitize(value, key) {
  if (typeof value === 'string') {
    if (SKIP.has(key)) return value
    let v = value.replace(CONTROL, '').replace(SCRIPT_BLOCKS, '').replace(TAGS, '')
    if (DANGEROUS_PROTOCOL.test(v)) v = '' // ex : website = "javascript:alert(1)"
    return v
  }
  if (Array.isArray(value)) return value.map((v) => sanitize(v, key))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue // pollution de prototype
      out[k] = sanitize(v, k)
    }
    return out
  }
  return value
}

/** Anti-XSS (défense en profondeur) : nettoie le corps de toutes les requêtes */
export function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = sanitize(req.body)
  next()
}

/** N'accepte que du JSON pour les requêtes avec corps */
// Seule exception : l'envoi de documents (corps brut), route protégée par la session et l'anti-CSRF
const UPLOAD_ROUTE = /^\/contacts\/[0-9a-f-]{36}\/documents$/i

export function requireJson(req, res, next) {
  if (req.method === 'POST' && UPLOAD_ROUTE.test(req.path)) return next()
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.headers['content-length'] !== '0' && req.headers['content-type'] && !req.is('application/json')) {
    return next(new HttpError(415, 'Format non supporté'))
  }
  next()
}
