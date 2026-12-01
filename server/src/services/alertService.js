import { query, queryOne } from '../config/db.js'
import { SettingsModel } from '../models/settingsModel.js'
import { UserModel } from '../models/userModel.js'
import { isMailConfigured, sendMail } from './mailService.js'
import { PushModel, notifyUsers } from './pushService.js'
import { today, addDays, startOfDay, APP_TIMEZONE } from '../utils/dates.js'
import { appUrl } from '../config/security.js'
import { fullName, money, frDate, escapeHtml } from '../utils/format.js'
import { CONTRACT_TYPE_LABELS } from '../config/labels.js'

// ---------------------------------------------------------------
//  Alertes automatiques : un récapitulatif chaque matin (email et / ou notification), avec
//   - les relances du jour et en retard ;
//   - les contrats qui arrivent à échéance (signalés une seule fois, N jours avant) ;
//   - les devis envoyés restés sans réponse depuis X jours (signalés une seule fois).
//  Chaque utilisateur reçoit ses contacts + les contacts non attribués.
//  Un seul envoi par jour, même si plusieurs processus tournent (réservation en base).
// ---------------------------------------------------------------

const OPEN = "(c.kind = 'client' OR c.pipeline_stage <> 'perdu')"
const sentAtKey = (d) => new Date(d).toISOString().slice(0, 10)

/** Éléments à signaler aujourd'hui. onlyNew = false : inclut ceux déjà signalés (aperçu). */
export async function collectDigest({ now = new Date(), onlyNew = true } = {}) {
  const settings = await SettingsModel.get()
  const day = today(now)
  const tomorrow = startOfDay(addDays(day, 1))

  const followUps = await query(
    `SELECT c.id, c.kind, c.owner_id, c.first_name, c.last_name, c.company, c.next_follow_up_at, c.next_follow_up_note
     FROM contacts c WHERE c.next_follow_up_at < ? AND ${OPEN} ORDER BY c.next_follow_up_at, c.id`,
    [tomorrow],
  )

  let contracts = await query(
    `SELECT c.id, c.owner_id, c.first_name, c.last_name, c.company, c.contract_type, c.contract_end, c.contract_amount,
            c.billing_frequency, c.auto_renew, c.notice_days
     FROM contacts c
     WHERE c.kind = 'client' AND c.client_status <> 'resilie' AND c.contract_end IS NOT NULL
       AND c.contract_end >= ? AND c.contract_end <= ?
     ORDER BY c.contract_end, c.id`,
    [day, addDays(day, settings.contract_alert_days)],
  )

  let quotes = await query(
    `SELECT q.id, q.\`number\`, q.title, q.total_ttc, q.sent_at, c.id AS contact_id, c.owner_id, c.first_name, c.last_name, c.company
     FROM quotes q JOIN contacts c ON c.id = q.contact_id
     WHERE q.status = 'envoye' AND q.sent_at IS NOT NULL AND q.sent_at <= ?
     ORDER BY q.sent_at, q.id`,
    [new Date(now.getTime() - settings.quote_reminder_days * 86400000)],
  )

  if (onlyNew) {
    const sent = new Set((await query("SELECT CONCAT(kind, ':', ref_id, ':', ref_key) AS k FROM alerts_sent WHERE kind IN ('contract', 'quote')")).map((r) => r.k))
    contracts = contracts.filter((c) => !sent.has(`contract:${c.id}:${c.contract_end}`))
    quotes = quotes.filter((q) => !sent.has(`quote:${q.id}:${sentAtKey(q.sent_at)}`))
  }

  const tomorrowTime = tomorrow.getTime()
  const startToday = startOfDay(day).getTime()
  return {
    day,
    settings,
    overdue: followUps.filter((f) => new Date(f.next_follow_up_at).getTime() < startToday),
    today: followUps.filter((f) => {
      const t = new Date(f.next_follow_up_at).getTime()
      return t >= startToday && t < tomorrowTime
    }),
    contracts,
    quotes,
  }
}

