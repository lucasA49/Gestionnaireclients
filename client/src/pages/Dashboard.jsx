import PageHeader from '../components/PageHeader.jsx'

const stats = [
  { label: 'Clients actifs', value: '—' },
  { label: 'Prospects', value: '—' },
  { label: 'Relances à faire', value: '—' },
]

export default function Dashboard() {
  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue d'ensemble de votre portefeuille clients" />
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>
    </>
  )
}
