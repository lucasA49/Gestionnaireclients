import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { rm } from 'node:fs/promises'
import { resetDatabase, startServer, client, pool, ADMIN } from '../helpers.js'
import { query, queryOne } from '../../src/config/db.js'
import { createBackup, restoreBackup, listBackups, BACKUP_DIR } from '../../src/services/backupService.js'
import { migrationStatus, runMigrations } from '../../src/db/migrator.js'
import { today, addDays, startOfDay } from '../../src/utils/dates.js'

let srv
let c
before(async () => (srv = await startServer()))
after(async () => {
  await rm(BACKUP_DIR, { recursive: true, force: true })
  await srv.close()
  await pool.end()
})
beforeEach(async () => {
  await resetDatabase()
  c = client(srv.base)
  await c.login(ADMIN)
})

const contact = (extra = {}) => c.post('/contacts', { first_name: 'Élodie', last_name: 'Martin', ...extra })

test('types : booléens, montants et dates conservés à l’identique', async () => {
  const created = (await contact({ kind: 'client', auto_renew: true, contract_amount: '1234.56', contract_end: '2027-01-15', notice_days: '30' })).data
  assert.equal(created.auto_renew, true)
  assert.equal(created.contract_amount, 1234.56)
  assert.equal(created.contract_end, '2027-01-15')
  assert.equal(created.notice_days, 30)
  const updated = (await c.put(`/contacts/${created.id}`, { auto_renew: false })).data
  assert.equal(updated.auto_renew, false)

  const settings = (await c.put('/settings', { vat_exempt: true, default_vat_rate: '5.5' })).data
  assert.equal(settings.vat_exempt, true)
  assert.equal(settings.default_vat_rate, 5.5)
})

test('date + heure : envoyée en ISO, relue à la milliseconde près (UTC)', async () => {
  const p = (await contact()).data
  const when = '2026-12-03T09:15:30.123Z'
  await c.post(`/contacts/${p.id}/interactions`, { channel: 'appel', occurred_at: when, next_follow_up_at: '2026-12-10T08:00:00.000Z' })
  const after = (await c.get(`/contacts/${p.id}`)).data
  assert.equal(after.interactions[0].occurred_at, when)
  assert.equal(after.next_follow_up_at, '2026-12-10T08:00:00.000Z')
  assert.equal(after.last_interaction_at, when)
  assert.equal(after.last_interaction_channel, 'appel')
  assert.equal(after.interaction_count, 1)
})

test('dates invalides refusées proprement (400)', async () => {
  for (const contract_end of ['2026-02-30', 'abc', '15/01/2027']) {
    assert.equal((await contact({ kind: 'client', contract_end })).status, 400, contract_end)
  }
  const p = (await contact()).data
  assert.equal((await c.post(`/contacts/${p.id}/interactions`, { channel: 'appel', occurred_at: 'pas une date' })).status, 400)
})

test('recherche : insensible à la casse et aux accents, jokers % et _ neutralisés', async () => {
  await contact({ company: '100% Digital' })
  await contact({ first_name: 'Jean', company: 'Agence 1000' })
  await contact({ first_name: 'Zoé', company: 'Studio_Web' })
  const names = async (s) => (await c.get(`/contacts?search=${encodeURIComponent(s)}`)).data.map((x) => x.company).sort()
  assert.deepEqual(await names('100%'), ['100% Digital'])
  assert.deepEqual(await names('o_W'), ['Studio_Web'])
  assert.deepEqual(await names('ELODIE'), ['100% Digital'])
  assert.equal((await names('zoe')).length, 1)
})

test('textes longs : notes au-delà de 64 Ko acceptées', async () => {
  const notes = 'é'.repeat(70_000)
  const p = (await contact({ notes })).data
  assert.equal((await c.get(`/contacts/${p.id}`)).data.notes.length, 70_000)
})

