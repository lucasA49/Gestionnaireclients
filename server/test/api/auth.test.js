import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, ADMIN, USER } from '../helpers.js'

let srv
before(async () => (srv = await startServer()))
after(async () => {
  await srv.close()
  await pool.end()
})
beforeEach(resetDatabase)

test('les routes métier exigent une connexion', async () => {
  const c = client(srv.base)
  for (const path of ['/contacts', '/quotes', '/dashboard', '/settings', '/users', '/backups']) {
    assert.equal((await c.get(path)).status, 401, path)
  }
  assert.equal((await c.get('/health')).status, 200)
})

test('connexion : cookie de session httpOnly + SameSite=Strict, jamais de hash renvoyé', async () => {
  const c = client(srv.base)
  const res = await c.login(ADMIN)
  assert.equal(res.status, 200)
  assert.equal(res.data.email, ADMIN.email)
  assert.equal(res.data.password_hash, undefined)
  assert.match(res.setCookie, /HttpOnly/i)
  assert.match(res.setCookie, /SameSite=Strict/i)
  assert.equal((await c.get('/auth/me')).data.role, 'admin')
})

test('connexion : même message pour email inconnu et mauvais mot de passe', async () => {
  const c = client(srv.base)
  const a = await c.login({ email: ADMIN.email, password: 'Faux-mot-de-passe-1' })
  const b = await c.login({ email: 'inconnu@test.local', password: 'Faux-mot-de-passe-1' })
  assert.equal(a.status, 401)
  assert.equal(b.status, 401)
  assert.equal(a.data.message, b.data.message)
})

test("l'email est insensible à la casse", async () => {
  assert.equal((await client(srv.base).login({ ...ADMIN, email: 'ADMIN@Test.Local' })).status, 200)
})

test('verrouillage du compte après 5 échecs, même avec le bon mot de passe', async () => {
  const c = client(srv.base)
  for (let i = 0; i < 5; i++) assert.equal((await c.login({ email: USER.email, password: 'Mauvais-2026!' })).status, 401)
  const res = await c.login(USER)
  assert.equal(res.status, 429)
  assert.match(res.data.message, /verrouillé/)
})

test('déconnexion : la session est révoquée côté serveur', async () => {
  const c = client(srv.base)
  await c.login(ADMIN)
  const stolen = c.cookie
  assert.equal((await c.post('/auth/logout')).status, 204)
  const replay = await fetch(`${srv.base}/auth/me`, { headers: { Cookie: stolen } })
  assert.equal(replay.status, 401)
})

test('invitation : lien à usage unique, politique de mot de passe, connexion directe', async () => {
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const created = await admin.post('/users', { email: 'Nouveau@Test.local', name: 'Nouveau', role: 'user' })
  assert.equal(created.status, 201)
  assert.equal(created.data.user.email, 'nouveau@test.local')
  assert.equal(created.data.user.has_password, false)
  const token = new URL(created.data.invite.url).searchParams.get('token')

  const guest = client(srv.base)
  assert.equal((await guest.post('/auth/check-token', { token })).data.kind, 'invite')
  assert.equal((await guest.post('/auth/reset-password', { token, password: 'faible' })).status, 400)
  assert.equal((await guest.post('/auth/reset-password', { token, password: 'Nouveau-Pass-2026' })).status, 200)
  assert.equal((await guest.get('/auth/me')).data.email, 'nouveau@test.local')
  assert.equal((await guest.post('/auth/reset-password', { token, password: 'Autre-Pass-2026' })).status, 400, 'lien réutilisé')
})

test("mot de passe oublié : réponse identique, lien valable et sessions précédentes révoquées", async () => {
  const c = client(srv.base)
  await c.login(USER)

  const logs = []
  const original = console.info
  console.info = (msg) => logs.push(String(msg))
  try {
    const known = await client(srv.base).post('/auth/forgot-password', { email: USER.email })
    const unknown = await client(srv.base).post('/auth/forgot-password', { email: 'inconnu@test.local' })
    assert.deepEqual(known.data, unknown.data)
  } finally {
    console.info = original
  }
  const token = logs.join('\n').match(/token=([\w-]+)/)?.[1]
  assert.ok(token, 'le lien est affiché dans la console sans SMTP')

  assert.equal((await client(srv.base).post('/auth/reset-password', { token, password: 'Nouveau-User-2026' })).status, 200)
  assert.equal((await c.get('/auth/me')).status, 401, "l'ancienne session est déconnectée")
  assert.equal((await client(srv.base).login({ email: USER.email, password: 'Nouveau-User-2026' })).status, 200)
})

test('changement de mot de passe : exige l’ancien', async () => {
  const c = client(srv.base)
  await c.login(USER)
  assert.equal((await c.post('/auth/change-password', { current_password: 'faux', new_password: 'Nouveau-User-2026' })).status, 400)
  assert.equal((await c.post('/auth/change-password', { current_password: USER.password, new_password: 'Nouveau-User-2026' })).status, 204)
  assert.equal((await client(srv.base).login({ email: USER.email, password: 'Nouveau-User-2026' })).status, 200)
})

test('jeton invalide ou forgé refusé', async () => {
  const c = client(srv.base)
  assert.equal((await c.post('/auth/check-token', { token: 'a'.repeat(43) })).status, 400)
  assert.equal((await c.post('/auth/reset-password', { token: "' OR 1=1 --", password: 'Nouveau-Pass-2026' })).status, 400)
})
