import { query } from '../config/db.js'
import { today, startOfDay, APP_TIMEZONE } from '../utils/dates.js'

// ---------------------------------------------------------------
//  Statistiques commerciales sur une période glissante de N mois.
//  Les regroupements par mois se font ici (fuseau de l'entreprise),
//  pas en SQL : les fuseaux nommés ne sont pas toujours chargés dans MySQL.
// ---------------------------------------------------------------

const DAY = 86400000
// Un contact créé directement comme client a converted_at ≈ created_at : ce n'est pas une conversion
const DIRECT_CLIENT_MS = 60_000

const monthOf = (d) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit' }).format(new Date(d)).slice(0, 7)

/** Liste des mois 'AAAA-MM' de la période, du plus ancien au plus récent */
export function monthRange(months, now = new Date()) {
  const [y, m] = today(now).split('-').map(Number)
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (months - 1 - i), 1))
    return d.toISOString().slice(0, 7)
  })
}

const avg = (values) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null)
const round1 = (n) => (n === null ? null : Math.round(n * 10) / 10)
const rate = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : null)
const isConversion = (c) => c.converted_at && new Date(c.converted_at) - new Date(c.created_at) > DIRECT_CLIENT_MS

export async function computeStats({ months = 12, now = new Date() } = {}) {
  const range = monthRange(months, now)
  const start = startOfDay(`${range[0]}-01`)

  const [contacts, quotes, interactions, users] = await Promise.all([
    query(
      `SELECT id, kind, owner_id, source, pipeline_stage, client_status, contract_type, contract_amount, billing_frequency,
              estimated_value, created_at, converted_at
       FROM contacts`,
    ),
    query(
      `SELECT q.id, q.status, q.total_ht, q.issue_date, q.sent_at, q.accepted_at, q.created_at, c.owner_id
       FROM quotes q JOIN contacts c ON c.id = q.contact_id
       WHERE q.created_at >= ? OR q.accepted_at >= ? OR q.sent_at >= ?`,
      [start, start, start],
    ),
    query('SELECT user_id, occurred_at FROM interactions WHERE occurred_at >= ?', [start]),
    query('SELECT id, name FROM users WHERE is_active = 1 ORDER BY name, id'),
  ])

  const inPeriod = (d) => d && new Date(d) >= start
  const series = Object.fromEntries(range.map((m) => [m, { month: m, signed: 0, signed_count: 0, new_contacts: 0, conversions: 0, quotes_sent: 0 }]))
  const bump = (d, key, by = 1) => {
    const s = d && series[monthOf(d)]
    if (s) s[key] += by
  }

  // --- Contacts : nouveaux, conversions ---
  const cohort = contacts.filter((c) => inPeriod(c.created_at) && (c.kind === 'prospect' || isConversion(c)))
  const conversions = contacts.filter((c) => isConversion(c) && inPeriod(c.converted_at))
  cohort.forEach((c) => bump(c.created_at, 'new_contacts'))
  conversions.forEach((c) => bump(c.converted_at, 'conversions'))

  // --- Devis : signés, envoyés, délais ---
  const accepted = quotes.filter((q) => q.status === 'accepte' && inPeriod(q.accepted_at))
  accepted.forEach((q) => {
    bump(q.accepted_at, 'signed', Number(q.total_ht))
    bump(q.accepted_at, 'signed_count')
  })
  quotes.filter((q) => inPeriod(q.sent_at)).forEach((q) => bump(q.sent_at, 'quotes_sent'))
  const issued = quotes.filter((q) => inPeriod(q.created_at))
  const decided = issued.filter((q) => ['accepte', 'refuse', 'expire'].includes(q.status))
  const signatureDays = accepted
    .map((q) => (new Date(q.accepted_at) - new Date(q.sent_at ?? `${q.issue_date}T00:00:00Z`)) / DAY)
    .filter((d) => d >= 0)
  const conversionDays = conversions.map((c) => (new Date(c.converted_at) - new Date(c.created_at)) / DAY)

  // --- Revenus récurrents des contrats actifs ---
  const monthly = (c) => {
    const a = Number(c.contract_amount) || 0
    return { mensuel: a, trimestriel: a / 3, annuel: a / 12 }[c.billing_frequency] ?? 0
  }
  const active = contacts.filter((c) => c.kind === 'client' && c.client_status === 'actif')
  const byContract = {}
  for (const c of active) {
    const key = c.contract_type ?? 'non_renseigne'
    byContract[key] ??= { contract_type: key, clients: 0, mrr: 0 }
    byContract[key].clients += 1
    byContract[key].mrr += monthly(c)
  }
  const mrr = active.reduce((s, c) => s + monthly(c), 0)

  // --- Sources : d'où viennent les prospects qui signent ---
  const bySource = {}
  for (const c of cohort) {
    const key = c.source ?? 'non_renseigne'
    bySource[key] ??= { source: key, contacts: 0, converted: 0 }
    bySource[key].contacts += 1
    if (c.kind === 'client') bySource[key].converted += 1
  }

  // --- Équipe ---
  const team = [...users, { id: null, name: 'Non attribué' }].map((u) => {
    const mine = (c) => (c.owner_id ?? null) === u.id
    const signed = accepted.filter(mine)
    return {
      user_id: u.id,
      name: u.name,
      open_prospects: contacts.filter((c) => mine(c) && c.kind === 'prospect' && c.pipeline_stage !== 'perdu').length,
      conversions: conversions.filter(mine).length,
      signed: signed.reduce((s, q) => s + Number(q.total_ht), 0),
      signed_count: signed.length,
      interactions: u.id ? interactions.filter((i) => i.user_id === u.id).length : 0,
    }
  }).filter((t) => t.user_id || t.open_prospects || t.conversions || t.signed_count)

  // --- Entonnoir actuel ---
  const funnel = ['nouveau', 'contacte', 'qualifie', 'proposition', 'negociation', 'perdu'].map((stage) => {
    const list = contacts.filter((c) => c.kind === 'prospect' && c.pipeline_stage === stage)
    return { stage, count: list.length, value: list.reduce((s, c) => s + (Number(c.estimated_value) || 0), 0) }
  })

  const signedTotal = accepted.reduce((s, q) => s + Number(q.total_ht), 0)
  return {
    months,
    period_start: `${range[0]}-01`,
    summary: {
      signed_total: signedTotal,
      signed_count: accepted.length,
      average_deal: accepted.length ? signedTotal / accepted.length : null,
      conversion_rate: rate(cohort.filter((c) => c.kind === 'client').length, cohort.length),
      lost_rate: rate(cohort.filter((c) => c.kind === 'prospect' && c.pipeline_stage === 'perdu').length, cohort.length),
      new_contacts: cohort.length,
      conversions: conversions.length,
      quote_acceptance_rate: rate(decided.filter((q) => q.status === 'accepte').length, decided.length),
      avg_signature_days: round1(avg(signatureDays)),
      avg_conversion_days: round1(avg(conversionDays)),
      mrr,
      arr: mrr * 12,
      active_clients: active.length,
    },
    monthly: range.map((m) => series[m]),
    recurring: Object.values(byContract).sort((a, b) => b.mrr - a.mrr),
    sources: Object.values(bySource)
      .map((s) => ({ ...s, rate: rate(s.converted, s.contacts) }))
      .sort((a, b) => b.contacts - a.contacts),
    team,
    funnel,
  }
}
