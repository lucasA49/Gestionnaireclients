import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, verifyPassword, generateToken, sha256, passwordPolicyError } from '../../src/utils/crypto.js'

test('hachage : vérifie le bon mot de passe, refuse les autres', async () => {
  const hash = await hashPassword('Correct-Horse-42')
  assert.match(hash, /^scrypt\$\d+\$8\$1\$/)
  assert.equal(await verifyPassword('Correct-Horse-42', hash), true)
  assert.equal(await verifyPassword('correct-horse-42', hash), false)
  assert.equal(await verifyPassword('', hash), false)
  assert.equal(await verifyPassword('x', null), false)
})

test('hachage : sel unique (deux hash différents pour le même mot de passe)', async () => {
  assert.notEqual(await hashPassword('Meme-Mot-2026'), await hashPassword('Meme-Mot-2026'))
})

test('jetons : aléatoires, 256 bits, seul le hash est stocké', () => {
  const a = generateToken()
  const b = generateToken()
  assert.notEqual(a.token, b.token)
  assert.equal(Buffer.from(a.token, 'base64url').length, 32)
  assert.equal(a.hash, sha256(a.token))
  assert.equal(a.hash.length, 64)
})

test('politique de mot de passe', () => {
  assert.match(passwordPolicyError('Court1!'), /10 caractères/)
  assert.match(passwordPolicyError('toutenminuscules'), /3 types/)
  assert.match(passwordPolicyError('x'.repeat(129)), /128/)
  assert.equal(passwordPolicyError('Bonjour-2026'), null)
  assert.equal(passwordPolicyError('bonjour2026!'), null) // minuscules + chiffres + symbole
  assert.ok(passwordPolicyError(undefined))
})
