import { useState } from 'react'
import { toast } from 'sonner'
import { DatabaseBackup, Download, Plus, ShieldCheck, Clock } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card.jsx'
import Button from '../../components/ui/Button.jsx'
import Badge from '../../components/ui/Badge.jsx'
import { Spinner } from '../../components/ui/States.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import { backupService } from '../../services/index.js'
import { dateTime, relativeDay } from '../../lib/format.js'

const size = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`)
const kind = (file) =>
  file.startsWith('documents-') ? { label: 'Documents', tone: 'emerald' }
  : file.includes('-auto-') ? { label: 'Automatique', tone: 'slate' }
  : file.includes('-avant-') ? { label: 'Avant mise à jour', tone: 'amber' }
  : { label: 'Manuelle', tone: 'indigo' }

export default function BackupsCard() {
  const { data, loading, error, reload } = useFetch(() => backupService.list(), [])
  const [creating, setCreating] = useState(false)

  async function create() {
    setCreating(true)
    try {
      const b = await backupService.create()
      toast.success(`Sauvegarde créée (${size(b.size)})`, b.documents ? { description: `+ ${b.documents.count} document(s) archivé(s) (${size(b.documents.size)})` } : undefined)
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCreating(false)
    }
  }

  const backups = data?.backups ?? []
  const last = backups[0]

  return (
    <Card className="xl:col-span-2">
      <CardHeader
        icon={DatabaseBackup}
        title="Sauvegardes"
        description="Base de données chaque nuit (14 jours) et documents clients dès qu'ils changent"
        action={<Button size="sm" variant="primary" icon={Plus} loading={creating} onClick={create}>Sauvegarder maintenant</Button>}
      />
      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : error ? (
        <p className="px-5 py-4 text-sm text-rose-600">{error.message}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3 text-sm">
            <span className="flex items-center gap-2 text-slate-600">
              <Clock className="size-4 text-slate-400" />
              Dernière : {last ? <strong className="font-medium text-slate-900">{relativeDay(last.created_at).toLowerCase()} · {dateTime(last.created_at)}</strong> : <strong className="text-amber-700">aucune</strong>}
            </span>
            <span className="flex items-center gap-2 text-slate-500">
              <ShieldCheck className="size-4 text-slate-400" />
              Pensez à copier régulièrement les sauvegardes hors de cet ordinateur.
            </span>
          </div>
          {backups.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-slate-500">Aucune sauvegarde pour le moment.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {backups.map((b) => {
                const k = kind(b.file)
                return (
                  <li key={b.file} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="w-40 shrink-0 text-slate-700 tabular-nums">{dateTime(b.created_at)}</span>
                    <Badge tone={k.tone}>{k.label}</Badge>
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-400" title={b.file}>{b.file}</span>
                    <span className="w-16 text-right text-xs text-slate-500 tabular-nums">{size(b.size)}</span>
                    <a href={backupService.downloadUrl(b.file)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Télécharger">
                      <Download className="size-4" />
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Restauration (remplace toutes les données) : arrêtez l'API puis <code className="rounded bg-slate-100 px-1">npm run db:restore --prefix server</code>.
          </p>
        </>
      )}
    </Card>
  )
}
