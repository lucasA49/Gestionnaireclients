import webpush from 'web-push'
import { query, queryOne } from '../config/db.js'
import { newId } from '../utils/sql.js'
import { sha256 } from '../utils/crypto.js'
import { appUrl } from '../config/security.js'
import { fullName } from '../utils/format.js'
import { APP_TIMEZONE } from '../utils/dates.js'

// ---------------------------------------------------------------
//  Notifications push (rappels de relance sur le téléphone / l'ordinateur).
//  - Clés VAPID générées automatiquement au premier usage et gardées en base
//    (ou fournies par VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).
//  - Le contenu est chiffré de bout en bout jusqu'au navigateur (norme Web Push).
//  - iPhone : fonctionne uniquement quand l'application est installée sur l'écran d'accueil (iOS 16.4+).
// ---------------------------------------------------------------

let keys = null

export async function vapidKeys() {
  if (keys) return keys
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY }
  } else {
    const row = await queryOne("SELECT value FROM app_keys WHERE name = 'vapid'")
    if (row) keys = JSON.parse(row.value)
    else {
      const generated = webpush.generateVAPIDKeys()
      // INSERT IGNORE : si deux processus génèrent en même temps, on relit celle qui a gagné
      await query("INSERT IGNORE INTO app_keys (name, value) VALUES ('vapid', ?)", [JSON.stringify(generated)])
      keys = JSON.parse((await queryOne("SELECT value FROM app_keys WHERE name = 'vapid'")).value)
    }
  }
  return keys
}

// Le « sujet » VAPID identifie l'expéditeur auprès des services push (Google, Apple, Mozilla)
const subject = () => (appUrl.startsWith('https://') ? appUrl : 'mailto:notifications@localhost.invalid')

const ALLOWED_PUSH_HOSTS = /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|push\.apple\.com|windows\.com|notify\.windows\.com)$/i

/** Vérifie un abonnement envoyé par le navigateur (anti-SSRF : uniquement des services push connus, en https) */
export function validateSubscription(sub) {
  const endpoint = sub?.endpoint
  const p256dh = sub?.keys?.p256dh
  const auth = sub?.keys?.auth
  if (typeof endpoint !== 'string' || endpoint.length > 2000 || typeof p256dh !== 'string' || typeof auth !== 'string') return null
  if (p256dh.length > 200 || auth.length > 100 || !/^[A-Za-z0-9_-]+=*$/.test(p256dh) || !/^[A-Za-z0-9_-]+=*$/.test(auth)) return null
  let url
  try {
    url = new URL(endpoint)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !ALLOWED_PUSH_HOSTS.test(url.hostname)) return null
  return { endpoint, p256dh, auth }
}

export const PushModel = {
  async save(userId, { endpoint, p256dh, auth }, device) {
    const hash = sha256(endpoint)
    // Un appareil réabonné (ou passé à un autre compte) remplace l'ancien abonnement
    await query(
      `INSERT INTO push_subscriptions (id, user_id, endpoint_hash, endpoint, p256dh, auth, device)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE user_id = ?, p256dh = ?, auth = ?, device = ?`,
      [newId(), userId, hash, endpoint, p256dh, auth, device, userId, p256dh, auth, device],
    )
  },
  async remove(userId, endpoint) {
    return (await query('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint_hash = ?', [userId, sha256(endpoint)])).affectedRows > 0
  },
  async countForUser(userId) {
    return Number((await queryOne('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?', [userId])).n)
  },
  async forUsers(userIds) {
    if (!userIds.length) return []
    return query(`SELECT * FROM push_subscriptions WHERE user_id IN (${userIds.map(() => '?').join(', ')})`, userIds)
  },
}

// Fonction d'envoi (remplaçable dans les tests)
let sender = (subscription, payload, options) => webpush.sendNotification(subscription, payload, options)
export const setPushSender = (fn) => (sender = fn)

/** Envoie une notification à tous les appareils des utilisateurs donnés. Renvoie le nombre d'envois réussis. */
export async function notifyUsers(userIds, { title, body, url = '/', tag }) {
  const subs = await PushModel.forUsers([...new Set(userIds)])
  if (!subs.length) return 0
  const { publicKey, privateKey } = await vapidKeys()
  const payload = JSON.stringify({ title, body, url, tag })
  let sent = 0
  for (const s of subs) {
    try {
      await sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails: { subject: subject(), publicKey, privateKey },
        TTL: 3600,
        urgency: 'normal',
      })
      sent++
      await query('UPDATE push_subscriptions SET last_success_at = NOW(3) WHERE id = ?', [s.id])
    } catch (err) {
      // 404 / 410 : l'abonnement n'existe plus (appli désinstallée, permission retirée) -> on l'oublie
      if (err.statusCode === 404 || err.statusCode === 410) await query('DELETE FROM push_subscriptions WHERE id = ?', [s.id])
      else console.error(`[push] envoi impossible (${err.statusCode ?? err.message})`)
    }
  }
  return sent
}

const hhmm = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: APP_TIMEZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(d))

/**
 * Rappels de relance : à l'heure prévue, notification au responsable du contact
 * (contact non attribué : à tous les administrateurs). Une seule fois par relance planifiée.
 */
export async function sendDueFollowUpReminders({ now = new Date(), windowMinutes = 30 } = {}) {
  const due = await query(
    `SELECT c.id, c.owner_id, c.first_name, c.last_name, c.company, c.next_follow_up_at, c.next_follow_up_note
     FROM contacts c
     WHERE c.next_follow_up_at > ? AND c.next_follow_up_at <= ?
       AND (c.kind = 'client' OR c.pipeline_stage <> 'perdu')
       AND NOT EXISTS (SELECT 1 FROM alerts_sent a WHERE a.kind = 'push_followup' AND a.ref_id = c.id
                       AND a.ref_key = DATE_FORMAT(c.next_follow_up_at, '%Y-%m-%dT%H:%i'))
     ORDER BY c.next_follow_up_at, c.id`,
    [new Date(now.getTime() - windowMinutes * 60000), now],
  )
  if (!due.length) return 0
  const admins = (await query("SELECT id FROM users WHERE role = 'admin' AND is_active = 1")).map((u) => u.id)
  let sent = 0
  for (const c of due) {
    // Marqué AVANT l'envoi : jamais de doublon, même si deux processus tournent
    const key = new Date(c.next_follow_up_at).toISOString().slice(0, 16)
    const mark = await query("INSERT IGNORE INTO alerts_sent (kind, ref_id, ref_key) VALUES ('push_followup', ?, ?)", [c.id, key])
    if (!mark.affectedRows) continue
    sent += await notifyUsers(c.owner_id ? [c.owner_id] : admins, {
      title: `Relance : ${[fullName(c), c.company].filter(Boolean).join(' · ')}`,
      body: [hhmm(c.next_follow_up_at), c.next_follow_up_note].filter(Boolean).join(' — ') || 'C’est le moment de relancer',
      url: `/contacts/${c.id}`,
      tag: `relance-${c.id}`,
    })
  }
  return sent
}

/** Vérifie chaque minute les relances arrivées à échéance */
export function schedulePushReminders(log = console) {
  if (process.env.ALERTS_DISABLED === 'true') return null
  const timer = setInterval(() => {
    sendDueFollowUpReminders().catch((err) => log.error(`[push] ${err.message}`))
  }, 60_000)
  timer.unref()
  return () => clearInterval(timer)
}
