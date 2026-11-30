// Même politique que le serveur (server/src/utils/crypto.js)
export const RULES = [
  { id: 'length', label: '10 caractères minimum', test: (p) => p.length >= 10 },
  { id: 'lower', label: 'Une minuscule', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'Une majuscule', test: (p) => /[A-Z]/.test(p) },
  { id: 'digit', label: 'Un chiffre', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'Un symbole (!?#…)', test: (p) => /[^A-Za-z0-9]/.test(p) },
]

export function isPasswordValid(p = '') {
  if (p.length < 10 || p.length > 128) return false
  return RULES.slice(1).filter((r) => r.test(p)).length >= 3
}

// Score 0 à 4 pour la jauge
export function passwordScore(p = '') {
  if (!p) return 0
  let score = RULES.filter((r) => r.test(p)).length - 1
  if (p.length >= 14) score += 1
  if (!isPasswordValid(p)) score = Math.min(score, 1)
  return Math.max(0, Math.min(4, score))
}
