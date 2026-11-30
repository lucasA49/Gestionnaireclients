import { useParams, Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { clientService } from '../services/clientService.js'

export default function ClientDetail() {
  const { id } = useParams()
  const { data: client, loading, error } = useFetch(() => clientService.getById(id), [id])
  const { data: interactions } = useFetch(() => clientService.getInteractions(id), [id])

  if (loading) return <p className="text-slate-400">Chargement…</p>
  if (error) return <p className="text-rose-600">{error.message}</p>

  return (
    <>
      <Link to="/clients" className="text-sm text-slate-500 hover:underline">← Retour aux clients</Link>
      <PageHeader title={`${client.first_name} ${client.last_name}`} subtitle={client.company}>
        <StatusBadge status={client.status} />
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Coordonnées</h2>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-slate-500">Email</dt><dd>{client.email ?? '—'}</dd></div>
            <div><dt className="text-slate-500">Téléphone</dt><dd>{client.phone ?? '—'}</dd></div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-3 font-semibold">Historique de suivi</h2>
          {interactions?.length ? (
            <ul className="space-y-3">
              {interactions.map((i) => (
                <li key={i.id} className="border-l-2 border-brand-500 pl-3 text-sm">
                  <p className="font-medium">{i.type} — {new Date(i.occurred_at).toLocaleDateString('fr-FR')}</p>
                  <p className="text-slate-600">{i.notes}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">Aucune interaction enregistrée</p>
          )}
        </section>
      </div>
    </>
  )
}
