// Doit rester aligné avec l'ENUM client_status côté PostgreSQL (server/db/schema.sql)
const styles = {
  prospect: 'bg-amber-100 text-amber-800',
  actif: 'bg-emerald-100 text-emerald-800',
  inactif: 'bg-slate-200 text-slate-700',
  perdu: 'bg-rose-100 text-rose-800',
}

export default function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? styles.inactif}`}>
      {status}
    </span>
  )
}
