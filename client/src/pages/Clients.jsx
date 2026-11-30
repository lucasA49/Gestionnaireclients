import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { clientService } from '../services/clientService.js'

export default function Clients() {
  const { data: clients, loading, error } = useFetch(() => clientService.getAll(), [])

  return (
    <>
      <PageHeader title="Clients" subtitle="Liste de tous vos clients et prospects">
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          + Nouveau client
        </button>
      </PageHeader>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Nom</th>
              <th className="px-4 py-3">Entreprise</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr><td colSpan="4" className="px-4 py-6 text-center text-slate-400">Chargement…</td></tr>
            )}
            {error && (
              <tr><td colSpan="4" className="px-4 py-6 text-center text-rose-600">Impossible de charger les clients ({error.message})</td></tr>
            )}
            {clients?.length === 0 && (
              <tr><td colSpan="4" className="px-4 py-6 text-center text-slate-400">Aucun client pour le moment</td></tr>
            )}
            {clients?.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">
                  <Link to={`/clients/${c.id}`} className="text-brand-600 hover:underline">
                    {c.first_name} {c.last_name}
                  </Link>
                </td>
                <td className="px-4 py-3">{c.company ?? '—'}</td>
                <td className="px-4 py-3">{c.email ?? '—'}</td>
                <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
