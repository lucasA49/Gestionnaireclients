import { useMemo, useState } from 'react'
import { FilePlus2, Search, FileText, Download } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Input } from '../components/ui/Form.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import DataTable from '../components/DataTable.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { QuoteStatusBadge } from '../features/contacts/badges.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { quoteService } from '../services/index.js'
import { QUOTE_STATUS } from '../lib/constants.js'
import { money, moneyShort, date, fullName, daysFromToday } from '../lib/format.js'

export default function Quotes() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const { data, loading, error, reload } = useFetch(() => quoteService.list(), [])

  const quotes = useMemo(() => data ?? [], [data])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return quotes.filter(
      (d) =>
        (!status || d.status === status) &&
        (!q || [d.number, d.title, d.company, d.first_name, d.last_name].some((v) => v?.toLowerCase().includes(q))),
    )
  }, [quotes, status, search])

  const sum = (s) => quotes.filter((q) => q.status === s).reduce((a, q) => a + q.total_ht, 0)

  const columns = [
    {
      key: 'number',
      header: 'Devis',
      render: (q) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 ring-1 ring-indigo-100">
            <FileText className="size-4 text-indigo-500" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-slate-900 tabular-nums">{q.number}</p>
            <p className="max-w-56 truncate text-xs text-slate-500">{q.title || 'Sans objet'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'client',
      header: 'Client',
      render: (q) => (
        <div className="min-w-0">
          <p className="truncate text-slate-800">{q.company || fullName(q)}</p>
          {q.company && <p className="truncate text-xs text-slate-500">{fullName(q)}</p>}
        </div>
      ),
    },
    { key: 'date', header: 'Émis le', hideBelow: 'md', className: 'text-slate-600 tabular-nums', render: (q) => date(q.issue_date) },
    {
      key: 'valid',
      header: 'Validité',
      hideBelow: 'lg',
      render: (q) => {
        const d = daysFromToday(q.valid_until)
        const late = q.status === 'envoye' && d < 0
        return <span className={late ? 'font-medium text-rose-600' : 'text-slate-600'}>{date(q.valid_until)}{late && ' · dépassée'}</span>
      },
    },
    {
      key: 'amount',
      header: 'Montant TTC',
      headerClassName: 'text-right',
      className: 'text-right font-semibold text-slate-900 tabular-nums',
      render: (q) => money(q.total_ttc),
    },
    { key: 'status', header: 'Statut', render: (q) => <QuoteStatusBadge status={q.status} /> },
    {
      key: 'pdf',
      header: '',
      hideBelow: 'sm',
      className: 'w-10',
      render: (q) => (
        <a
          href={quoteService.pdfUrl(q.id, true)}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          title="Télécharger le PDF"
        >
          <Download className="size-4" />
        </a>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Devis"
        description="Créez, envoyez et suivez vos propositions commerciales"
        actions={<Button variant="primary" icon={FilePlus2} to="/devis/nouveau">Nouveau devis</Button>}
      />

      {!loading && !error && (
        <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
          {[
            { label: 'En attente de réponse', value: sum('envoye'), tone: 'from-sky-500 to-indigo-500' },
            { label: 'Acceptés', value: sum('accepte'), tone: 'from-emerald-500 to-teal-500' },
            { label: 'Brouillons', value: sum('brouillon'), tone: 'from-slate-400 to-slate-500' },
          ].map((s) => (
            <Card key={s.label} className="relative overflow-hidden p-3 sm:p-5">
              <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${s.tone}`} />
              <p className="text-[11px] leading-tight text-slate-500 sm:text-[13px]">{s.label}</p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums sm:text-xl">
                {moneyShort(s.value)} <span className="hidden text-sm font-normal text-slate-400 sm:inline">HT</span>
              </p>
            </Card>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-thin -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Segmented
            value={status}
            onChange={setStatus}
            options={[
              { value: '', label: 'Tous', count: quotes.length },
              ...Object.entries(QUOTE_STATUS).map(([value, s]) => ({ value, label: s.label, count: quotes.filter((q) => q.status === value).length })),
            ]}
          />
        </div>
        <div className="lg:w-72">
          <Input icon={Search} placeholder="N°, client, objet…" value={search} onChange={(e) => setSearch(e.target.value)} />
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
            rowLink={(q) => `/devis/${q.id}`}
            mobileCard={(q) => (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-medium text-slate-900">{q.company || fullName(q)}</p>
                  <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">{money(q.total_ttc)}</span>
                </div>
                <p className="truncate text-xs text-slate-500">{q.title || 'Sans objet'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <QuoteStatusBadge status={q.status} />
                  <span className="text-xs text-slate-400 tabular-nums">{q.number} · {date(q.issue_date)}</span>
                </div>
              </div>
            )}
            empty={
              <EmptyState
                icon={FileText}
                title={quotes.length ? 'Aucun résultat' : 'Aucun devis pour le moment'}
                description={quotes.length ? 'Modifiez vos filtres.' : 'Créez votre premier devis en quelques clics et envoyez-le en PDF.'}
                action={!quotes.length && <Button variant="primary" icon={FilePlus2} to="/devis/nouveau">Créer un devis</Button>}
              />
            }
          />
        </Card>
      )}
    </>
  )
}
