import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { rm, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { resetDatabase, startServer, client, pool, ADMIN, USER, ORIGIN } from '../helpers.js'
import { FILES_DIR } from '../../src/services/fileStorage.js'
import { BACKUP_DIR, createDocumentsBackup } from '../../src/services/backupService.js'
import { readTar, restoreDocumentsArchive } from '../../src/services/documentBackupService.js'
import { setPushSender, sendDueFollowUpReminders } from '../../src/services/pushService.js'

let srv
let c
const pushed = []
before(async () => {
  srv = await startServer()
  setPushSender(async (sub, payload) => {
    if (sub.endpoint.includes('gone')) throw Object.assign(new Error('Gone'), { statusCode: 410 })
    pushed.push({ endpoint: sub.endpoint, ...JSON.parse(payload) })
  })
})
after(async () => {
  await srv.close()
  await pool.end()
  await rm(FILES_DIR, { recursive: true, force: true })
  await rm(BACKUP_DIR, { recursive: true, force: true })
})
beforeEach(async () => {
  await resetDatabase()
  await rm(FILES_DIR, { recursive: true, force: true })
  await rm(BACKUP_DIR, { recursive: true, force: true })
  pushed.length = 0
  c = client(srv.base)
  await c.login(USER)
})

const newContact = (extra = {}) => c.post('/contacts', { first_name: 'Élodie', last_name: 'Martin', company: 'Boulangerie Martin', ...extra })
const FCM = (n = 1) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/abc${n}`, keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } })

// ---------------------------------------------------------------- étiquettes
test('étiquettes : création, attribution, filtre, compteur, suppression', async () => {
  const vip = (await c.post('/tags', { name: '  VIP  ', color: 'amber' })).data
  assert.equal(vip.name, 'VIP')
  assert.equal((await c.post('/tags', { name: 'vip' })).status, 409, 'doublon (insensible à la casse)')
  assert.equal((await c.post('/tags', { name: 'x'.repeat(41) })).status, 400)
  assert.equal((await c.post('/tags', { name: 'Rouge', color: 'fluo' })).status, 400)
  const salon = (await c.post('/tags', { name: 'Salon 2026' })).data

  const p = (await newContact({ tag_ids: [vip.id, salon.id] })).data
  assert.deepEqual(p.tags.map((t) => t.name), ['Salon 2026', 'VIP'])
  await newContact({ first_name: 'Paul' })
  assert.equal((await c.get(`/contacts?tag=${vip.id}`)).data.length, 1)
  assert.equal((await c.get('/contacts?tag=pas-un-id')).status, 404)
  assert.equal((await c.put(`/contacts/${p.id}`, { tag_ids: ['00000000-0000-4000-8000-000000000000'] })).status, 400, 'étiquette inexistante')

  const updated = (await c.put(`/contacts/${p.id}`, { tag_ids: [salon.id] })).data
  assert.deepEqual(updated.tags.map((t) => t.name), ['Salon 2026'])
  assert.equal((await c.get('/tags')).data.find((t) => t.id === salon.id).contact_count, 1)
  assert.equal((await c.put(`/tags/${salon.id}`, { name: 'Salon Angers', color: 'emerald' })).data.name, 'Salon Angers')
  assert.equal((await c.delete(`/tags/${salon.id}`)).status, 204)
  assert.deepEqual((await c.get(`/contacts/${p.id}`)).data.tags, [], 'retirée des fiches')
})

test('étiquettes : import CSV avec création automatique', async () => {
  await c.post('/tags', { name: 'VIP' })
  const res = (await c.post('/contacts/import', { kind: 'prospect', rows: [{ first_name: 'A', last_name: 'B', tags: 'VIP; Salon 2026 , vip' }, { first_name: 'C', last_name: 'D', tags: 'z'.repeat(50) }] })).data
  assert.equal(res.created, 1)
  assert.equal(res.errors.length, 1, 'nom trop long refusé')
  const tags = (await c.get('/tags')).data
  assert.deepEqual(tags.map((t) => t.name).sort(), ['Salon 2026', 'VIP'])
})

// ---------------------------------------------------------------- push
test('notifications push : abonnement contrôlé, test, désabonnement', async () => {
  const status = (await c.get('/me/push')).data
  assert.match(status.publicKey, /^[A-Za-z0-9_-]{80,}$/, 'clé VAPID générée automatiquement')
  assert.equal((await c.get('/me/push')).data.publicKey, status.publicKey, 'clé stable')

  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.example/push', 'https://fcm.googleapis.com.evil.example/x']) {
    assert.equal((await c.post('/me/push', { subscription: { ...FCM(), endpoint } })).status, 400, `refusé : ${endpoint}`)
  }
  assert.equal((await c.post('/me/push', { subscription: FCM() })).data.devices, 1)
  assert.equal((await c.post('/me/push', { subscription: FCM() })).data.devices, 1, 'même appareil : pas de doublon')
  assert.equal((await c.post('/me/push/test')).status, 200)
  assert.equal(pushed.length, 1)
  assert.match(pushed[0].title, /Notifications activées/)
  assert.equal((await c.post('/me/push/unsubscribe', { endpoint: FCM().endpoint })).data.devices, 0)
  assert.equal((await c.post('/me/push/test')).status, 400)
})

test('rappels push : à l’heure de la relance, une seule fois, au bon destinataire', async () => {
  const admin = client(srv.base)
  await admin.login(ADMIN)
  await c.post('/me/push', { subscription: FCM(1) })
  await admin.post('/me/push', { subscription: FCM(2) })
  const soon = new Date(Date.now() - 60_000).toISOString()
  const mine = (await newContact({ next_follow_up_at: soon, next_follow_up_note: 'Devis' })).data
  await newContact({ first_name: 'Libre', owner_id: null, next_follow_up_at: soon })
  await newContact({ first_name: 'Vieux', next_follow_up_at: new Date(Date.now() - 5 * 3600_000).toISOString() })
  await newContact({ first_name: 'Futur', next_follow_up_at: new Date(Date.now() + 3600_000).toISOString() })

  assert.equal(await sendDueFollowUpReminders(), 2)
  const toUser = pushed.find((p) => p.endpoint.endsWith('abc1'))
  assert.match(toUser.title, /Élodie Martin/)
  assert.equal(toUser.url, `/contacts/${mine.id}`)
  assert.match(pushed.find((p) => p.endpoint.endsWith('abc2')).title, /Libre/, 'contact non attribué : prévient les admins')
  assert.equal(await sendDueFollowUpReminders(), 0, 'jamais deux fois')

  // relance replanifiée : nouveau rappel ; abonnement expiré (410) : supprimé
  await pool.query("UPDATE push_subscriptions SET endpoint = 'https://fcm.googleapis.com/gone' WHERE endpoint LIKE '%abc1'")
  await c.put(`/contacts/${mine.id}`, { next_follow_up_at: new Date(Date.now() - 10 * 60_000).toISOString() })
  await sendDueFollowUpReminders()
  assert.equal((await c.get('/me/push')).data.devices, 0)
})

// ---------------------------------------------------------------- agenda
test('agenda : lien secret, contenu filtré, révocation', async () => {
  const team = (await c.get('/team')).data
  const admin = team.find((u) => u.name === ADMIN.name)
  const p = (await newContact({ phone: '06 12', next_follow_up_at: '2027-03-02T09:30:00.000Z', next_follow_up_note: 'Point, devis ; suite' })).data
  await newContact({ first_name: 'Collègue', owner_id: admin.id, next_follow_up_at: '2027-03-03T09:30:00.000Z' })
  await newContact({ kind: 'client', first_name: 'Fin', last_name: 'Contrat', company: 'Hôtel du Lac', contract_end: '2027-01-31' })

  assert.equal((await c.get('/me/calendar')).data.enabled, false)
  const { url } = (await c.post('/me/calendar')).data
  assert.match(url, /^http:\/\/localhost:5173\/api\/calendar\/[A-Za-z0-9_-]{40,}\.ics$/)
  const token = url.split('/').pop()

  const feed = await fetch(`${srv.base}/calendar/${token}`) // sans cookie : comme Google Agenda
  assert.equal(feed.status, 200)
  assert.match(feed.headers.get('content-type'), /^text\/calendar/)
  const ics = await feed.text()
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/)
  assert.match(ics, /SUMMARY:Relance : Élodie Martin · Boulangerie Martin/)
  assert.match(ics, /DTSTART:20270302T093000Z/)
  assert.match(ics, /Point\\, devis \; suite/, 'texte échappé')
  assert.match(ics, new RegExp(`UID:relance-${p.id}@`))
  assert.match(ics, /DTSTART;VALUE=DATE:20270131/)
  assert.ok(!ics.includes('Collègue'), "les contacts d'un collègue n'y figurent pas")
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'lignes de 75 octets maximum')

  const { url: url2 } = (await c.post('/me/calendar')).data
  assert.notEqual(url2, url)
  assert.equal((await fetch(`${srv.base}/calendar/${token}`)).status, 404, 'ancien lien désactivé')
  await c.delete('/me/calendar')
  assert.equal((await fetch(`${srv.base}/calendar/${url2.split('/').pop()}`)).status, 404)
  assert.equal((await fetch(`${srv.base}/calendar/court.ics`)).status, 404)
})

// ---------------------------------------------------------------- sauvegarde des documents
async function upload(contactId, name, body) {
  const res = await fetch(`${srv.base}/contacts/${contactId}/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(name), Origin: ORIGIN, Cookie: c.cookie },
    body,
  })
  return res.json()
}

