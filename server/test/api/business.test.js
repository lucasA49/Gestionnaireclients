import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, USER } from '../helpers.js'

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
  await c.login(USER)
})

const newProspect = (extra = {}) => c.post('/contacts', { first_name: 'Élodie', last_name: 'Martin', company: 'Boulangerie Martin', ...extra })

test('prospect -> relance -> conversion en client', async () => {
  const p = (await newProspect({ estimated_value: '4500' })).data
  assert.equal(p.kind, 'prospect')
  assert.equal(p.pipeline_stage, 'nouveau')
  assert.equal(p.estimated_value, 4500)

  const next = new Date(Date.now() + 3 * 86400000).toISOString()
  assert.equal((await c.post(`/contacts/${p.id}/interactions`, { channel: 'appel', outcome: 'interesse', notes: 'OK', next_follow_up_at: next })).status, 201)
  const after = (await c.get(`/contacts/${p.id}`)).data
  assert.equal(after.pipeline_stage, 'contacte', 'un prospect relancé passe à « contacté »')
  assert.equal(after.interactions.length, 1)
  assert.equal(new Date(after.next_follow_up_at).toISOString(), next)
  assert.equal((await c.get('/contacts/follow-ups')).data.length, 1)

  const client_ = (await c.post(`/contacts/${p.id}/convert`, { contract_type: 'maintenance', contract_end: '2027-06-30', contract_amount: 90, billing_frequency: 'mensuel' })).data
  assert.equal(client_.kind, 'client')
  assert.equal(client_.client_status, 'actif')
  assert.equal(client_.contract_end, '2027-06-30', 'les dates ne subissent pas de décalage de fuseau')
  assert.equal((await c.post(`/contacts/${p.id}/convert`, {})).status, 400, 'déjà client')

  const dash = (await c.get('/dashboard')).data
  assert.equal(dash.stats.active_clients, 1)
  assert.equal(dash.stats.mrr, 90)
})

test('devis : numérotation, totaux multi-TVA, statut, duplication', async () => {
  const p = (await newProspect()).data
  const body = {
    contact_id: p.id,
    title: 'Site + e-book',
    discount_rate: 10,
    items: [
      { description: 'Site vitrine', quantity: 1, unit: 'forfait', unit_price: 2500, vat_rate: 20 },
      { description: 'E-book', quantity: 10, unit: 'unité', unit_price: 15, vat_rate: 5.5 },
    ],
  }
  const q1 = (await c.post('/quotes', body)).data
  const year = new Date().getFullYear()
  assert.equal(q1.number, `DEV-${year}-0001`)
  assert.deepEqual([q1.total_ht, q1.total_tva, q1.total_ttc], [2385, 457.43, 2842.43])
  assert.equal(q1.items.length, 2)
  assert.equal(q1.terms, 'Conditions de test', 'conditions par défaut reprises des paramètres')
  assert.ok(q1.valid_until > q1.issue_date)

  const q2 = (await c.post(`/quotes/${q1.id}/duplicate`)).data
  assert.equal(q2.number, `DEV-${year}-0002`)
  assert.equal(q2.total_ttc, q1.total_ttc)

  const sent = (await c.patch(`/quotes/${q1.id}/status`, { status: 'envoye' })).data
  assert.equal(sent.status, 'envoye')
  assert.ok(sent.sent_at)

  const updated = (await c.put(`/quotes/${q1.id}`, { discount_rate: 0, items: body.items })).data
  assert.equal(updated.total_ttc, 3158.25)
})

test('devis : validations', async () => {
  const p = (await newProspect()).data
  assert.equal((await c.post('/quotes', { contact_id: p.id, items: [] })).status, 400)
  assert.equal((await c.post('/quotes', { contact_id: p.id, items: [{ description: '', unit_price: 10 }] })).status, 400)
  assert.equal((await c.post('/quotes', { contact_id: p.id, items: [{ description: 'X', unit_price: 'abc' }] })).status, 400)
  assert.equal((await c.post('/quotes', { items: [{ description: 'X' }] })).status, 400)
})

test('devis : PDF généré', async () => {
  const p = (await newProspect()).data
  const q = (await c.post('/quotes', { contact_id: p.id, items: [{ description: 'Prestation', quantity: 2, unit_price: 450, vat_rate: 20 }] })).data
  const pdf = await c.get(`/quotes/${q.id}/pdf`)
  assert.equal(pdf.status, 200)
  assert.equal(pdf.headers.get('content-type'), 'application/pdf')
  assert.equal(Buffer.from(pdf.data).subarray(0, 5).toString(), '%PDF-')
})

test('un contact avec des devis ne peut pas être supprimé (intégrité)', async () => {
  const p = (await newProspect()).data
  await c.post('/quotes', { contact_id: p.id, items: [{ description: 'X', unit_price: 1 }] })
  const res = await c.delete(`/contacts/${p.id}`)
  assert.equal(res.status, 409)
  assert.equal((await c.get(`/contacts/${p.id}`)).status, 200)
})

test('envoi de devis sans SMTP : message explicite', async () => {
  const p = (await newProspect()).data
  const q = (await c.post('/quotes', { contact_id: p.id, items: [{ description: 'X', unit_price: 1 }] })).data
  const res = await c.post(`/quotes/${q.id}/send`, { to: 'client@test.local' })
  assert.equal(res.status, 400)
  assert.match(res.data.message, /SMTP/)
})
