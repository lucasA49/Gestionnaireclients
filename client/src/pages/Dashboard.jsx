import { Link } from 'react-router-dom'
import { Target, Users, FileText, TrendingUp, BellRing, CalendarClock, ArrowRight, UserPlus, FilePlus2, Activity, AlertTriangle } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import Badge from '../components/ui/Badge.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { FollowUpBadge, ContractEndBadge, QuoteStatusBadge, ChannelIcon, OutcomeBadge } from '../features/contacts/badges.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { dashboardService } from '../services/index.js'
import { STAGES, CONTRACT_TYPES, CHANNELS } from '../lib/constants.js'
import { moneyShort, money, fullName, dateTime, relativeDay, date } from '../lib/format.js'
import { cn } from '../lib/cn.js'

function Kpi({ icon: Icon, label, value, sub, tone = 'indigo', to }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    sky: 'bg-sky-50 text-sky-600 ring-sky-100',
    violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  }
  return (
    <Link to={to} className="group">
      <Card className="h-full p-3.5 transition group-hover:border-slate-300 group-hover:shadow-sm group-active:scale-[0.98] sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs leading-tight font-medium text-slate-500 sm:text-[13px]">{label}</p>
          <div className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 sm:size-8', tones[tone])}>
            <Icon className="size-3.5 sm:size-4" />
          </div>
        </div>
        <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900 tabular-nums sm:mt-3 sm:text-2xl">{value}</p>
        <p className="mt-1 text-[11px] leading-snug text-slate-500 sm:text-xs">{sub}</p>
      </Card>
    </Link>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 18 ? 'Bonjour' : 'Bonsoir'
}

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch(() => dashboardService.get(), [])

  if (loading) return <PageLoader />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const { stats, pipeline, expiringContracts, followUps, recentInteractions, recentQuotes } = data
  const conversion = stats.decided_quotes ? Math.round((stats.accepted_quotes / stats.decided_quotes) * 100) : null
  const stageData = STAGES.filter((s) => s.value !== 'perdu').map((s) => {
    const row = pipeline.find((p) => p.stage === s.value)
    return { ...s, count: row?.count ?? 0, value: row?.value ?? 0 }
  })
  const maxCount = Math.max(1, ...stageData.map((s) => s.count))
  const urgent = stats.overdue_follow_ups + stats.today_follow_ups

  return (
    <>
      <PageHeader
        title={`${greeting()} 👋`}
        description={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={
          <>
            <Button icon={UserPlus} to="/prospection?new=1" className="flex-1 sm:flex-none">Prospect</Button>
            <Button variant="primary" icon={FilePlus2} to="/devis/nouveau" className="flex-1 sm:flex-none">Nouveau devis</Button>
          </>
        }
      />

      {urgent > 0 && (
        <Link
          to="/relances"
          className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-surface px-4 py-3 text-sm transition hover:border-amber-300"
        >
          <div className="flex size-8 items-center justify-center rounded-lg bg-amber-100">
            <BellRing className="size-4 text-amber-700" />
          </div>
          <p className="flex-1 text-amber-900">
            <span className="font-semibold">{urgent} relance{urgent > 1 ? 's' : ''} à traiter</span>
            {stats.overdue_follow_ups > 0 && <span className="text-amber-800"> · dont {stats.overdue_follow_ups} en retard</span>}
          </p>
          <ArrowRight className="size-4 text-amber-700" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={Target} label="Pipeline en cours" value={moneyShort(stats.pipeline_value)} sub={`${stats.open_prospects} prospect${stats.open_prospects > 1 ? 's' : ''} actif${stats.open_prospects > 1 ? 's' : ''}`} to="/prospection" />
        <Kpi icon={Users} label="Clients actifs" value={stats.active_clients} sub={`${moneyShort(stats.mrr)} / mois de récurrent`} tone="emerald" to="/clients" />
        <Kpi icon={FileText} label="Devis en attente" value={moneyShort(stats.pending_quotes_value)} sub={`${stats.pending_quotes} devis envoyé${stats.pending_quotes > 1 ? 's' : ''} HT`} tone="sky" to="/devis" />
        <Kpi icon={TrendingUp} label={`Signé en ${new Date().getFullYear()}`} value={moneyShort(stats.accepted_quotes_year)} sub={conversion !== null ? `${conversion} % de devis acceptés` : 'Aucun devis finalisé'} tone="violet" to="/devis" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader icon={CalendarClock} title="Prochaines relances" action={<Button size="sm" variant="ghost" to="/relances">Tout voir</Button>} />
          {followUps.length === 0 ? (
            <EmptyState icon={BellRing} title="Aucune relance planifiée" description="Planifiez vos relances depuis les fiches prospects et clients." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {followUps.map((c) => (
                <li key={c.id}>
                  <Link to={`/contacts/${c.id}`} className="flex items-start gap-3 px-4 py-3 transition hover:bg-slate-50 active:bg-slate-50 sm:items-center sm:px-5">
                    <Avatar contact={c} size="sm" className="mt-0.5 sm:mt-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {fullName(c)} {c.company && <span className="font-normal text-slate-500">· {c.company}</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{c.next_follow_up_note || 'Relance'} · {dateTime(c.next_follow_up_at)}</p>
                      <div className="mt-1.5 sm:hidden">
                        <FollowUpBadge value={c.next_follow_up_at} />
                      </div>
                    </div>
                    <Badge tone={c.kind === 'client' ? 'emerald' : 'indigo'} className="hidden sm:inline-flex">{c.kind === 'client' ? 'Client' : 'Prospect'}</Badge>
                    <span className="hidden shrink-0 sm:inline-flex">
                      <FollowUpBadge value={c.next_follow_up_at} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={Target} title="Pipeline" description="Prospects par étape" action={<Button size="sm" variant="ghost" to="/prospection?view=kanban">Ouvrir</Button>} />
          <div className="space-y-4 p-5">
            {stageData.map((s) => (
              <div key={s.value}>
                <div className="mb-1.5 flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <span className={cn('size-2 rounded-full', s.dot)} />
                    {s.label}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {s.count} · {moneyShort(s.value)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={cn('h-full rounded-full transition-all', s.dot)} style={{ width: `${(s.count / maxCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader icon={AlertTriangle} title="Contrats à renouveler" description="Échéance sous 60 jours" />
          {expiringContracts.length === 0 ? (
            <EmptyState title="Rien à signaler" description="Aucun contrat n'arrive à échéance prochainement." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {expiringContracts.map((c) => (
                <li key={c.id}>
                  <Link to={`/contacts/${c.id}`} className="block px-5 py-3 transition hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{c.company || fullName(c)}</p>
                      <span className="text-sm text-slate-600 tabular-nums">{c.contract_amount ? money(c.contract_amount) : ''}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{CONTRACT_TYPES[c.contract_type] ?? 'Contrat'}</span>
                      <ContractEndBadge value={c.contract_end} autoRenew={c.auto_renew} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={FileText} title="Derniers devis" action={<Button size="sm" variant="ghost" to="/devis">Tout voir</Button>} />
          {recentQuotes.length === 0 ? (
            <EmptyState title="Aucun devis" action={<Button size="sm" variant="primary" icon={FilePlus2} to="/devis/nouveau">Créer un devis</Button>} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentQuotes.map((q) => (
                <li key={q.id}>
                  <Link to={`/devis/${q.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{q.company || fullName(q)}</p>
                      <p className="truncate text-xs text-slate-500">{q.number} · {date(q.issue_date)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900 tabular-nums">{money(q.total_ttc)}</p>
                      <QuoteStatusBadge status={q.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={Activity} title="Activité récente" />
          {recentInteractions.length === 0 ? (
            <EmptyState title="Pas encore d'activité" description="Les relances enregistrées apparaîtront ici." />
          ) : (
            <ul className="space-y-0.5 p-2">
              {recentInteractions.map((i) => (
                <li key={i.id}>
                  <Link to={`/contacts/${i.contact_id}`} className="flex gap-3 rounded-lg px-3 py-2.5 transition hover:bg-slate-50">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100">
                      <ChannelIcon channel={i.channel} className="size-3.5 text-slate-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-slate-900">
                        <span className="font-medium">{CHANNELS[i.channel]}</span> · {i.company || fullName(i)}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        {relativeDay(i.occurred_at)}
                        <OutcomeBadge outcome={i.outcome} />
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