/** Ce qui concerne un utilisateur : ses contacts + ceux sans responsable */
export function digestFor(digest, userId) {
  const mine = (item) => !item.owner_id || item.owner_id === userId
  return {
    overdue: digest.overdue.filter(mine),
    today: digest.today.filter(mine),
    contracts: digest.contracts.filter(mine),
    quotes: digest.quotes.filter(mine),
  }
}

const isEmpty = (d) => !d.overdue.length && !d.today.length && !d.contracts.length && !d.quotes.length

const time = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: APP_TIMEZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(d))
const shortDate = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: APP_TIMEZONE, day: '2-digit', month: '2-digit' }).format(new Date(d))
const who = (c) => [fullName(c), c.company].filter(Boolean).join(' · ')
const daysUntil = (iso, day) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000)

/** Construit l'email (texte + HTML). Toutes les données insérées dans le HTML sont échappées. */
export function buildDigestEmail(user, d, { day, settings }) {
  const sections = []
  const link = (path) => `${appUrl}${path}`

  if (d.overdue.length) {
    sections.push({
      title: `⚠️ Relances en retard (${d.overdue.length})`,
      color: '#e11d48',
      rows: d.overdue.map((f) => ({ main: who(f), sub: [`prévue le ${shortDate(f.next_follow_up_at)}`, f.next_follow_up_note].filter(Boolean).join(' — '), href: link(`/contacts/${f.id}`) })),
    })
  }
  if (d.today.length) {
    sections.push({
      title: `📞 Relances du jour (${d.today.length})`,
      color: '#4f46e5',
      rows: d.today.map((f) => ({ main: who(f), sub: [time(f.next_follow_up_at), f.next_follow_up_note].filter(Boolean).join(' — '), href: link(`/contacts/${f.id}`) })),
    })
  }
  if (d.contracts.length) {
    sections.push({
      title: `📄 Contrats à renouveler (${d.contracts.length})`,
      color: '#d97706',
      rows: d.contracts.map((c) => {
        const n = daysUntil(c.contract_end, day)
        return {
          main: who(c),
          sub: [
            `${CONTRACT_TYPE_LABELS[c.contract_type] ?? 'Contrat'} — fin le ${frDate(c.contract_end)} (${n === 0 ? "aujourd'hui" : `dans ${n} jour${n > 1 ? 's' : ''}`})`,
            c.auto_renew ? 'reconduction tacite' : 'pas de reconduction automatique',
            c.notice_days ? `préavis ${c.notice_days} j` : null,
          ].filter(Boolean).join(' · '),
          href: link(`/contacts/${c.id}`),
        }
      }),
    })
  }
  if (d.quotes.length) {
    sections.push({
      title: `✉️ Devis sans réponse (${d.quotes.length})`,
      color: '#0ea5e9',
      rows: d.quotes.map((q) => ({
        main: `${q.number} — ${who(q)}`,
        sub: `${money(q.total_ttc)} TTC · envoyé le ${shortDate(q.sent_at)} (il y a ${Math.floor((Date.now() - new Date(q.sent_at)) / 86400000)} jours)`,
        href: link(`/devis/${q.id}`),
      })),
    })
  }

  const dateLabel = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00Z`))
  const total = d.overdue.length + d.today.length
  const subject = total
    ? `${total} relance${total > 1 ? 's' : ''} à faire aujourd'hui${d.contracts.length || d.quotes.length ? ' + alertes' : ''}`
    : `Vos alertes du ${dateLabel}`
  const firstName = user.name.split(' ')[0]

  const text = [
    `Bonjour ${firstName},`,
    '',
    sections.length ? `Voici votre récapitulatif du ${dateLabel} :` : "Rien à signaler aujourd'hui. Bonne journée !",
    '',
    ...sections.flatMap((s) => [s.title.replace(/^\S+ /, ''), ...s.rows.map((r) => `  • ${r.main}\n    ${r.sub}\n    ${r.href}`), '']),
    `Ouvrir l'application : ${appUrl}`,
    'Pour ne plus recevoir ce récapitulatif : Mon compte → Notifications.',
  ].join('\n')

  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:${escapeHtml(settings.accent_color || '#4f46e5')};padding:20px 24px;color:#ffffff">
<div style="font-size:12px;opacity:.85;text-transform:uppercase;letter-spacing:.06em">${escapeHtml(settings.company_name || 'Gestionnaire Clients')}</div>
<div style="font-size:20px;font-weight:600;margin-top:4px">Bonjour ${escapeHtml(firstName)} 👋</div>
<div style="font-size:14px;opacity:.9;margin-top:2px">Récapitulatif du ${escapeHtml(dateLabel)}</div>
</td></tr>
<tr><td style="padding:8px 24px 24px">
${sections.length ? '' : `<p style="font-size:15px;color:#475569;margin:20px 0">Rien à signaler aujourd'hui. Bonne journée !</p>`}
${sections
  .map(
    (s) => `<h2 style="font-size:15px;margin:22px 0 8px;color:${s.color}">${escapeHtml(s.title)}</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px">
${s.rows
  .map(
    (r, i) => `<tr><td style="padding:11px 14px;${i ? 'border-top:1px solid #f1f5f9;' : ''}">
<a href="${escapeHtml(r.href)}" style="color:#0f172a;text-decoration:none;font-weight:600;font-size:14px">${escapeHtml(r.main)}</a>
<div style="color:#64748b;font-size:13px;margin-top:2px">${escapeHtml(r.sub)}</div></td></tr>`,
  )
  .join('')}
</table>`,
  )
  .join('')}
<p style="margin:26px 0 0"><a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600">Ouvrir l'application</a></p>
</td></tr>
<tr><td style="padding:14px 24px;background:#f8fafc;color:#94a3b8;font-size:12px">Pour ne plus recevoir ce récapitulatif : Mon compte → Notifications.</td></tr>
</table></td></tr></table></body></html>`

  return { subject, text, html, empty: !sections.length }
}

/** Résumé court pour une notification sur le téléphone */
export function buildDigestPush(d) {
  const relances = d.overdue.length + d.today.length
  const parts = [
    d.overdue.length && `${d.overdue.length} en retard`,
    d.today.length && `${d.today.length} aujourd'hui`,
    d.contracts.length && `${d.contracts.length} contrat${d.contracts.length > 1 ? 's' : ''} à renouveler`,
    d.quotes.length && `${d.quotes.length} devis sans réponse`,
  ].filter(Boolean)
  return {
    title: relances ? `☀️ ${relances} relance${relances > 1 ? 's' : ''} à faire aujourd'hui` : '☀️ Vos alertes du jour',
    body: parts.join(' · ') || "Rien à signaler aujourd'hui",
    url: relances ? '/relances' : '/',
    tag: 'recapitulatif',
  }
}

