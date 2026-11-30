import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)

// Paramètres scrypt (recommandations OWASP : N=2^17 idéal, 2^15 = bon compromis serveur léger)
const N = 2 ** 15
const R = 8
const P = 1
const KEYLEN = 64
const MAXMEM = 128 * N * R * 2

/** Hache un mot de passe : "scrypt$N$r$p$sel$hash" (sel aléatoire unique par mot de passe) */
export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password.normalize('NFKC'), salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM })
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`
}

/** Vérifie un mot de passe en temps constant (évite les attaques temporelles) */
export async function verifyPassword(password, stored) {
  if (!stored) return false
  const [algo, n, r, p, saltB64, hashB64] = stored.split('$')
  if (algo !== 'scrypt') return false
  const expected = Buffer.from(hashB64, 'base64')
  const actual = await scryptAsync(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: 128 * Number(n) * Number(r) * 2,
  })
  return timingSafeEqual(expected, actual)
}

// Hash factice : utilisé quand l'email n'existe pas, pour que la réponse prenne le même temps
let dummyHash
export async function burnTime(password) {
  dummyHash ??= await hashPassword('mot-de-passe-factice')
  await verifyPassword(password, dummyHash)
}

/** Jeton aléatoire (256 bits) + son empreinte SHA-256 (seule l'empreinte est stockée en base) */
export function generateToken() {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: sha256(token) }
}

export const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex')

/** Politique de mot de passe : renvoie un message d'erreur, ou null si valide */
export function passwordPolicyError(password) {
  if (typeof password !== 'string') return 'Mot de passe invalide'
  if (password.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères'
  if (password.length > 128) return 'Le mot de passe ne peut pas dépasser 128 caractères'
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length
  if (kinds < 3) return 'Utilisez au moins 3 types de caractères : minuscules, majuscules, chiffres, symboles'
  return null
}