test('devis lié à un contact inexistant : 400 explicite', async () => {
  const res = await c.post('/quotes', { contact_id: '00000000-0000-4000-8000-000000000000', items: [{ description: 'X', unit_price: 1 }] })
  assert.equal(res.status, 400)
  assert.match(res.data.message, /introuvable/)
})

test('5 devis créés en même temps : numéros uniques et consécutifs', async () => {
  const p = (await contact()).data
  const results = await Promise.all(
    Array.from({ length: 5 }, () => c.post('/quotes', { contact_id: p.id, items: [{ description: 'X', unit_price: 1 }] })),
  )
  assert.ok(results.every((r) => r.status === 201), results.map((r) => r.status).join(','))
  const numbers = results.map((r) => r.data.number).sort()
  const year = today().slice(0, 4)
  assert.deepEqual(numbers, [1, 2, 3, 4, 5].map((n) => `DEV-${year}-000${n}`))
})

test("tableau de bord : relances en retard / du jour selon l'heure de Paris", async () => {
  const day = today()
  const overdue = (await contact()).data
  const todayC = (await contact()).data
  const later = (await contact()).data
  const at = (iso, h) => new Date(startOfDay(iso).getTime() + h * 3600_000).toISOString()
  await c.put(`/contacts/${overdue.id}`, { next_follow_up_at: at(addDays(day, -1), 23.5) }) // hier 23 h 30
  await c.put(`/contacts/${todayC.id}`, { next_follow_up_at: at(day, 0.25) }) // aujourd'hui 0 h 15
  await c.put(`/contacts/${later.id}`, { next_follow_up_at: at(addDays(day, 1), 0) }) // demain minuit
  const { stats } = (await c.get('/dashboard')).data
  assert.equal(stats.overdue_follow_ups, 1)
  assert.equal(stats.today_follow_ups, 1)
})

test('sauvegarde puis restauration : données retrouvées à l’identique', async () => {
  const p = (await contact({ kind: 'client', auto_renew: true, contract_amount: 99.9, notes: "L'apostrophe \"et\" les guillemets \\ ; --" })).data
  await c.post('/quotes', { contact_id: p.id, discount_rate: 10, items: [{ description: 'Ligne', quantity: 2, unit_price: 450, vat_rate: 20 }] })
  const before = await queryOne('SELECT * FROM contacts WHERE id = ?', [p.id])

  const backup = await createBackup('manuel')
  assert.match(backup.file, /^gestion_clients_test-manuel-\d{8}-\d{6}\.sql\.gz$/)
  assert.ok((await listBackups()).some((b) => b.file === backup.file))

  await query('DELETE FROM quote_items')
  await query('DELETE FROM quotes')
  await query('DELETE FROM contacts')
  await restoreBackup(backup.file)

  assert.deepEqual(await queryOne('SELECT * FROM contacts WHERE id = ?', [p.id]), before)
  const q = await queryOne('SELECT total_ht, total_ttc FROM quotes')
  assert.deepEqual(q, { total_ht: 810, total_ttc: 972 })
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM quote_items')).n, 1)
  assert.equal((await queryOne('SELECT COUNT(*) AS n FROM users')).n, 2)
  assert.equal((await migrationStatus()).pending.length, 0, 'historique des migrations restauré')
  await assert.rejects(restoreBackup('../../etc/passwd'), /invalide/)
})

test('migrations : modification détectée, et deux lancements simultanés sans conflit', async () => {
  const [first] = (await migrationStatus()).migrations
  await query('UPDATE schema_migrations SET `checksum` = ? WHERE version = ?', ['0'.repeat(64), first.version])
  try {
    assert.equal((await migrationStatus()).modified.length, 1)
    await assert.rejects(runMigrations({ log: () => {} }), /modifiée/)
  } finally {
    await query('UPDATE schema_migrations SET `checksum` = ? WHERE version = ?', [first.checksum, first.version])
  }
  await Promise.all([runMigrations({ log: () => {} }), runMigrations({ log: () => {} })])
  assert.equal((await migrationStatus()).modified.length, 0)
})