/** Canaux réellement utilisables pour un utilisateur (selon ses choix et la configuration) */
async function channelsFor(user) {
  const email = Boolean(user.digest_enabled) && isMailConfigured()
  const push = Boolean(user.digest_push) && (await PushModel.countForUser(user.id)) > 0
  return { email, push }
}

/** Envoie le récapitulatif d'un utilisateur sur ses canaux. Renvoie { sent, failed, channels } */
async function deliver(user, mine, digest, { prefix = '' } = {}) {
  const { email, push } = await channelsFor(user)
  let sent = 0
  let failed = 0
  const channels = []
  if (email) {
    const mail = buildDigestEmail(user, mine, digest)
    try {
      await sendMail({ to: user.email, subject: `${prefix}${mail.subject}`, text: mail.text, html: mail.html })
      sent++
      channels.push('email')
    } catch (err) {
      failed++
      console.error(`[alertes] email à ${user.email} impossible : ${err.message}`)
    }
  }
  if (push) {
    const n = buildDigestPush(mine)
    if (await notifyUsers([user.id], { ...n, title: `${prefix}${n.title}` })) {
      sent++
      channels.push('notification')
    } else failed++
  }
  return { sent, failed, channels }
}

/**
 * Envoi quotidien. Réserve d'abord la journée en base (un seul envoi même avec plusieurs processus),
 * puis envoie à chaque utilisateur sur les canaux qu'il a choisis (email, notification, les deux)
 * et marque les contrats / devis signalés.
 */
