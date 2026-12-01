import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { resetDatabase, startServer, client, pool, USER, ADMIN } from '../helpers.js'
import { collectDigest, digestFor, buildDigestEmail, buildDigestPush, runDailyDigest } from '../../src/services/alertService.js'
import { setPushSender } from '../../src/services/pushService.js'
import { today, addDays } from '../../src/utils/dates.js'

let srv
let c
const SMTP = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']
const saved = Object.fromEntries(SMTP.map((k) => [k, process.env[k]]))
const quiet = { info() {}, error() {} }

before(async () => (srv = await startServer()))
after(async () => {
  for (const k of SMTP) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k])
  await srv.close()
  await pool.end()
})
beforeEach(async () => {
  await resetDatabase()
  for (const k of SMTP) delete process.env[k]
  c = client(srv.base)
  await c.login(USER)
})

async function scenario() {
  const team = (await c.get('/team')).data
  const admin = team.find((u) => u.name === ADMIN.name)
  const late = (await c.post('/contacts', { first_name: 'En', last_name: 'Retard', next_follow_up_at: new Date(Date.now() - 2 * 86400000).toISOString() })).data
  const other = (await c.post('/contacts', { first_name: 'Autre', last_name: 'Commercial', owner_id: admin.id, next_follow_up_at: new Date(Date.now() - 86400000).toISOString() })).data
  const lost = (await c.post('/contacts', { first_name: 'Perdu', last_name: 'X', pipeline_stage: 'perdu', next_follow_up_at: new Date(Date.now() - 86400000).toISOString() })).data
  const contract = (await c.post('/contacts', { kind: 'client', first_name: 'Fin', last_name: 'Contrat', contract_type: 'maintenance', contract_end: addDays(today(), 20) })).data
  await c.post('/contacts', { kind: 'client', first_name: 'Loin', last_name: 'Contrat', contract_end: addDays(today(), 200) })
  const q = (await c.post('/quotes', { contact_id: late.id, items: [{ description: 'Site <b>pro</b>', unit_price: 500 }] })).data
  await c.patch(`/quotes/${q.id}/status`, { status: 'envoye' })
  await pool.query('UPDATE quotes SET sent_at = DATE_SUB(NOW(3), INTERVAL 9 DAY) WHERE id = ?', [q.id])
  return { late, other, lost, contract, q }
}

test('récapitulatif : contenu filtré par responsable', async () => {
  const { late, other, contract, q } = await scenario()
  const digest = await collectDigest()
  assert.deepEqual(digest.overdue.map((f) => f.id).sort(), [late.id, other.id].sort(), 'prospects perdus exclus')
  assert.deepEqual(digest.contracts.map((x) => x.id), [contract.id], 'seuls les contrats dans la fenêtre de 30 jours')
  assert.deepEqual(digest.quotes.map((x) => x.id), [q.id])

  const me = (await c.get('/auth/me')).data
  const mine = digestFor(digest, me.id)
  assert.deepEqual(mine.overdue.map((f) => f.id), [late.id], "le contact d'un collègue n'apparaît pas")

  const mail = buildDigestEmail(me, mine, digest)
  assert.match(mail.subject, /1 relance à faire/)
  assert.match(mail.text, /Contrats à renouveler/)
  assert.match(mail.html, new RegExp(`/contacts/${late.id}`))
  assert.ok(!mail.html.includes('<b>pro</b>'))
})

