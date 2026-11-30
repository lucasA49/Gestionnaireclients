import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, CheckCircle2, Building2 } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import Badge from '../components/ui/Badge.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { StageBadge, ChannelIcon } from '../features/contacts/badges.jsx'
import LogInteractionModal from '../features/contacts/LogInteractionModal.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { contactService } from '../services/index.js'
import { fullName, daysFromToday, toDate, relativeDay } from '../lib/format.js'
import { cn } from '../lib/cn.js'

const GROUPS = [
  { key: 'overdue', title: 'En retard', tone: 'text-rose-600', dot: 'bg-rose-500', test: (d) => d < 0 },
  { key: 'today', title: "Aujourd'hui", tone: 'text-amber-600', dot: 'bg-amber-500', test: (d) => d === 0 },
  { key: 'week', title: '7 prochains jours', tone: 'text-indigo-600', dot: 'bg-indigo-500', test: (d) => d > 0 && d <= 7 },
  { key: 'later', title: 'Plus tard', tone: 'text-slate-500', dot: 'bg-slate-400', test: (d) => d > 7 },
]

export default function FollowUps() {
  const [filter, setFilter] = useState('')
  const [current, setCurrent] = useState(null)
  const { data, loading, error, reload } = useFetch(() => contactService.followUps(), [])

  const list = useMemo(() => (data ?? []).filter((c) => !filter || c.kind === filter), [data, filter])
  const groups = GROUPS.map((g) => ({ ...g, items: list.filter((c) => g.test(daysFromToday(c.next_follow_up_at))) }))

  return (
    <>
      <PageHeader
        title="Relances"
        description="Votre agenda de suivi commercial : qui relancer, et quand"
        actions={
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: '', label: 'Tous', count: data?.length },
              { value: 'prospect', label: 'Prospects', count: data?.filter((c) => c.kind === 'prospect').length },
              { value: 'client', label: 'Clients', count: data?.filter((c) => c.kind === 'client').length },
            ]}
          />
        }
      />

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={CheckCircle2} title="Tout est à jour 🎉" description="Aucune relance planifiée. Planifiez-en depuis une fiche prospect ou client." />
        </Card>
      ) : (
        <div className="space-y-8">
          {groups.filter((g) => g.items.length).map((g) => (
            <section key={g.key}>
              <h2 className={cn('mb-3 flex items-center gap-2 text-sm font-semibold', g.tone)}>
                <span className={cn('size-2 rounded-full', g.dot)} />
                {g.title}
                <span className="font-normal text-slate-400">({g.items.length})</span>
              </h2>
              <Card className="divide-y divide-slate-100">
                {g.items.map((c) => {
                  const when = toDate(c.next_follow_up_at)
                  return (
                    <div key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                      <div className="flex w-20 shrink-0 flex-col sm:items-center">
                        <span className="text-xs font-medium text-slate-500 uppercase">{when.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                        <span className="text-sm font-semibold text-slate-900 tabular-nums">{when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <Link to={`/contacts/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 group">
                        <Avatar contact={c} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-medium text-slate-900 group-hover:text-indigo-700">{fullName(c)}</p>
                            <Badge tone={c.kind === 'client' ? 'emerald' : 'indigo'}>{c.kind === 'client' ? 'Client' : 'Prospect'}</Badge>
                            {c.kind === 'prospect' && <StageBadge stage={c.pipeline_stage} />}
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
                            {c.company && <span className="inline-flex items-center gap-1"><Building2 className="size-3.5" />{c.company}</span>}
                            {c.next_follow_up_note && <span className="text-slate-700">« {c.next_follow_up_note} »</span>}
                          </p>
                          {c.last_interaction_at && (
                            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
                              <ChannelIcon channel={c.last_interaction_channel} className="size-3" />
                              Dernier échange {relativeDay(c.last_interaction_at).toLowerCase()}
                            </p>
                          )}
                        </div>
                      </Link>
                      <div className="flex items-center gap-2 sm:justify-end">
                        {c.phone && <Button size="sm" variant="ghost" href={`tel:${c.phone}`}>Appeler</Button>}
                        <Button size="sm" variant={g.key === 'overdue' || g.key === 'today' ? 'primary' : 'secondary'} icon={BellRing} onClick={() => setCurrent(c)}>
                          Relance faite
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </Card>
            </section>
          ))}
        </div>
      )}

      <LogInteractionModal open={!!current} onClose={() => setCurrent(null)} contact={current} onSaved={reload} />
    </>
  )
}
