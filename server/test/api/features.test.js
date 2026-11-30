import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resetDatabase, startServer, client, pool, ADMIN, USER, ORIGIN } from '../helpers.js'
import { FILES_DIR } from '../../src/services/fileStorage.js'

let srv
let c
before(async () => (srv = await startServer()))
after(async () => {
  await srv.close()
  await pool.end()
  await rm(FILES_DIR, { recursive: true, force: true })
})
beforeEach(async () => {
  await resetDatabase()
  await rm(FILES_DIR, { recursive: true, force: true })
  c = client(srv.base)
  await c.login(USER)
})

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')

// Envoi brut d'un fichier, comme le fait l'interface
async function upload(cl, contactId, name, body, { origin = ORIGIN, category } = {}) {
  const res = await fetch(`${srv.base}/contacts/${contactId}/documents${category ? `?category=${category}` : ''}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(name),
      ...(origin ? { Origin: origin } : {}),
      ...(cl?.cookie ? { Cookie: cl.cookie } : {}),
    },
    body,
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}

const newContact = (extra = {}) => c.post('/contacts', { first_name: 'Élodie', last_name: 'Martin', company: 'Boulangerie Martin', ...extra })

// ---------------------------------------------------------------- catalogue
test('catalogue : lecture pour tous, écriture réservée aux admins', async () => {
  assert.equal((await c.post('/catalog', { name: 'Site vitrine', unit_price: 1500 })).status, 403)
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const item = (await admin.post('/catalog', { name: 'Site vitrine', unit_price: '1 500,50', vat_rate: 20, unit: 'forfait', category: 'Web' })).data
  assert.equal(item.unit_price, 1500.5, 'virgule et espaces acceptés')
  assert.equal(item.is_active, true)
  assert.equal((await admin.post('/catalog', { unit_price: 10 })).status, 400, 'nom obligatoire')
  assert.equal((await admin.post('/catalog', { name: 'X', vat_rate: 150 })).status, 400, 'TVA bornée')

  await admin.put(`/catalog/${item.id}`, { is_active: false })
  assert.equal((await c.get('/catalog')).data.length, 0, 'prestation archivée masquée')
  assert.equal((await c.get('/catalog?all=1')).data.length, 1)
  assert.equal((await admin.delete(`/catalog/${item.id}`)).status, 204)
})

// ---------------------------------------------------------------- modèles
test('modèles de messages : CRUD par toute l’équipe, canal contrôlé', async () => {
  const t = (await c.post('/templates', { name: 'Relance', channel: 'email', subject: 'Bonjour {prenom}', body: 'Texte' })).data
  assert.equal(t.channel, 'email')
  assert.equal((await c.post('/templates', { name: 'X', channel: 'pigeon', body: 'a' })).status, 400)
  assert.equal((await c.post('/templates', { name: 'X' })).status, 400, 'corps obligatoire')
  assert.equal((await c.put(`/templates/${t.id}`, { body: '' })).status, 400)
  assert.equal((await c.put(`/templates/${t.id}`, { name: 'Relance 2' })).data.name, 'Relance 2')
  assert.equal((await c.delete(`/templates/${t.id}`)).status, 204)
  assert.equal((await c.get('/templates')).data.length, 0)
})

// ---------------------------------------------------------------- équipe
test('équipe : responsable par défaut, filtres, annuaire sans emails', async () => {
  const team = (await c.get('/team')).data
  assert.equal(team.length, 2)
  assert.ok(team.every((u) => !('email' in u)), "l'annuaire ne divulgue pas les emails")
  const me = team.find((u) => u.name === USER.name)
  const admin = team.find((u) => u.name === ADMIN.name)

  const mine = (await newContact()).data
  assert.equal(mine.owner_id, me.id, 'le créateur est responsable par défaut')
  assert.equal(mine.owner_name, USER.name)
  await newContact({ first_name: 'Paul', owner_id: null })
  await newContact({ first_name: 'Zoé', owner_id: admin.id })

  assert.equal((await c.get('/contacts?owner=me')).data.length, 1)
  assert.equal((await c.get('/contacts?owner=none')).data.length, 1)
  assert.equal((await c.get(`/contacts?owner=${admin.id}`)).data.length, 1)
  assert.equal((await c.get('/contacts?owner=1%20OR%201=1')).status, 400)
  assert.equal((await c.put(`/contacts/${mine.id}`, { owner_id: '00000000-0000-4000-8000-00000000dead' })).status, 400, 'utilisateur inexistant')

  const reassigned = (await c.put(`/contacts/${mine.id}`, { owner_id: admin.id })).data
  assert.equal(reassigned.owner_name, ADMIN.name)

  // la relance garde son auteur
  const i = (await c.post(`/contacts/${mine.id}/interactions`, { channel: 'appel' })).data
  assert.equal(i.user_name, USER.name)
})

// ---------------------------------------------------------------- import
test('import CSV : simulation, doublons, lignes invalides, import réel', async () => {
  await newContact({ email: 'deja@exemple.fr' })
  const rows = [
    { first_name: 'Ana', last_name: 'Lopez', email: 'ana@exemple.fr', estimated_value: '2 500,00', source: 'linkedin' },
    { first_name: 'Ben', last_name: 'Petit', email: 'DEJA@exemple.fr' },
    { first_name: 'Ana bis', last_name: 'Lopez', email: 'ana@exemple.fr' },
    { first_name: '', last_name: 'SansPrénom' },
    { first_name: 'Max', last_name: 'Durand', source: 'inconnue' },
    { first_name: 'Léa', last_name: 'Roux', contract_end: '31/12/2026' },
    { first_name: 'Tom', last_name: 'Blanc', postal_code: '123456789012' },
  ]
  const dry = (await c.post('/contacts/import', { kind: 'prospect', rows, dry_run: true })).data
  assert.equal(dry.created, 0)
  assert.equal(dry.ready, 1)
  assert.deepEqual(dry.duplicates.map((d) => d.row), [2, 3])
  assert.deepEqual(dry.errors.map((e) => e.row), [4, 5, 6, 7])
  assert.equal((await c.get('/contacts')).data.length, 1, 'la simulation ne crée rien')

  const real = (await c.post('/contacts/import', { kind: 'prospect', rows })).data
  assert.equal(real.created, 1)
  const ana = (await c.get('/contacts?search=Lopez')).data[0]
  assert.equal(ana.estimated_value, 2500)
  assert.equal(ana.owner_name, USER.name)

  const clients = (await c.post('/contacts/import', { kind: 'client', rows: [{ first_name: 'C', last_name: 'Lient', contract_end: '2027-01-31' }] })).data
  assert.equal(clients.created, 1)
  const cl = (await c.get('/contacts?kind=client')).data[0]
  assert.equal(cl.client_status, 'actif')
  assert.equal(cl.contract_end, '2027-01-31')

  assert.equal((await c.post('/contacts/import', { kind: 'prospect', rows: [] })).status, 400)
  assert.equal((await c.post('/contacts/import', { kind: 'autre', rows })).status, 400)
  assert.equal((await c.post('/contacts/import', { rows: Array.from({ length: 2001 }, () => ({ first_name: 'a', last_name: 'b' })) })).status, 400)
})

// ---------------------------------------------------------------- recherche
test('recherche globale : contacts et devis, terme trop court ignoré', async () => {
  const p = (await newContact({ email: 'elodie@boulangerie.fr', city: 'Angers' })).data
  await c.post('/quotes', { contact_id: p.id, title: 'Refonte du site', items: [{ description: 'Site', unit_price: 1000, vat_rate: 20 }] })
  assert.deepEqual((await c.get('/search?q=b')).data, { contacts: [], quotes: [] })
  const r = (await c.get('/search?q=boulang')).data
  assert.equal(r.contacts.length, 1)
  assert.equal(r.quotes.length, 1)
  assert.equal((await c.get('/search?q=angers')).data.contacts.length, 1)
  assert.equal((await c.get('/search?q=refonte')).data.quotes[0].title, 'Refonte du site')
  assert.equal((await c.get('/search?q=%25%25')).data.contacts.length, 0, 'les jokers SQL sont neutralisés')
})

// ---------------------------------------------------------------- documents
test('documents : envoi, liste, téléchargement, suppression', async () => {
  const p = (await newContact()).data
  const up = await upload(c, p.id, 'Contrat signé été.pdf', PDF, { category: 'contrat' })
  assert.equal(up.status, 201)
  assert.equal(up.data.original_name, 'Contrat signé été.pdf')
  assert.equal(up.data.mime_type, 'application/pdf')
  assert.equal(up.data.uploaded_by_name, USER.name)
  assert.ok(!('stored_name' in up.data), 'le nom de stockage reste interne')

  const detail = (await c.get(`/contacts/${p.id}`)).data
  assert.equal(detail.documents.length, 1)

  const dl = await fetch(`${srv.base}/documents/${up.data.id}`, { headers: { Cookie: c.cookie } })
  assert.equal(dl.status, 200)
  assert.match(dl.headers.get('content-disposition'), /^attachment;/)
  assert.match(dl.headers.get('content-disposition'), /filename\*=UTF-8''Contrat%20sign%C3%A9/)
  assert.equal(dl.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await dl.arrayBuffer()), PDF)
  const inline = await fetch(`${srv.base}/documents/${up.data.id}?inline=1`, { headers: { Cookie: c.cookie } })
  assert.match(inline.headers.get('content-disposition'), /^inline;/)

  assert.equal((await readdir(FILES_DIR)).length, 1)
  assert.equal((await c.delete(`/documents/${up.data.id}`)).status, 204)
  assert.equal((await readdir(FILES_DIR)).length, 0, 'le fichier est supprimé du disque')
})

test('documents : sécurité (types, contenu, taille, session, origine, chemin)', async () => {
  const p = (await newContact()).data
  assert.equal((await upload(c, p.id, 'virus.exe', Buffer.from('MZ....'))).status, 400, 'extension interdite')
  assert.equal((await upload(c, p.id, 'page.html', Buffer.from('<script>alert(1)</script>'))).status, 400)
  assert.equal((await upload(c, p.id, 'image.svg', Buffer.from('<svg onload="alert(1)"/>'))).status, 400, 'SVG refusé (peut contenir du script)')
  const fake = await upload(c, p.id, 'facture.pdf', Buffer.from('MZ\x90\x00 programme'))
  assert.equal(fake.status, 400, 'contenu ne correspondant pas à l’extension')
  assert.match(fake.data.message, /ne correspond pas/)
  assert.equal((await upload(c, p.id, 'vide.pdf', Buffer.alloc(0))).status, 400)
  assert.equal((await upload(c, p.id, 'gros.pdf', Buffer.concat([PDF, Buffer.alloc(11 * 1024 * 1024)]))).status, 413)
  assert.equal((await upload(null, p.id, 'doc.pdf', PDF)).status, 401, 'session obligatoire')
  assert.equal((await upload(c, p.id, 'doc.pdf', PDF, { origin: 'https://pirate.example' })).status, 403, 'anti-CSRF')
  assert.equal((await upload(c, '00000000-0000-4000-8000-000000000000', 'doc.pdf', PDF)).status, 404)

  const traversal = await upload(c, p.id, '../../etc/passwd.txt', Buffer.from('texte'))
  assert.equal(traversal.status, 201)
  assert.equal(traversal.data.original_name, 'passwd.txt', 'le chemin est retiré du nom')
  assert.equal((await readdir(FILES_DIR)).length, 1)
  assert.equal((await c.get('/documents/..%2F..%2Fetc')).status, 404)
})

test('documents : supprimés du disque avec la fiche du contact', async () => {
  const p = (await newContact()).data
  await upload(c, p.id, 'a.pdf', PDF)
  await upload(c, p.id, 'b.txt', Buffer.from('notes'))
  assert.equal((await readdir(FILES_DIR)).length, 2)
  assert.equal((await c.delete(`/contacts/${p.id}`)).status, 204)
  assert.equal(existsSync(FILES_DIR) ? (await readdir(FILES_DIR)).length : 0, 0)
})

// ---------------------------------------------------------------- statistiques
test('statistiques : CA signé, conversion, délais, revenus récurrents', async () => {
  const p = (await newContact({ source: 'linkedin' })).data
  await newContact({ first_name: 'Perdu', pipeline_stage: 'perdu', source: 'linkedin' })
  const q = (await c.post('/quotes', { contact_id: p.id, items: [{ description: 'Site', unit_price: 2000, vat_rate: 20 }] })).data
  await c.patch(`/quotes/${q.id}/status`, { status: 'envoye' })
  const accepted = (await c.patch(`/quotes/${q.id}/status`, { status: 'accepte' })).data
  assert.ok(accepted.accepted_at, 'date de signature enregistrée')
  // conversion différée (sinon considérée comme une création directe de client)
  await pool.query('UPDATE contacts SET created_at = DATE_SUB(NOW(3), INTERVAL 10 DAY) WHERE id = ?', [p.id])
  await c.post(`/contacts/${p.id}/convert`, { contract_type: 'maintenance', contract_amount: 300, billing_frequency: 'trimestriel' })

  const s = (await c.get('/stats?months=6')).data
  assert.equal(s.monthly.length, 6)
  assert.equal(s.summary.signed_total, 2000)
  assert.equal(s.summary.signed_count, 1)
  assert.equal(s.summary.conversion_rate, 50)
  assert.equal(s.summary.lost_rate, 50)
  assert.equal(s.summary.quote_acceptance_rate, 100)
  assert.equal(s.summary.mrr, 100)
  assert.equal(s.summary.arr, 1200)
  assert.equal(s.summary.avg_conversion_days, 10)
  assert.equal(s.monthly.at(-1).signed, 2000)
  assert.equal(s.sources.find((x) => x.source === 'linkedin').rate, 50)
  assert.equal(s.recurring[0].contract_type, 'maintenance')
  assert.equal(s.team.find((t) => t.name === USER.name).signed, 2000)

  // revenir en arrière efface la date de signature
  assert.equal((await c.patch(`/quotes/${q.id}/status`, { status: 'refuse' })).data.accepted_at, null)
})

// ---------------------------------------------------------------- journal
test("journal d'activité : actions tracées, consultation", async () => {
  const p = (await newContact()).data
  await c.put(`/contacts/${p.id}`, { pipeline_stage: 'qualifie' })
  await c.post(`/contacts/${p.id}/interactions`, { channel: 'appel' })
  const q = (await c.post('/quotes', { contact_id: p.id, items: [{ description: 'Site', unit_price: 100 }] })).data
  await c.patch(`/quotes/${q.id}/status`, { status: 'accepte' })

  const forContact = (await c.get(`/contacts/${p.id}/activity`)).data
  assert.deepEqual(forContact.map((a) => a.action).reverse(), ['contact.create', 'contact.stage', 'interaction.create', 'quote.create', 'quote.status'])
  assert.ok(forContact.every((a) => a.user_name === USER.name))
  assert.match(forContact.find((a) => a.action === 'contact.stage').details, /Nouveau → Qualifié/)

  assert.equal((await c.get('/activity')).status, 403, 'journal complet réservé aux admins')
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const all = (await admin.get('/activity?limit=2')).data
  assert.equal(all.length, 2)
  const next = (await admin.get(`/activity?before=${encodeURIComponent(all[1].created_at)}`)).data
  assert.ok(next.length >= 1 && next.every((a) => new Date(a.created_at) < new Date(all[1].created_at)), 'pagination par date')
})

// ---------------------------------------------------------------- préférences
test('préférences : récapitulatif désactivable par chaque utilisateur', async () => {
  assert.equal((await c.get('/auth/me')).data.digest_enabled, true)
  assert.equal((await c.put('/auth/me', { digest_enabled: false })).data.digest_enabled, false)
  assert.equal((await c.put('/auth/me', {})).status, 400)
  assert.equal((await c.get('/auth/me')).data.name, USER.name, 'le nom n’est pas effacé')
})

test('réglages des alertes : bornes contrôlées', async () => {
  const admin = client(srv.base)
  await admin.login(ADMIN)
  const s = (await admin.put('/settings', { alert_hour: 7, contract_alert_days: 45, quote_reminder_days: 10, alerts_enabled: false })).data
  assert.equal(s.alert_hour, 7)
  assert.equal(s.contract_alert_days, 45)
  assert.equal(s.alerts_enabled, false)
  assert.equal((await admin.put('/settings', { alert_hour: 24 })).status, 400)
  assert.equal((await admin.put('/settings', { quote_reminder_days: 2.5 })).status, 400)
})