test('récapitulatif : un seul envoi par jour, réessai si le SMTP est en panne', async () => {
  await scenario()
  assert.deepEqual(await runDailyDigest({ log: quiet }), { skipped: 'aucun_destinataire' }, 'ni email configuré, ni appareil abonné')

  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: '1', SMTP_USER: 'u', SMTP_PASS: 'p', SMTP_FROM: 'Test <t@test.local>' })
  const r = await runDailyDigest({ log: quiet })
  assert.equal(r.retry, true, 'tous les envois ont échoué : journée libérée')
  const [[s]] = await pool.query('SELECT last_digest_on FROM settings')
  assert.equal(s.last_digest_on, null)
  const [[n]] = await pool.query('SELECT COUNT(*) AS n FROM alerts_sent')
  assert.equal(n.n, 0, 'rien n’est marqué comme signalé')

  await pool.query('UPDATE settings SET last_digest_on = ?', [today()])
  assert.deepEqual(await runDailyDigest({ log: quiet }), { skipped: 'deja_envoye_ou_desactive' })
  await pool.query('UPDATE settings SET last_digest_on = NULL, alerts_enabled = 0')
  assert.deepEqual(await runDailyDigest({ log: quiet }), { skipped: 'deja_envoye_ou_desactive' })
})

test('alertes déjà signalées : contrats et devis exclus le lendemain', async () => {
  const { contract, q } = await scenario()
  await pool.query("INSERT INTO alerts_sent (kind, ref_id, ref_key) VALUES ('contract', ?, ?)", [contract.id, addDays(today(), 20)])
  const [[row]] = await pool.query('SELECT sent_at FROM quotes WHERE id = ?', [q.id])
  await pool.query("INSERT INTO alerts_sent (kind, ref_id, ref_key) VALUES ('quote', ?, ?)", [q.id, new Date(row.sent_at).toISOString().slice(0, 10)])
  const digest = await collectDigest()
  assert.equal(digest.contracts.length, 0)
  assert.equal(digest.quotes.length, 0)
  assert.equal(digest.overdue.length, 2, 'les relances en retard restent rappelées chaque jour')
  // contrat prolongé : nouvelle échéance => nouvelle alerte
  await c.put(`/contacts/${contract.id}`, { contract_end: addDays(today(), 25) })
  assert.equal((await collectDigest()).contracts.length, 1)
  assert.equal((await collectDigest({ onlyNew: false })).quotes.length, 1, 'l’aperçu montre tout')
})

test('aperçu du récapitulatif : SMTP requis', async () => {
  assert.equal((await c.post('/me/digest-preview')).status, 400)
})

const FCM = { endpoint: 'https://fcm.googleapis.com/fcm/send/recap', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } }

test('récapitulatif en notification : sans email, au choix de chaque utilisateur', async () => {
  const pushed = []
  setPushSender(async (sub, payload) => pushed.push(JSON.parse(payload)))
  await scenario()
  await c.post('/me/push', { subscription: FCM })

  // choix « Notification » seulement (aucun SMTP configuré)
  const me = (await c.put('/auth/me', { digest_enabled: false, digest_push: true })).data
  assert.equal(me.digest_push, true)
  assert.equal(me.digest_enabled, false)

  const preview = await c.post('/me/digest-preview')
  assert.equal(preview.status, 200)
  assert.deepEqual(preview.data.channels, ['notification'])
  assert.match(pushed.at(-1).title, /^\[Aperçu\] ☀️ 1 relance/)

  const r = await runDailyDigest({ log: quiet })
  assert.equal(r.sent, 1)
  assert.match(pushed.at(-1).body, /1 en retard · 1 contrat à renouveler · 1 devis sans réponse/)
  assert.equal(pushed.at(-1).url, '/relances')
  assert.deepEqual(await runDailyDigest({ log: quiet }), { skipped: 'deja_envoye_ou_desactive' }, 'une fois par jour')

  // « Aucun » : plus rien
  await c.put('/auth/me', { digest_push: false })
  const none = await c.post('/me/digest-preview')
  assert.equal(none.status, 400)
  assert.match(none.data.message, /Aucun canal/)
})

test('notification du récapitulatif : texte', () => {
  const empty = { overdue: [], today: [], contracts: [], quotes: [] }
  assert.deepEqual(buildDigestPush(empty).body, "Rien à signaler aujourd'hui")
  assert.match(buildDigestPush({ ...empty, today: [{}, {}] }).title, /2 relances à faire/)
})
