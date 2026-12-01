import { HttpError } from '../middlewares/errorHandler.js'
import { generateToken, sha256 } from '../utils/crypto.js'
import { appUrl } from '../config/security.js'
import { query, queryOne } from '../config/db.js'
import { PushModel, validateSubscription, vapidKeys, notifyUsers } from '../services/pushService.js'
import { buildCalendar } from '../services/calendarService.js'

const calendarUrl = (token) => `${appUrl}/api/calendar/${token}.ics`
const TOKEN = /^[A-Za-z0-9_-]{20,100}$/

export const notificationController = {
  // ---- Notifications push ----
  async pushStatus(req, res) {
    const { publicKey } = await vapidKeys()
    res.json({ publicKey, devices: await PushModel.countForUser(req.user.id) })
  },

  async subscribe(req, res) {
    const sub = validateSubscription(req.body.subscription)
    if (!sub) throw new HttpError(400, 'Abonnement aux notifications invalide')
    const device = String(req.get('user-agent') ?? '').slice(0, 120) || null
    await PushModel.save(req.user.id, sub, device)
    res.status(201).json({ devices: await PushModel.countForUser(req.user.id) })
  },

  async unsubscribe(req, res) {
    if (typeof req.body.endpoint !== 'string') throw new HttpError(400, 'Appareil inconnu')
    await PushModel.remove(req.user.id, req.body.endpoint)
    res.json({ devices: await PushModel.countForUser(req.user.id) })
  },

  async testPush(req, res) {
    const sent = await notifyUsers([req.user.id], {
      title: 'Notifications activées ✅',
      body: 'Vous serez prévenu à l’heure de chaque relance.',
      url: '/relances',
      tag: 'test',
    })
    if (!sent) throw new HttpError(400, 'Aucun appareil n’a pu être notifié : réactivez les notifications sur cet appareil')
    res.json({ sent })
  },

  // ---- Agenda (Google Agenda, Apple, Outlook) ----
  async calendarStatus(req, res) {
    const row = await queryOne('SELECT calendar_token_hash IS NOT NULL AS enabled FROM users WHERE id = ?', [req.user.id])
    res.json({ enabled: Boolean(row?.enabled) })
  },

  /** Crée (ou remplace) le lien secret. L'ancien lien cesse immédiatement de fonctionner. */
  async calendarCreate(req, res) {
    const { token, hash } = generateToken()
    await query('UPDATE users SET calendar_token_hash = ? WHERE id = ?', [hash, req.user.id])
    res.status(201).json({ enabled: true, url: calendarUrl(token) })
  },

  async calendarRevoke(req, res) {
    await query('UPDATE users SET calendar_token_hash = NULL WHERE id = ?', [req.user.id])
    res.json({ enabled: false })
  },

  /** Lecture publique par l'agenda (pas de session) : le jeton secret fait office de clé */
  async calendarFeed(req, res) {
    const token = String(req.params.token ?? '').replace(/\.ics$/, '')
    if (!TOKEN.test(token)) throw new HttpError(404, 'Agenda introuvable')
    const user = await queryOne('SELECT id, name, is_active FROM users WHERE calendar_token_hash = ?', [sha256(token)])
    if (!user || !user.is_active) throw new HttpError(404, 'Agenda introuvable')
    res.set({
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="relances.ics"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    })
    res.send(await buildCalendar(user))
  },
}
