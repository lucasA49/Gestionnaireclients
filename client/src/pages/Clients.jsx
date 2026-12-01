import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Users, Building2, Repeat, CalendarClock } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Input } from '../components/ui/Form.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import DataTable from '../components/DataTable.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { ClientStatusBadge, ContractEndBadge, FollowUpBadge } from '../features/contacts/badges.jsx'
import ContactFormModal from '../features/contacts/ContactFormModal.jsx'
import ImportModal from '../features/contacts/ImportModal.jsx'
import { OwnerFilter, ImportExportMenu, TagFilter } from '../features/contacts/ListTools.jsx'
import { TagList } from '../features/tags/TagBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { contactService } from '../services/index.js'
import { CONTRACT_TYPES, BILLING, COMPANY_TYPES } from '../lib/constants.js'
import { money, moneyShort, fullName, daysFromToday } from '../lib/format.js'

const monthly = (c) =>
  ({ mensuel: 1, trimestriel: 1 / 3, annuel: 1 / 12 })[c.billing_frequency] * (c.contract_amount || 0) || 0

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex flex-col gap-2 px-3 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-5 sm:py-4">
      <div className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-100 sm:flex">
        <Icon className="size-4 text-slate-500" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">{label}</p>
        <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums sm:mt-0 sm:text-lg">{value}</p>
      </div>
    </div>
  )
}

export default function Clients() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [params, setParams] = useSearchParams()
  const [owner, setOwner] = useState('')
  const [tag, setTag] = useState('')
  const [showForm, setShowForm] = useState(params.get('new') === '1')
  const [showImport, setShowImport] = useState(false)
  const { data, loading, error, reload } = useFetch(() => contactService.list({ kind: 'client', owner, tag }), [owner, tag])

  useEffect(() => {
    if (params.get('new') === '1') {
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const clients = useMemo(() => data ?? [], [data])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return clients.filter(
      (c) =>
        (!status || c.client_status === status) &&
        (!q || [c.first_name, c.last_name, c.company, c.email, c.sector].some((v) => v?.toLowerCase().includes(q))),
    )
  }, [clients, search, status])

  const active = clients.filter((c) => c.client_status === 'actif')
  const mrr = active.reduce((s, c) => s + monthly(c), 0)
  const expiring = active.filter((c) => c.contract_end && daysFromToday(c.contract_end) <= 60).length
  const count = (s) => clients.filter((c) => c.client_status === s).length

  const columns = [
    {
      key: 'name',
      header: 'Client',
      render: (c) => (
        <div className="flex items-center gap-3">
          <Avatar contact={c} size="sm" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate font-medium text-slate-900">
              {c.company || fullName(c)}
            </p>
            <p className="truncate text-xs text-slate-500">{c.company ? fullName(c) : c.email}</p>
            <TagList tags={c.tags} max={2} className="mt-1 flex flex-wrap gap-1" />
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Entreprise',
      hideBelow: 'xl',
      render: (c) => (
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <Building2 className="size-3.5 text-slate-400" />
          {COMPANY_TYPES[c.company_type] ?? '—'}
        </span>
      ),
    },
    {
      key: 'contract',
      header: 'Contrat',
      hideBelow: 'md',
      render: (c) => <span className="text-slate-700">{CONTRACT_TYPES[c.contract_type] ?? <span className="text-slate-300">—</span>}</span>,
    },
    {
      key: 'amount',
      header: 'Montant HT',
      hideBelow: 'sm',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (c) =>
        c.contract_amount ? (
          <div>
            <p className="font-medium text-slate-900 tabular-nums">{money(c.contract_amount)}</p>
            <p className="text-xs text-slate-500">{BILLING[c.billing_frequency] ?? ''}</p>
          </div>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    { key: 'end', header: 'Fin de contrat', hideBelow: 'lg', render: (c) => <ContractEndBadge value={c.contract_end} autoRenew={c.auto_renew} /> },
    { key: 'status', header: 'Statut', render: (c) => <ClientStatusBadge status={c.client_status} /> },
    { key: 'next', header: 'Prochain suivi', hideBelow: 'xl', render: (c) => <FollowUpBadge value={c.next_follow_up_at} compact /> },
  ]

  return (
    <>
      <PageHeader
        title="Clients"
        description="Portefeuille clients, contrats et échéances"
        actions={
          <>
            <ImportExportMenu kind="client" rows={filtered} onImport={() => setShowImport(true)} />
            <Button variant="primary" icon={Plus} onClick={() => setShowForm(true)}>
              Nouveau client
            </Button>
          </>
        }
      />

      {!loading && !error && (
        <Card className="mb-6 grid grid-cols-3 divide-x divide-slate-100">
          <Stat icon={Users} label="Clients actifs" value={active.length} />
          <Stat icon={Repeat} label="Revenu récurrent mensuel" value={moneyShort(mrr)} />
          <Stat icon={CalendarClock} label="Échéances sous 60 jours" value={expiring} />
        </Card>
      )}

      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'Tous', count: clients.length },
            { value: 'actif', label: 'Actifs', count: count('actif') },
            { value: 'en_pause', label: 'En pause', count: count('en_pause') },
            { value: 'resilie', label: 'Résiliés', count: count('resilie') },
          ]}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <OwnerFilter value={owner} onChange={setOwner} className="min-w-0 sm:w-44" />
          <TagFilter value={tag} onChange={setTag} onTagsChanged={reload} className="min-w-0 sm:w-52" />
          <div className="col-span-2 min-w-0 sm:w-60">
            <Input icon={Search} placeholder="Rechercher un client…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card className="overflow-hidden">
          <DataTable
            columns={columns}
            rows={filtered}
            rowLink={(c) => `/contacts/${c.id}`}
            mobileCard={(c) => (
              <div className="flex gap-3">
                <Avatar contact={c} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-medium text-slate-900">{c.company || fullName(c)}</p>
                    {c.contract_amount ? (
                      <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
                        {moneyShort(c.contract_amount)}
                        {c.billing_frequency && c.billing_frequency !== 'ponctuel' && <span className="text-xs font-normal text-slate-400"> /{BILLING[c.billing_frequency].slice(0, 4).toLowerCase()}.</span>}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {[c.company ? fullName(c) : null, CONTRACT_TYPES[c.contract_type]].filter(Boolean).join(' · ') || '—'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ClientStatusBadge status={c.client_status} />
                    {c.contract_end && <ContractEndBadge value={c.contract_end} autoRenew={c.auto_renew} />}
                    <TagList tags={c.tags} max={2} />
                  </div>
                </div>
              </div>
            )}
            empty={
              <EmptyState
                icon={Users}
                title={clients.length ? 'Aucun résultat' : 'Aucun client pour le moment'}
                description={clients.length ? 'Modifiez vos filtres.' : 'Créez un client directement, ou convertissez un prospect gagné depuis sa fiche.'}
                action={!clients.length && <Button variant="primary" icon={Plus} onClick={() => setShowForm(true)}>Ajouter un client</Button>}
              />
            }
          />
        </Card>
      )}

      <ContactFormModal open={showForm} onClose={() => setShowForm(false)} kind="client" onSaved={reload} />
      <ImportModal open={showImport} onClose={() => setShowImport(false)} kind="client" onImported={reload} />
    </>
  )
}
