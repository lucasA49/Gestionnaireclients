import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CalendarPlus, Copy, RefreshCw, XCircle, ShieldAlert } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/Form.jsx'
import { useConfirm } from '../../components/ui/Confirm.jsx'
import { calendarService } from '../../services/index.js'

const STEPS = [
  { app: 'Google Agenda', how: 'sur ordinateur : « Autres agendas » → + → « À partir de l’URL » → collez le lien.' },
  { app: 'iPhone / Mac', how: 'Réglages → Calendrier → Comptes → Ajouter un compte → Autre → « Ajouter un calendrier avec abonnement ».' },
  { app: 'Outlook', how: 'Agenda → Ajouter un calendrier → « S’abonner à partir du web ».' },
]

/** Lien d'abonnement agenda : relances et fins de contrat dans Google Agenda, Apple Calendrier, Outlook */
export default function CalendarSettings() {
  const confirm = useConfirm()
  const [enabled, setEnabled] = useState(null)
  const [url, setUrl] = useState(null) // affiché une seule fois, juste après création
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    calendarService.status().then((s) => setEnabled(s.enabled)).catch(() => setEnabled(false))
  }, [])

  async function create(regenerate) {
    if (regenerate && !(await confirm({ title: 'Générer un nouveau lien ?', message: "L'ancien lien cessera de fonctionner : il faudra réabonner vos agendas avec le nouveau.", confirmLabel: 'Générer' }))) return
    setBusy(true)
    try {
      const r = await calendarService.create()
      setUrl(r.url)
      setEnabled(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function revoke() {
    if (!(await confirm({ title: 'Désactiver le lien d’agenda ?', message: 'Vos agendas abonnés ne recevront plus les relances.', confirmLabel: 'Désactiver', danger: true }))) return
    await calendarService.revoke()
    setUrl(null)
    setEnabled(false)
    toast.success('Lien d’agenda désactivé')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Lien copié')
    } catch {
      toast.error('Copie impossible : sélectionnez le lien manuellement')
    }
  }

  if (enabled === null) return null
  const local = /^http:\/\/(localhost|127\.)/.test(url ?? location.origin)

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Vos relances (et les fins de contrat) apparaissent dans votre agenda habituel et se mettent à jour automatiquement.
      </p>
      {url ? (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input value={url} readOnly onFocus={(e) => e.target.select()} aria-label="Lien de l'agenda" className="font-mono text-xs" />
            <Button icon={Copy} onClick={copy}>Copier</Button>
          </div>
          <p className="flex gap-2 text-xs text-amber-700"><ShieldAlert className="mt-px size-3.5 shrink-0" /> Ce lien est personnel et ne sera plus affiché : copiez-le maintenant et ne le partagez pas. En cas de doute, générez-en un nouveau.</p>
          {local && <p className="text-xs text-slate-500">Adresse locale : Google Agenda ne peut pas la lire. Le lien fonctionnera une fois l'application en ligne (https).</p>}
          <ul className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-100">
            {STEPS.map((s) => <li key={s.app}><strong className="text-slate-800">{s.app}</strong> — {s.how}</li>)}
          </ul>
          <p className="text-xs text-slate-500">Google Agenda actualise les agendas abonnés toutes les quelques heures.</p>
        </div>
      ) : enabled ? (
        <p className="text-sm text-emerald-700">Un lien d'agenda est actif.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!enabled ? (
          <Button variant="primary" icon={CalendarPlus} onClick={() => create(false)} loading={busy}>Créer mon lien d'agenda</Button>
        ) : (
          <>
            <Button icon={RefreshCw} onClick={() => create(true)} loading={busy}>{url ? 'Générer un autre lien' : 'Afficher un nouveau lien'}</Button>
            <Button variant="danger-ghost" icon={XCircle} onClick={revoke}>Désactiver</Button>
          </>
        )}
      </div>
    </div>
  )
}
