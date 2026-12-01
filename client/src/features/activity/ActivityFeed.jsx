import { Link } from 'react-router-dom'
import {
  UserPlus, Pencil, Trash2, PartyPopper, ArrowRightLeft, BellRing, FilePlus2, FileText, Send, CheckCircle2, Upload, Package,
  MessageSquareText, FileX2, Import, History, Tag,
} from 'lucide-react'
import { EmptyState } from '../../components/ui/States.jsx'
import { CHANNELS } from '../../lib/constants.js'
import { dateTime, relativeDay } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

// Libellé, icône et couleur de chaque type d'action du journal
const ACTIONS = {
  'contact.create': { label: 'a créé la fiche', icon: UserPlus, tone: 'text-emerald-600 bg-emerald-50' },
  'contact.update': { label: 'a modifié la fiche', icon: Pencil, tone: 'text-slate-600 bg-slate-100' },
  'contact.stage': { label: "a changé l'étape", icon: ArrowRightLeft, tone: 'text-violet-600 bg-violet-50' },
  'contact.convert': { label: 'a converti en client', icon: PartyPopper, tone: 'text-emerald-600 bg-emerald-50' },
  'contact.delete': { label: 'a supprimé la fiche', icon: Trash2, tone: 'text-rose-600 bg-rose-50' },
  'contact.import': { label: 'a importé des contacts', icon: Import, tone: 'text-sky-600 bg-sky-50' },
  'interaction.create': { label: 'a enregistré une relance', icon: BellRing, tone: 'text-indigo-600 bg-indigo-50' },
  'interaction.delete': { label: 'a supprimé une relance', icon: Trash2, tone: 'text-rose-600 bg-rose-50' },
  'quote.create': { label: 'a créé un devis', icon: FilePlus2, tone: 'text-indigo-600 bg-indigo-50' },
  'quote.update': { label: 'a modifié un devis', icon: FileText, tone: 'text-slate-600 bg-slate-100' },
  'quote.status': { label: 'a changé le statut du devis', icon: CheckCircle2, tone: 'text-amber-600 bg-amber-50' },
  'quote.send': { label: 'a envoyé un devis', icon: Send, tone: 'text-sky-600 bg-sky-50' },
  'quote.delete': { label: 'a supprimé un devis', icon: FileX2, tone: 'text-rose-600 bg-rose-50' },
  'document.upload': { label: 'a ajouté un document', icon: Upload, tone: 'text-teal-600 bg-teal-50' },
  'document.delete': { label: 'a supprimé un document', icon: Trash2, tone: 'text-rose-600 bg-rose-50' },
  'catalog.create': { label: 'a ajouté une prestation', icon: Package, tone: 'text-indigo-600 bg-indigo-50' },
  'catalog.update': { label: 'a modifié une prestation', icon: Package, tone: 'text-slate-600 bg-slate-100' },
  'catalog.delete': { label: 'a supprimé une prestation', icon: Package, tone: 'text-rose-600 bg-rose-50' },
  'template.create': { label: 'a créé un modèle', icon: MessageSquareText, tone: 'text-indigo-600 bg-indigo-50' },
  'template.update': { label: 'a modifié un modèle', icon: MessageSquareText, tone: 'text-slate-600 bg-slate-100' },
  'tag.create': { label: 'a créé une étiquette', icon: Tag, tone: 'text-indigo-600 bg-indigo-50' },
  'tag.delete': { label: 'a supprimé une étiquette', icon: Tag, tone: 'text-rose-600 bg-rose-50' },
  'template.delete': { label: 'a supprimé un modèle', icon: MessageSquareText, tone: 'text-rose-600 bg-rose-50' },
}

const details = (a) => (a.action.startsWith('interaction.') ? CHANNELS[a.details] ?? a.details : a.details)

/** Fil d'activité. showContact : affiche le contact concerné (journal global) */
export default function ActivityFeed({ items, showContact = false }) {
  if (!items.length) return <EmptyState icon={History} title="Aucune activité" description="Les actions de l'équipe apparaîtront ici." />
  return (
    <ol className="divide-y divide-slate-100">
      {items.map((a) => {
        const info = ACTIONS[a.action] ?? { label: a.action, icon: History, tone: 'text-slate-600 bg-slate-100' }
        const Icon = info.icon
        const target = a.label && (showContact && a.contact_id && a.action !== 'contact.delete' ? (
          <Link to={`/contacts/${a.contact_id}`} className="font-medium text-slate-900 hover:text-indigo-600">{a.label}</Link>
        ) : showContact ? (
          <span className="font-medium text-slate-900">{a.label}</span>
        ) : null)
        return (
          <li key={a.id} className="flex gap-3 px-4 py-3 sm:px-5">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', info.tone)}><Icon className="size-4" /></span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-slate-600">
                <span className="font-medium text-slate-900">{a.user_name ?? 'Système'}</span> {info.label}
                {target && <> · {target}</>}
              </p>
              {details(a) && <p className="mt-0.5 truncate text-xs text-slate-500">{details(a)}</p>}
            </div>
            <time className="shrink-0 text-xs text-slate-400" dateTime={a.created_at} title={dateTime(a.created_at)}>
              {relativeDay(a.created_at) === "Aujourd'hui" ? new Date(a.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : relativeDay(a.created_at)}
            </time>
          </li>
        )
      })}
    </ol>
  )
}
