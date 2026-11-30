import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, ADMIN } from '../helpers.js'

let srv
let c
before(async () => (srv = await startServer()))
after(async () => {
  await srv.close()
  await pool.end()
})
beforeEach(async () => {
  await resetDatabase()
  c = client(srv.base)
  await c.login(ADMIN)
})

test('CSRF : requête venant d’un autre site refusée', async () => {
  const res = await c.post('/contacts', { first_name: 'A', last_name: 'B' }, { Origin: 'https://evil.example' })
  assert.equal(res.status, 403)
})

test('CORS : aucune autorisation pour une origine inconnue', async () => {
  const evil = await fetch(`${srv.base}/health`, { headers: { Origin: 'https://evil.example' } })
  assert.equal(evil.headers.get('access-control-allow-origin'), null)
  const ok = await fetch(`${srv.base}/health`, { headers: { Origin: 'http://localhost:5173' } })
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  assert.equal(ok.headers.get('access-control-allow-credentials'), 'true')
})

test('en-têtes de sécurité présents', async () => {
  const { headers } = await c.get('/contacts')
  assert.match(headers.get('content-security-policy'), /default-src 'none'/)
  assert.equal(headers.get('x-content-type-options'), 'nosniff')
  assert.equal(headers.get('referrer-policy'), 'no-referrer')
  assert.equal(headers.get('cache-control'), 'no-store')
  assert.equal(headers.get('x-powered-by'), null)
})

test('injection SQL : neutralisée dans la recherche, les filtres et les identifiants', async () => {
  await c.post('/contacts', { first_name: 'Jean', last_name: 'Test' })
  const search = await c.get(`/contacts?search=${encodeURIComponent("' OR '1'='1")}`)
  assert.equal(search.status, 200)
  assert.deepEqual(search.data, [])
  const drop = await c.get(`/contacts?kind=${encodeURIComponent("prospect'; DROP TABLE contacts; --")}`)
  assert.equal(drop.status, 200)
  assert.equal((await c.get(`/contacts/${encodeURIComponent("1 OR 1=1")}`)).status, 404)
  assert.equal((await c.get('/contacts')).data.length, 1, 'la table existe toujours')
  // Nom de colonne injecté via le corps : ignoré (liste blanche)
  const res = await c.post('/contacts', { first_name: 'X', last_name: 'Y', 'kind = kind; DROP TABLE users; --': 1 })
  assert.equal(res.status, 201)
})

test('XSS : contenu nettoyé avant enregistrement', async () => {
  const res = await c.post('/contacts', { first_name: '<script>alert(1)</script>Ana', last_name: '<svg onload=alert(1)>Lopez', website: 'javascript:alert(1)' })
  assert.equal(res.data.first_name, 'Ana')
  assert.equal(res.data.last_name, 'Lopez')
  assert.equal(res.data.website, null)
})

test('valeurs hors liste refusées (enums)', async () => {
  const res = await c.post('/contacts', { first_name: 'A', last_name: 'B', pipeline_stage: 'pirate' })
  assert.equal(res.status, 400)
})

test('JSON invalide / trop volumineux / mauvais format : erreurs génériques', async () => {
  const bad = await c.post('/contacts', '{mauvais')
  assert.equal(bad.status, 400)
  assert.equal(bad.data.message, 'Requête invalide')
  const big = await c.post('/contacts', { first_name: 'A', last_name: 'B', notes: 'x'.repeat(1_100_000) })
  assert.equal(big.status, 413)
  const form = await c.post('/contacts', 'a=b', { 'Content-Type': 'application/x-www-form-urlencoded' })
  assert.equal(form.status, 415)
})

test('limitation du nombre de tentatives de connexion', async () => {
  process.env.TEST_RATE_LIMIT = '1'
  try {
    const guest = client(srv.base)
    const statuses = []
    for (let i = 0; i < 12; i++) statuses.push((await guest.login({ email: 'brute@test.local', password: 'Essai-' + i })).status)
    assert.ok(statuses.slice(0, 10).every((s) => s === 401))
    assert.equal(statuses[10], 429)
  } finally {
    delete process.env.TEST_RATE_LIMIT
  }
})