test('sauvegarde des documents : archive, seulement si changement, restauration sans écrasement', async () => {
  assert.equal(await createDocumentsBackup(), null, 'aucun document : pas d’archive')
  const p = (await newContact()).data
  const pdf = Buffer.from('%PDF-1.4\n%%EOF\n')
  const doc = await upload(p.id, 'Contrat signé.pdf', pdf)
  await upload(p.id, 'notes.txt', Buffer.from('bonjour'))

  const a = await createDocumentsBackup({ label: 'auto', onlyIfChanged: true })
  assert.equal(a.count, 2)
  assert.match(a.file, /^documents-auto-\d{8}-\d{6}\.tar\.gz$/)
  assert.equal(await createDocumentsBackup({ label: 'auto', onlyIfChanged: true }), null, 'rien de nouveau')

  const entries = readTar(gunzipSync(await readFile(path.join(BACKUP_DIR, a.file))))
  const manifest = JSON.parse(entries.find((e) => e.name === 'manifeste.json').data)
  assert.equal(manifest.documents.find((d) => d.original_name === 'Contrat signé.pdf').contact, 'Élodie Martin · Boulangerie Martin')
  const stored = manifest.documents.find((d) => d.original_name === 'Contrat signé.pdf').file
  assert.deepEqual(entries.find((e) => e.name === stored).data, pdf)

  // perte du fichier sur le disque -> restauré ; l'autre, toujours présent, n'est pas touché
  await rm(path.join(FILES_DIR, stored.split('/')[1]))
  assert.deepEqual(await restoreDocumentsArchive(path.join(BACKUP_DIR, a.file)), { restored: 1, skipped: 1 })
  const dl = await fetch(`${srv.base}/documents/${doc.id}`, { headers: { Cookie: c.cookie } })
  assert.deepEqual(Buffer.from(await dl.arrayBuffer()), pdf)

  // sauvegarde manuelle depuis l'interface : base + documents, téléchargeables
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const manual = (await admin.post('/backups')).data
  assert.match(manual.documents.file, /^documents-manuel-/)
  const list = (await admin.get('/backups')).data.backups.map((b) => b.file)
  assert.ok(list.includes(manual.documents.file) && list.includes(manual.file))
  assert.equal((await admin.get(`/backups/${manual.documents.file}`)).status, 200)
  assert.ok((await readdir(BACKUP_DIR)).length >= 3)
})
