import { rateLimit, ipKeyGenerator } from 'express-rate-limit'

const message = (msg) => ({ message: msg })

// En test, les limites sont désactivées sauf pour le test qui les vérifie (TEST_RATE_LIMIT=1)
const skip = () => process.env.NODE_ENV === 'test' && process.env.TEST_RATE_LIMIT !== '1'

// Limite globale : protège l'API contre les abus / scripts
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Trop de requêtes, réessayez dans quelques minutes'),
})

// Connexion : 10 essais / 15 min par IP + email (anti force brute)
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').toLowerCase()}`,
  message: message('Trop de tentatives de connexion. Réessayez dans 15 minutes.'),
})

// Mot de passe oublié : 5 demandes / heure par IP (évite le spam d'emails)
export const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Trop de demandes. Réessayez dans une heure.'),
})

// Vérification / utilisation d'un lien : 20 essais / 15 min par IP (anti devinette de jeton)
export const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Trop de tentatives. Réessayez dans quelques minutes.'),
})

// Envoi de documents : 60 fichiers / 15 min par utilisateur (évite de remplir le disque par erreur ou par abus)
export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  message: message("Trop d'envois de fichiers. Réessayez dans quelques minutes."),
})

// Lien d'agenda (public, protégé par un jeton secret) : 60 lectures / 15 min par IP, anti-devinette
export const calendarLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Trop de requêtes.'),
})
