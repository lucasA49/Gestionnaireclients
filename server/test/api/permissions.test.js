import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, ADMIN, USER } from '../helpers.js'

let srv
let admin
let user
before(async () => (srv = await startServer()))
after(async () => {
  await srv.close()
  await pool.end()
})
beforeEach(async () => {
  await resetDatabase()
  admin = client(srv.base)
  user = client(srv.base)
  await admin.login(ADMIN)
  await user.login(USER)
})

test('un utilisateur standard n’accède pas à l’administration', async () => {
  assert.equal((await user.get('/users')).status, 403)
  assert.equal((await user.post('/users', { email: 'x@test.local', name: 'X' })).status, 403)
  assert.equal((await user.put('/settings', { company_name: 'Pirate' })).status, 403)
  assert.equal((await user.get('/backups')).status, 403)
  // … mais travaille normalement sur les données commerciales
  assert.equal((await user.get('/contacts')).status, 200)
  assert.equal((await user.get('/settings')).status, 200)
})

test('un admin ne peut ni se rétrograder, ni se désactiver, ni se supprimer', async () => {
  const me = (await admin.get('/auth/me')).data
  assert.equal((await admin.put(`/users/${me.id}`, { role: 'user' })).status, 400)
  assert.equal((await admin.put(`/users/${me.id}`, { is_active: false })).status, 400)
  assert.equal((await admin.delete(`/users/${me.id}`)).status, 400)
})

test('désactiver un compte coupe ses sessions immédiatement', async () => {
  const target = (await user.get('/auth/me')).data
  assert.equal((await admin.put(`/users/${target.id}`, { is_active: false })).status, 200)
  assert.equal((await user.get('/contacts')).status, 401)
  assert.equal((await client(srv.base).login(USER)).status, 401)
})

test('changer le rôle coupe les sessions (les droits sont recalculés)', async () => {
  const target = (await user.get('/auth/me')).data
  await admin.put(`/users/${target.id}`, { role: 'admin' })
  assert.equal((await user.get('/auth/me')).status, 401)
})

test('création de compte : email unique et rôle valide', async () => {
  assert.equal((await admin.post('/users', { email: USER.email.toUpperCase(), name: 'Doublon' })).status, 409)
  assert.equal((await admin.post('/users', { email: 'r@test.local', name: 'R', role: 'superadmin' })).status, 400)
  assert.equal((await admin.post('/users', { email: 'pas-un-email', name: 'R' })).status, 400)
})
