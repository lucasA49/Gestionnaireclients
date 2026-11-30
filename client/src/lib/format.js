const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eurShort = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

export const money = (n) => eur.format(Number(n) || 0)
export const moneyShort = (n) => eurShort.format(Number(n) || 0)

// 'YYYY-MM-DD' (DATE) ou ISO (TIMESTAMPTZ) -> Date locale
export function toDate(v) {
  if (!v) return null
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v)
}

export const date = (v, opts = { day: '2-digit', month: 'short', year: 'numeric' }) =>
  v ? toDate(v).toLocaleDateString('fr-FR', opts) : '—'

export const dateTime = (v) =>
  v
    ? toDate(v).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—'

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

// Nombre de jours calendaires entre aujourd'hui et la date (négatif = passé)
export function daysFromToday(v) {
  if (!v) return null
  return Math.round((startOfDay(toDate(v)) - startOfDay(new Date())) / 86400000)
}

export function relativeDay(v) {
  const d = daysFromToday(v)
  if (d === null) return ''
  if (d === 0) return "Aujourd'hui"
  if (d === 1) return 'Demain'
  if (d === -1) return 'Hier'
  if (d > 1) return d < 30 ? `Dans ${d} jours` : `Dans ${Math.round(d / 30)} mois`
  return -d < 30 ? `Il y a ${-d} jours` : `Il y a ${Math.round(-d / 30)} mois`
}

// Pour les <input type="datetime-local">
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null)

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const fullName = (c) => [c?.first_name, c?.last_name].filter(Boolean).join(' ')
export const initials = (c) => `${c?.first_name?.[0] ?? ''}${c?.last_name?.[0] ?? ''}`.toUpperCase()
