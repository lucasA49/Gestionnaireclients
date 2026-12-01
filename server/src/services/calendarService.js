import { query } from '../config/db.js'
import { appUrl } from '../config/security.js'
import { today, addDays } from '../utils/dates.js'
import { fullName } from '../utils/format.js'
import { CONTRACT_TYPE_LABELS } from '../config/labels.js'

// ---------------------------------------------------------------
//  Agenda au format iCalendar (.ics), lu par Google Agenda, Apple Calendrier, Outlook…
//  L'agenda s'abonne à une adresse secrète propre à chaque utilisateur.
//  Contenu volontairement minimal : nom du contact, entreprise, objet de la relance, lien vers la fiche.
// ---------------------------------------------------------------

// Échappement des textes (RFC 5545 §3.3.11)
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const day = (iso) => String(iso).slice(0, 10).replace(/-/g, '')

// Lignes de 75 octets maximum (RFC 5545 §3.1), coupées sans casser un caractère accentué
function fold(line) {
  const out = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  out.push(current)
  return out.join('\r\n ')
}

/** Agenda d'un utilisateur : ses relances + celles des contacts non attribués, et les fins de contrat */
export async function buildCalendar(user, { now = new Date() } = {}) {
  const from = new Date(now.getTime() - 30 * 86400000)
  const to = new Date(now.getTime() + 365 * 86400000)
  const mine = '(c.owner_id = ? OR c.owner_id IS NULL)'

  const followUps = await query(
    `SELECT c.id, c.first_name, c.last_name, c.company, c.phone, c.next_follow_up_at, c.next_follow_up_note, c.updated_at
     FROM contacts c
     WHERE c.next_follow_up_at BETWEEN ? AND ? AND (c.kind = 'client' OR c.pipeline_stage <> 'perdu') AND ${mine}
     ORDER BY c.next_follow_up_at, c.id`,
    [from, to, user.id],
  )
  const contracts = await query(
    `SELECT c.id, c.first_name, c.last_name, c.company, c.contract_type, c.contract_end, c.auto_renew, c.updated_at
     FROM contacts c
     WHERE c.kind = 'client' AND c.client_status <> 'resilie' AND c.contract_end BETWEEN ? AND ? AND ${mine}
     ORDER BY c.contract_end, c.id`,
    [addDays(today(now), -30), addDays(today(now), 365), user.id],
  )

  const host = new URL(appUrl).host
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gestionnaire Clients//Relances//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`Relances — ${user.name}`)}`,
    'X-WR-TIMEZONE:Europe/Paris',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  for (const c of followUps) {
    const who = [fullName(c), c.company].filter(Boolean).join(' · ')
    lines.push(
      'BEGIN:VEVENT',
      `UID:relance-${c.id}@${host}`, // un seul évènement par contact : il se déplace quand la relance est replanifiée
      `DTSTAMP:${stamp(c.updated_at)}`,
      `DTSTART:${stamp(c.next_follow_up_at)}`,
      'DURATION:PT30M',
      `SUMMARY:${esc(`Relance : ${who}`)}`,
      `DESCRIPTION:${esc([c.next_follow_up_note, c.phone ? `Tél. ${c.phone}` : null, `${appUrl}/contacts/${c.id}`].filter(Boolean).join('\n'))}`,
      `URL:${appUrl}/contacts/${c.id}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(`Relance : ${who}`)}`,
      'TRIGGER:-PT10M',
      'END:VALARM',
      'END:VEVENT',
    )
  }
  for (const c of contracts) {
    const who = c.company || fullName(c)
    lines.push(
      'BEGIN:VEVENT',
      `UID:contrat-${c.id}-${day(c.contract_end)}@${host}`,
      `DTSTAMP:${stamp(c.updated_at)}`,
      `DTSTART;VALUE=DATE:${day(c.contract_end)}`,
      `SUMMARY:${esc(`Fin de contrat : ${who}`)}`,
      `DESCRIPTION:${esc([CONTRACT_TYPE_LABELS[c.contract_type], c.auto_renew ? 'Reconduction tacite' : 'Pas de reconduction automatique', `${appUrl}/contacts/${c.id}`].filter(Boolean).join('\n'))}`,
      `URL:${appUrl}/contacts/${c.id}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
