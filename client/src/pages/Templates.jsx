import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Plus, MessageSquareText, Pencil, Trash2, Copy } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { PageLoader, ErrorState, EmptyState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import TemplateFormModal from '../features/templates/TemplateFormModal.jsx'
import { TEMPLATE_CHANNELS, CHANNEL_INFO } from '../features/templates/channels.js'
import { EXAMPLE, fill } from '../features/templates/variables.js'
import { useFetch } from '../hooks/useFetch.js'
import { templateService } from '../services/index.js'

export default function Templates() {
  const confirm = useConfirm()
  const [channel, setChannel] = useState('all')
  const [editing, setEditing] = useState(null)
  const { data, loading, error, reload } = useFetch(() => templateService.list(), [])

  const list = useMemo(() => (data ?? []).filter((t) => channel === 'all' || t.channel === channel), [data, channel])
  const usedChannels = TEMPLATE_CHANNELS.filter((c) => (data ?? []).some((t) => t.channel === c.value))

  async function remove(t) {
    if (!(await confirm({ title: 'Supprimer ce modèle ?', message: `« ${t.name} » sera supprimé pour toute l'équipe.`, confirmLabel: 'Supprimer', danger: true }))) return
    try {
      await templateService.remove(t.id)
      toast.success('Modèle supprimé')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function duplicate(t) {
    try {
      await templateService.create({ name: `${t.name} (copie)`.slice(0, 120), channel: t.channel, subject: t.subject, body: t.body })
      toast.success('Modèle dupliqué')
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <>
      <PageHeader
        title="Modèles de messages"
        description="Vos messages de relance prêts à l'emploi, personnalisés automatiquement pour chaque contact"
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Nouveau modèle</Button>}
      />

      {usedChannels.length > 1 && (
        <div className="scrollbar-thin mb-4 overflow-x-auto">
          <Segmented
            value={channel}
            onChange={setChannel}
            options={[{ value: 'all', label: 'Tous', count: data?.length }, ...usedChannels.map((c) => ({ value: c.value, label: c.label, icon: c.icon }))]}
          />
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={MessageSquareText}
            title="Aucun modèle"
            description="Créez vos messages types : premier contact, relance de devis, renouvellement… Depuis une fiche, cliquez sur « Écrire » pour les utiliser."
            action={<Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Créer un modèle</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((t) => {
            const info = CHANNEL_INFO[t.channel] ?? CHANNEL_INFO.autre
            return (
              <Card key={t.id} className="flex flex-col">
                <div className="flex items-start gap-3 px-4 pt-4 sm:px-5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50"><info.icon className="size-4 text-indigo-500" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{t.name}</p>
                    <p className="text-xs text-slate-500">{info.label}</p>
                  </div>
                  <div className="-mt-1 -mr-2 flex">
                    <Button size="icon" variant="ghost" icon={Copy} onClick={() => duplicate(t)} aria-label="Dupliquer" title="Dupliquer" />
                    <Button size="icon" variant="ghost" icon={Pencil} onClick={() => setEditing(t)} aria-label="Modifier" title="Modifier" />
                    <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={() => remove(t)} aria-label="Supprimer" title="Supprimer" />
                  </div>
                </div>
                <button type="button" onClick={() => setEditing(t)} className="m-4 mt-3 flex-1 rounded-lg bg-slate-50 p-3 text-left ring-1 ring-slate-100 transition hover:ring-indigo-200 sm:mx-5 sm:mb-5">
                  {t.subject && <p className="mb-1 truncate text-sm font-medium text-slate-800">{fill(t.subject, EXAMPLE)}</p>}
                  <p className="line-clamp-5 text-sm whitespace-pre-line text-slate-600">{fill(t.body, EXAMPLE)}</p>
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <TemplateFormModal open={!!editing} onClose={() => setEditing(null)} template={editing === 'new' ? null : editing} onSaved={reload} />
    </>
  )
}
