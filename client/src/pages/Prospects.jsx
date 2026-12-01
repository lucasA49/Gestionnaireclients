import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, LayoutList, Kanban, Target, Building2 } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Input, Select } from '../components/ui/Form.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import DataTable from '../components/DataTable.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { StageBadge, TemperatureBadge, FollowUpBadge, ChannelIcon } from '../features/contacts/badges.jsx'
import ProspectKanban from '../features/contacts/ProspectKanban.jsx'
import ContactFormModal from '../features/contacts/ContactFormModal.jsx'
import ImportModal from '../features/contacts/ImportModal.jsx'
import { OwnerFilter, ImportExportMenu, TagFilter } from '../features/contacts/ListTools.jsx'
import { TagList } from '../features/tags/TagBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { contactService } from '../services/index.js'
import { STAGES, COMPANY_TYPES, TEMPERATURES, toOptions } from '../lib/constants.js'
import { moneyShort, fullName, relativeDay } from '../lib/format.js'

export default function Prospects() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'kanban' ? 'kanban' : 'table'
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState('')
  const [temperature, setTemperature] = useState('')
  const [owner, setOwner] = useState('')
  const [tag, setTag] = useState('')
  const [showForm, setShowForm] = useState(params.get('new') === '1')
  const [showImport, setShowImport] = useState(false)
  const { data, loading, error, reload, setData } = useFetch(() => contactService.list({ kind: 'prospect', owner, tag }), [owner, tag])

  useEffect(() => {
    if (params.get('new') === '1') {
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data ?? []).filter(
      (p) =>
        (!q || [p.first_name, p.last_name, p.company, p.email, p.sector].some((v) => v?.toLowerCase().includes(q))) &&
        (!stage || p.pipeline_stage === stage) &&
        (!temperature || p.temperature === temperature),
    )
  }, [data, search, stage, temperature])

  const open = (data ?? []).filter((p) => p.pipeline_stage !== 'perdu')
  const totalValue = open.reduce((s, p) => s + (p.estimated_value || 0), 0)

  const columns = [
    {
      key: 'name',
      header: 'Prospect',
      render: (p) => (
        <div className="flex items-center gap-3">
          <Avatar contact={p} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{fullName(p)}</p>
            <p className="truncate text-xs text-slate-500">{p.job_title || p.email || '—'}</p>
            <TagList tags={p.tags} max={2} className="mt-1 flex flex-wrap gap-1" />
          </div>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Entreprise',
      hideBelow: 'md',
      render: (p) =>
        p.company ? (
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-slate-800">
              <Building2 className="size-3.5 shrink-0 text-slate-400" />
              {p.company}
            </p>
            <p className="truncate text-xs text-slate-500">{COMPANY_TYPES[p.company_type] ?? p.sector ?? ''}</p>
          </div>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    { key: 'stage', header: 'Étape', render: (p) => <StageBadge stage={p.pipeline_stage} /> },
    { key: 'temp', header: 'Température', hideBelow: 'lg', render: (p) => <TemperatureBadge value={p.temperature} /> },
    {
      key: 'value',
      header: 'Valeur',
      hideBelow: 'sm',
      headerClassName: 'text-right',
      className: 'text-right font-medium text-slate-900 tabular-nums',
      render: (p) => (p.estimated_value ? moneyShort(p.estimated_value) : <span className="text-slate-300">—</span>),
    },
    {
      key: 'last',
      header: 'Dernière relance',
      hideBelow: 'xl',
      render: (p) =>
        p.last_interaction_at ? (
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <ChannelIcon channel={p.last_interaction_channel} className="size-3.5 text-slate-400" />
            {relativeDay(p.last_interaction_at)}
          </span>
        ) : (
          <span className="text-xs text-slate-400">Jamais contacté</span>
        ),
    },
    { key: 'next', header: 'Prochaine relance', hideBelow: 'md', render: (p) => <FollowUpBadge value={p.next_follow_up_at} compact /> },
    { key: 'owner', header: 'Responsable', hideBelow: 'xl', render: (p) => <span className="text-xs text-slate-500">{p.owner_name ?? '—'}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Prospection"
        description={data ? `${open.length} prospect${open.length > 1 ? 's' : ''} en cours · ${moneyShort(totalValue)} de pipeline` : 'Suivez vos opportunités commerciales'}
        actions={
          <>
            <Segmented
              value={view}
              onChange={(v) => setParams(v === 'kanban' ? { view: 'kanban' } : {})}
              options={[
                { value: 'table', label: 'Liste', icon: LayoutList },
                { value: 'kanban', label: 'Pipeline', icon: Kanban },
              ]}
            />
            <ImportExportMenu kind="prospect" rows={filtered} onImport={() => setShowImport(true)} />
            <Button variant="primary" icon={Plus} onClick={() => setShowForm(true)}>
              Nouveau prospect
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-row">
        <div className="col-span-2 flex-1 sm:max-w-xs">
          <Input icon={Search} placeholder="Rechercher un nom, une entreprise…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {view === 'table' && (
          <div className="min-w-0 sm:w-44">
            <Select value={stage} onChange={(e) => setStage(e.target.value)} options={STAGES} placeholder="Étapes" />
          </div>
        )}
        <div className="min-w-0 sm:w-48">
          <Select value={temperature} onChange={(e) => setTemperature(e.target.value)} options={toOptions(TEMPERATURES)} placeholder="Températures" />
        </div>
        <OwnerFilter value={owner} onChange={setOwner} className="min-w-0 sm:w-44" />
        <TagFilter value={tag} onChange={setTag} onTagsChanged={reload} className={view === 'table' ? 'min-w-0 sm:w-52' : 'col-span-2 min-w-0 sm:w-52'} />
      </div>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : view === 'kanban' ? (
        <ProspectKanban prospects={filtered} onChange={setData} />
      ) : (
        <Card className="overflow-hidden">
          <DataTable
            columns={columns}
            rows={filtered}
            rowLink={(p) => `/contacts/${p.id}`}
            mobileCard={(p) => (
              <div className="flex gap-3">
                <Avatar contact={p} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-medium text-slate-900">{fullName(p)}</p>
                    {p.estimated_value ? <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{moneyShort(p.estimated_value)}</span> : null}
                  </div>
                  <p className="truncate text-xs text-slate-500">{p.company || p.job_title || p.email || '—'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StageBadge stage={p.pipeline_stage} />
                    <TemperatureBadge value={p.temperature} />
                    {p.next_follow_up_at && <FollowUpBadge value={p.next_follow_up_at} />}
                    <TagList tags={p.tags} max={2} />
                  </div>
                </div>
              </div>
            )}
            empty={
              <EmptyState
                icon={Target}
                title={data.length ? 'Aucun résultat' : 'Aucun prospect pour le moment'}
                description={data.length ? 'Modifiez vos filtres de recherche.' : 'Ajoutez votre premier prospect pour démarrer votre suivi commercial.'}
                action={!data.length && <Button variant="primary" icon={Plus} onClick={() => setShowForm(true)}>Ajouter un prospect</Button>}
              />
            }
          />
        </Card>
      )}

      <ContactFormModal open={showForm} onClose={() => setShowForm(false)} kind="prospect" onSaved={reload} />
      <ImportModal open={showImport} onClose={() => setShowImport(false)} kind="prospect" onImported={reload} />
    </>
  )
}