export async function runDailyDigest({ now = new Date(), log = console } = {}) {
  const recipients = await UserModel.digestRecipients()
  const reachable = []
  for (const u of recipients) {
    const c = await channelsFor(u)
    if (c.email || c.push) reachable.push(u)
  }
  if (!reachable.length) return { skipped: 'aucun_destinataire' } // ni email configuré, ni appareil abonné

  const day = today(now)
  const previous = (await queryOne('SELECT last_digest_on FROM settings WHERE id = 1'))?.last_digest_on ?? null
  const claim = await query(
    'UPDATE settings SET last_digest_on = ? WHERE id = 1 AND alerts_enabled = 1 AND (last_digest_on IS NULL OR last_digest_on < ?)',
    [day, day],
  )
  if (!claim.affectedRows) return { skipped: 'deja_envoye_ou_desactive' }

  const digest = await collectDigest({ now, onlyNew: true })
  let sent = 0
  let failed = 0
  for (const user of reachable) {
    const mine = digestFor(digest, user.id)
    if (isEmpty(mine)) continue
    const r = await deliver(user, mine, digest)
    sent += r.sent
    failed += r.failed
  }

  if (failed && !sent) {
    // Tout a échoué (SMTP en panne ?) : on libère la journée pour réessayer au prochain passage
    await query('UPDATE settings SET last_digest_on = ? WHERE id = 1', [previous])
    return { sent, failed, retry: true }
  }
  const marks = [
    ...digest.contracts.map((c) => ['contract', c.id, c.contract_end]),
    ...digest.quotes.map((q) => ['quote', q.id, sentAtKey(q.sent_at)]),
  ]
  for (const m of marks) await query('INSERT IGNORE INTO alerts_sent (kind, ref_id, ref_key) VALUES (?, ?, ?)', m)
  if (sent) log.info(`[alertes] récapitulatif envoyé (${sent} envoi(s))`)
  return { sent, failed, contracts: digest.contracts.length, quotes: digest.quotes.length }
}

/** Aperçu : envoie immédiatement à l'utilisateur connecté ce qu'il recevrait, sur ses canaux (sans rien marquer) */
export async function sendDigestPreview(userId) {
  const user = await queryOne('SELECT id, email, name, digest_enabled, digest_push FROM users WHERE id = ?', [userId])
  const { email, push } = await channelsFor(user)
  if (!email && !push) {
    const reasons = []
    if (!user.digest_enabled && !user.digest_push) reasons.push('choisissez « Email » ou « Notification » dans Mon compte')
    if (user.digest_enabled && !isMailConfigured()) reasons.push("l'envoi d'emails n'est pas configuré (SMTP)")
    if (user.digest_push) reasons.push("aucun appareil n'est abonné aux notifications (Mon compte → Notifications sur cet appareil)")
    const error = new Error(`Aucun canal disponible : ${reasons.join(' ; ')}`)
    error.status = 400
    throw error
  }
  const digest = await collectDigest({ onlyNew: false })
  const mine = digestFor(digest, user.id)
  const r = await deliver(user, mine, digest, { prefix: '[Aperçu] ' })
  if (!r.sent) throw new Error("L'aperçu n'a pas pu être envoyé")
  return { channels: r.channels, overdue: mine.overdue.length, today: mine.today.length, contracts: mine.contracts.length, quotes: mine.quotes.length }
}

const localHour = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: APP_TIMEZONE, hour: '2-digit', hourCycle: 'h23' }).format(now))

/** Vérifie toutes les 10 minutes s'il est l'heure d'envoyer le récapitulatif du jour */
export function scheduleAlerts(log = console) {
  if (process.env.ALERTS_DISABLED === 'true') return null
  const tick = async () => {
    try {
      const settings = await SettingsModel.get()
      if (!settings?.alerts_enabled || localHour(new Date()) < settings.alert_hour) return
      if (settings.last_digest_on === today()) return
      await runDailyDigest({ log })
    } catch (err) {
      log.error(`[alertes] ${err.message}`)
    }
  }
  const first = setTimeout(tick, 30_000)
  const timer = setInterval(tick, 10 * 60_000)
  first.unref()
  timer.unref()
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}
