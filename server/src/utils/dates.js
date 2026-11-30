// ---------------------------------------------------------------
//  Dates « calendaires » dans le fuseau de l'entreprise (Europe/Paris par défaut).
//  Les DATETIME sont stockés en UTC ; mais « aujourd'hui », « en retard »,
//  la date d'un devis ou l'année en cours dépendent du fuseau local :
//  entre 0 h et 1 h (2 h en été) à Paris, il est encore « hier » en UTC.
// ---------------------------------------------------------------

export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Europe/Paris'

const ymd = (date, timeZone = APP_TIMEZONE) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date) // AAAA-MM-JJ

/** Date du jour dans le fuseau de l'entreprise : 'AAAA-MM-JJ' */
export const today = (now = new Date()) => ymd(now)

/** Année en cours dans le fuseau de l'entreprise */
export const currentYear = (now = new Date()) => Number(today(now).slice(0, 4))

/** Ajoute des jours à une date 'AAAA-MM-JJ' (calcul sur le calendrier, sans fuseau) */
export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

// Décalage (ms) du fuseau à un instant donné, ex. +3 600 000 pour Paris en hiver
function offsetAt(instant, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(instant)
      .map((p) => [p.type, Number(p.value)]),
  )
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/** Instant (UTC) correspondant à minuit, heure locale, du jour 'AAAA-MM-JJ' (gère l'heure d'été) */
export function startOfDay(isoDate, timeZone = APP_TIMEZONE) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d)
  let instant = new Date(guess - offsetAt(new Date(guess), timeZone))
  instant = new Date(guess - offsetAt(instant, timeZone)) // 2e passe : changement d'heure le jour même
  return instant
}
