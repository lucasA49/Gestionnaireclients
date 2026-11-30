import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, ADMIN, USER } from '../helpers.js'

let srv
const SMTP = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']
const saved = Object.fromEntries(SMTP.map((k) => [k, process.env[k]]))

before(async () => (srv = await startServer()))
after(async () => {
  for (const k of SMTP) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k])
  await srv.close()
  await pool.end()
})
beforeEach(async () => {
  await resetDatabase()
  for (const k of SMTP) delete process.env[k]
})

test('email de test : réservé aux admins', async () => {
  const user = client(srv.base)
  await user.login(USER)
  assert.equal((await user.post('/settings/test-email')).status, 403)
})

test('email de test : message clair si SMTP non configuré', async () => {
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const res = await admin.post('/settings/test-email')
  assert.equal(res.status, 400)
  assert.match(res.data.message, /SMTP_HOST, SMTP_USER, SMTP_PASS et SMTP_FROM/)
  assert.equal((await admin.get('/settings')).data.mail_configured, false)
})

test('email de test : serveur SMTP injoignable => erreur explicite', async () => {
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: '1', SMTP_USER: 'u', SMTP_PASS: 'p', SMTP_FROM: 'Test <test@test.local>' })
  const admin = client(srv.base)
  await admin.login(ADMIN)
  assert.equal((await admin.get('/settings')).data.mail_configured, true)
  const res = await admin.post('/settings/test-email')
  assert.equal(res.status, 502)
  assert.match(res.data.message, /injoignable/)
})
