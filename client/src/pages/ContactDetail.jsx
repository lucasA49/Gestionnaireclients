import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft, Mail, Phone, Globe, Pencil, Trash2, FilePlus2, PartyPopper, BellPlus, Building2, MapPin,
  Briefcase, CalendarClock, History, FileText, Target, Hash, Tag, Euro, Repeat, StickyNote, X, MessageSquareText, Paperclip, Activity,
  UserRound,
} from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader, InfoList } from '../components/ui/Card.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import Badge from '../components/ui/Badge.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import {
  StageBadge, TemperatureBadge, ClientStatusBadge, QuoteStatusBadge, OutcomeBadge, ChannelIcon, FollowUpBadge, ContractEndBadge,
} from '../features/contacts/badges.jsx'
import ContactFormModal from '../features/contacts/ContactFormModal.jsx'
import LogInteractionModal from '../features/contacts/LogInteractionModal.jsx'
import ConvertModal from '../features/contacts/ConvertModal.jsx'
import ComposeModal from '../features/templates/ComposeModal.jsx'
import DocumentsPanel from '../features/documents/DocumentsPanel.jsx'
import ActivityFeed from '../features/activity/ActivityFeed.jsx'
import OwnerSelect from '../features/contacts/OwnerSelect.jsx'
import TagPicker from '../features/tags/TagPicker.jsx'
import { TagList } from '../features/tags/TagBadge.jsx'
import { Spinner } from '../components/ui/States.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { contactService } from '../services/index.js'
import { COMPANY_TYPES, SOURCES, CONTRACT_TYPES, BILLING, CHANNELS } from '../lib/constants.js'
import { money, fullName, dateTime, date, relativeDay, daysFromToday } from '../lib/format.js'
import { cn } from '../lib/cn.js'

