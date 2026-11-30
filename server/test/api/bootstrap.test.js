import { test, before, after, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, ADMIN } from '../helpers.js'
import { query, queryOne } from '../../src/config/db.js'
import { bootstrapAdmin } from '../../src/services/bootstrapService.js'

let srv
const quiet = { log: () => {} }
before(async () => (srv = await startServer()))
after(async () => {
  await srv.close()
  await pool.end()
})
beforeEach(resetDatabase)
afterEach(() => {
  delete process.env.INITIAL_ADMIN_EMAIL
  delete process.env.INITIAL_ADMIN_NAME
})

const emptyUsers = () => query('DELETE FROM users')
const tokenOf = (url) => new URL(url).searchParams.get('token')

test('sans INITIAL_ADMIN_EMAIL : ne fait rien', async () => {
  await emptyUsers()
  assert.equal((await bootstrapAdmin(quiet)).action, 'none')
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM users')).n, 0)
})

test('base vide : crée l’admin et un lien d’invitation fonctionnel', async () => {
  await emptyUsers()
  process.env.INITIAL_ADMIN_EMAIL = '  Lucas@Exemple.FR '
  process.env.INITIAL_ADMIN_NAME = 'Lucas'
  const logs = []
  const res = await bootstrapAdmin({ log: (m) => logs.push(m) })
  assert.equal(res.action, 'created')
  assert.match(logs.join('\n'), /\/invitation\?token=/)

  const user = await queryOne('SELECT email, name, role, password_hash FROM users')
  assert.deepEqual(user, { email: 'lucas@exemple.fr', name: 'Lucas', role: 'admin', password_hash: null })

  const guest = client(srv.base)
  const token = tokenOf(res.url)
  assert.equal((await guest.post('/auth/check-token', { token })).data.kind, 'invite')
  assert.equal((await guest.post('/auth/reset-password', { token, password: 'Lucas-Admin-2026!' })).status, 200)
  assert.equal((await guest.get('/auth/me')).data.role, 'admin')
})

test('lien perdu : un nouveau lien est émis au redémarrage tant que le mot de passe n’est pas choisi', async () => {
  await emptyUsers()
  process.env.INITIAL_ADMIN_EMAIL = 'lucas@exemple.fr'
  const first = await bootstrapAdmin(quiet)
  const second = await bootstrapAdmin(quiet)
  assert.equal(second.action, 'relinked')
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM users')).n, 1)
  // l'ancien lien est invalidé
  assert.equal((await client(srv.base).post('/auth/check-token', { token: tokenOf(first.url) })).status, 400)
  assert.equal((await client(srv.base).post('/auth/check-token', { token: tokenOf(second.url) })).status, 200)
})

test('site déjà en service : impossible de s’en servir pour prendre la main', async () => {
  // email inconnu
  process.env.INITIAL_ADMIN_EMAIL = 'pirate@exemple.fr'
  assert.equal((await bootstrapAdmin(quiet)).action, 'ignored')
  assert.equal(await queryOne('SELECT id FROM users WHERE email = ?', ['pirate@exemple.fr']), null)
  // admin existant qui a déjà un mot de passe : aucun lien
  process.env.INITIAL_ADMIN_EMAIL = ADMIN.email
  assert.equal((await bootstrapAdmin(quiet)).action, 'ignored')
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM password_tokens')).n, 0)
})

test('email invalide : ignoré', async () => {
  await emptyUsers()
  process.env.INITIAL_ADMIN_EMAIL = 'pas-un-email'
  assert.equal((await bootstrapAdmin(quiet)).action, 'invalid')
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM users')).n, 0)
})