function Timeline({ interactions, onDelete }) {
  if (!interactions.length) {
    return <EmptyState icon={History} title="Aucun échange enregistré" description="Chaque appel, email ou rendez-vous enregistré apparaîtra ici." />
  }
  return (
    <ol className="relative px-5 py-4">
      {interactions.map((i, idx) => (
        <li key={i.id} className="group relative flex gap-4 pb-6 last:pb-0">
          {idx < interactions.length - 1 && <span className="absolute top-9 bottom-0 left-[17px] w-px bg-slate-200" />}
          <div className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-slate-200">
            <ChannelIcon channel={i.channel} className="size-4 text-indigo-500" />
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-slate-900">{CHANNELS[i.channel]}</p>
              <OutcomeBadge outcome={i.outcome} />
              <span className="text-xs text-slate-400" title={dateTime(i.occurred_at)}>
                {dateTime(i.occurred_at)} · {relativeDay(i.occurred_at).toLowerCase()}
                {i.user_name && <> · par {i.user_name}</>}
              </span>
              <button
                onClick={() => onDelete(i)}
                className="ml-auto rounded p-1 text-slate-300 transition pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Supprimer"
              >
                <X className="size-3.5" />
              </button>
            </div>
            {i.notes && <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm whitespace-pre-line text-slate-600">{i.notes}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function QuotesList({ quotes, contactId }) {
  if (!quotes.length) {
    return (
      <EmptyState
        icon={FileText}
        title="Aucun devis"
        action={<Button variant="primary" size="sm" icon={FilePlus2} to={`/devis/nouveau?contact=${contactId}`}>Créer un devis</Button>}
      />
    )
  }
  return (
    <ul className="divide-y divide-slate-100">
      {quotes.map((q) => (
        <li key={q.id}>
          <Link to={`/devis/${q.id}`} className="flex items-center gap-4 px-5 py-3 transition hover:bg-slate-50">
            <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-50">
              <FileText className="size-4 text-indigo-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{q.title || 'Devis'}</p>
              <p className="text-xs text-slate-500">{q.number} · {date(q.issue_date)}</p>
            </div>
            <QuoteStatusBadge status={q.status} />
            <p className="w-28 text-right text-sm font-semibold text-slate-900 tabular-nums">{money(q.total_ttc)}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function ContactDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [tab, setTab] = useState('history')
  const [modal, setModal] = useState(null) // 'edit' | 'log' | 'convert' | 'compose'
  const [logInitial, setLogInitial] = useState(null)
  const { data: c, loading, error, reload } = useFetch(() => contactService.get(id), [id])
  const activity = useFetch(() => (tab === 'activity' ? contactService.activity(id) : Promise.resolve(null)), [id, tab])

  if (loading) return <PageLoader />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const isProspect = c.kind === 'prospect'
  const backTo = isProspect ? '/prospection' : '/clients'
  const overdue = c.next_follow_up_at && daysFromToday(c.next_follow_up_at) < 0

  async function handleDelete() {
    const ok = await confirm({
      title: 'Supprimer cette fiche ?',
      message: `${fullName(c)} et tout son historique de relances seront définitivement supprimés.`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await contactService.remove(c.id)
      toast.success('Fiche supprimée')
      navigate(backTo)
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function deleteInteraction(i) {
    if (!(await confirm({ title: 'Supprimer cet échange ?', message: "Il sera retiré de l'historique.", danger: true, confirmLabel: 'Supprimer' }))) return
    await contactService.removeInteraction(i.id)
    reload()
  }

  async function saveTags(tag_ids) {
    try {
      await contactService.update(c.id, { tag_ids })
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function clearFollowUp() {
    await contactService.update(c.id, { next_follow_up_at: null, next_follow_up_note: null })
    toast.success('Relance retirée')
    reload()
  }

  return (
    <>
      <Link to={backTo} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-slate-900">
        <ArrowLeft className="size-4" />
        {isProspect ? 'Prospection' : 'Clients'}
      </Link>

      {/* En-tête */}
      <Card className="mb-6 overflow-hidden">
        <div className="h-14 bg-gradient-to-r from-indigo-500/15 via-violet-500/10 to-sky-500/15" />
        <div className="flex flex-col gap-4 px-4 pb-4 sm:px-6 sm:pb-5 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <div className="flex items-start gap-4">
            <Avatar contact={c} size="lg" className="-mt-7 ring-4" />
            <div className="min-w-0 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">{fullName(c)}</h1>
                <Badge tone={isProspect ? 'indigo' : 'emerald'}>{isProspect ? 'Prospect' : 'Client'}</Badge>
                {isProspect ? (
                  <>
                    <StageBadge stage={c.pipeline_stage} />
                    <TemperatureBadge value={c.temperature} />
                  </>
                ) : (
                  <ClientStatusBadge status={c.client_status} />
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                {[c.job_title, c.company].filter(Boolean).join(' · ') || 'Aucune entreprise renseignée'}
              </p>
              <TagList tags={c.tags} max={6} className="mt-2 flex flex-wrap gap-1" />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {c.email && <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-indigo-600"><Mail className="size-3.5" />{c.email}</a>}
                {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-indigo-600"><Phone className="size-3.5" />{c.phone}</a>}
                {c.website && <a href={c.website.startsWith('http') ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-indigo-600"><Globe className="size-3.5" />Site web</a>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={BellPlus} onClick={() => setModal('log')} className="w-full sm:w-auto">Enregistrer une relance</Button>
            <Button icon={MessageSquareText} onClick={() => setModal('compose')} className="flex-1 sm:flex-none">Écrire</Button>
            <Button icon={FilePlus2} to={`/devis/nouveau?contact=${c.id}`} className="flex-1 sm:flex-none">Devis</Button>
            {isProspect && (
              <Button variant="success" icon={PartyPopper} onClick={() => setModal('convert')} className="flex-1 sm:flex-none">
                <span className="sm:hidden">Convertir</span>
                <span className="hidden sm:inline">Convertir en client</span>
              </Button>
            )}
            <Button size="icon" variant="ghost" icon={Pencil} onClick={() => setModal('edit')} aria-label="Modifier" title="Modifier" />
            <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={handleDelete} aria-label="Supprimer" title="Supprimer" />
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* Prochaine relance (mobile : empilé ; desktop : sur une ligne) */}
          <div
            className={cn(
              'rounded-xl border p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-4 sm:px-5',
              overdue ? 'border-rose-200 bg-rose-50/60' : c.next_follow_up_at ? 'border-indigo-100 bg-indigo-50/50' : 'border-dashed border-slate-300 bg-surface',
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
              <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', overdue ? 'bg-rose-100' : 'bg-surface ring-1 ring-indigo-100')}>
                <CalendarClock className={cn('size-5', overdue ? 'text-rose-600' : 'text-indigo-500')} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Prochaine relance</p>
                {c.next_follow_up_at ? (
                  <>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">{dateTime(c.next_follow_up_at)}</p>
                    {c.next_follow_up_note && <p className="text-sm text-slate-600">{c.next_follow_up_note}</p>}
                  </>
                ) : (
                  <p className="mt-0.5 text-sm text-slate-500">Aucune relance planifiée</p>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 sm:mt-0">
              {c.next_follow_up_at && <FollowUpBadge value={c.next_follow_up_at} />}
              <div className="ml-auto flex gap-1">
                <Button size="sm" variant={overdue ? 'primary' : 'secondary'} onClick={() => setModal('log')}>
                  {c.next_follow_up_at ? 'Relance faite' : 'Planifier'}
                </Button>
                {c.next_follow_up_at && <Button size="icon" variant="ghost" icon={X} onClick={clearFollowUp} title="Retirer la relance" aria-label="Retirer la relance" />}
              </div>
            </div>
          </div>

          <Card>
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
              <div className="scrollbar-thin -mx-1 overflow-x-auto px-1">
                <Segmented
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: 'history', label: 'Historique', icon: History, count: c.interactions.length },
                    { value: 'quotes', label: 'Devis', icon: FileText, count: c.quotes.length },
                    { value: 'documents', label: 'Documents', icon: Paperclip, count: c.documents.length },
                    { value: 'activity', label: 'Activité', icon: Activity },
                  ]}
                />
              </div>
            </div>
            {tab === 'history' && <Timeline interactions={c.interactions} onDelete={deleteInteraction} />}
            {tab === 'quotes' && <QuotesList quotes={c.quotes} contactId={c.id} />}
            {tab === 'documents' && <DocumentsPanel contactId={c.id} documents={c.documents} onChange={reload} />}
            {tab === 'activity' && (activity.data ? <ActivityFeed items={activity.data} /> : <div className="flex justify-center py-10"><Spinner /></div>)}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={UserRound} title="Suivi" description="Responsable et étiquettes" />
            <div className="space-y-3 p-4 sm:px-5">
              <OwnerSelect contact={c} onChanged={reload} />
              <TagPicker value={c.tags.map((t) => t.id)} onChange={(ids) => saveTags(ids)} />
            </div>
          </Card>
          {isProspect ? (
            <Card>
              <CardHeader icon={Target} title="Prospection" />
              <InfoList
                items={[
                  { label: 'Valeur estimée', icon: Euro, value: c.estimated_value ? money(c.estimated_value) : null },
                  { label: 'Source', icon: Tag, value: SOURCES[c.source] },
                  { label: 'Échanges', icon: History, value: `${c.interaction_count} enregistré${c.interaction_count > 1 ? 's' : ''}` },
                  { label: 'Créé le', icon: CalendarClock, value: date(c.created_at) },
                ]}
              />
            </Card>
          ) : (
            <Card>
              <CardHeader icon={Briefcase} title="Contrat" />
              <InfoList
                items={[
                  { label: 'Type', icon: Tag, value: CONTRACT_TYPES[c.contract_type] },
                  { label: 'Montant HT', icon: Euro, value: c.contract_amount ? `${money(c.contract_amount)}${c.billing_frequency ? ` · ${BILLING[c.billing_frequency].toLowerCase()}` : ''}` : null },
                  { label: 'Début', icon: CalendarClock, value: c.contract_start ? date(c.contract_start) : null },
                  { label: 'Fin', icon: CalendarClock, value: c.contract_end ? <ContractEndBadge value={c.contract_end} /> : null },
                  { label: 'Reconduction', icon: Repeat, value: c.auto_renew ? 'Tacite' : 'Non' },
                  { label: 'Préavis', icon: Hash, value: c.notice_days ? `${c.notice_days} jours` : null },
                  { label: 'Client depuis', icon: PartyPopper, value: c.converted_at ? date(c.converted_at) : null },
                ]}
              />
            </Card>
          )}

          <Card>
            <CardHeader icon={Building2} title="Entreprise" />
            <InfoList
              items={[
                { label: 'Raison sociale', icon: Building2, value: c.company },
                { label: 'Type', icon: Tag, value: COMPANY_TYPES[c.company_type] },
                { label: 'Secteur', icon: Briefcase, value: c.sector },
                { label: 'SIRET', icon: Hash, value: c.siret },
                { label: 'Adresse', icon: MapPin, value: [c.address, [c.postal_code, c.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') },
              ]}
            />
          </Card>

          {c.notes && (
            <Card>
              <CardHeader icon={StickyNote} title="Notes" />
              <p className="px-5 py-4 text-sm whitespace-pre-line text-slate-600">{c.notes}</p>
            </Card>
          )}
        </div>
      </div>

      <ContactFormModal open={modal === 'edit'} onClose={() => setModal(null)} contact={c} onSaved={reload} />
      <LogInteractionModal
        open={modal === 'log'}
        onClose={() => {
          setModal(null)
          setLogInitial(null)
        }}
        contact={c}
        initial={logInitial}
        onSaved={reload}
      />
      <ComposeModal
        open={modal === 'compose'}
        onClose={() => setModal(null)}
        contact={c}
        onLog={(initial) => {
          setLogInitial(initial)
          setModal('log')
        }}
      />
      <ConvertModal open={modal === 'convert'} onClose={() => setModal(null)} contact={c} onSaved={reload} />
    </>
  )
}
