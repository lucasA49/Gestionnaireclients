import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Mail, Smartphone, BellRing, BellOff, Send, AlertTriangle } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { authService, pushService, settingsService } from '../../services/index.js'
import { enablePush } from '../../lib/push.js'
import { cn } from '../../lib/cn.js'

const CHOICES = [
  { value: 'push', label: 'Notification', hint: 'Sur le téléphone', icon: Smartphone, prefs: { digest_enabled: false, digest_push: true } },
  { value: 'email', label: 'Email', hint: 'Dans la boîte mail', icon: Mail, prefs: { digest_enabled: true, digest_push: false } },
  { value: 'both', label: 'Les deux', hint: 'Email + notification', icon: BellRing, prefs: { digest_enabled: true, digest_push: true } },
  { value: 'none', label: 'Aucun', hint: 'Désactivé', icon: BellOff, prefs: { digest_enabled: false, digest_push: false } },
]

const current = (u) => (u.digest_push ? (u.digest_enabled !== false ? 'both' : 'push') : u.digest_enabled !== false ? 'email' : 'none')

/**
 * Récapitulatif du matin : relances du jour et en retard, contrats à renouveler, devis sans réponse.
 * Chacun choisit comment le recevoir. pushVersion : change quand les notifications de l'appareil sont (dés)activées.
 */
export default function DigestSettings({ pushVersion, onPushEnabled }) {
  const { user, setUser } = useAuth()
  const [devices, setDevices] = useState(null)
  const [mailConfigured, setMailConfigured] = useState(true)
  const [sending, setSending] = useState(false)
  const value = current(user)
  const wantsPush = value === 'push' || value === 'both'
  const wantsEmail = value === 'email' || value === 'both'

  useEffect(() => {
    pushService.status().then((s) => setDevices(s.devices)).catch(() => setDevices(0))
  }, [pushVersion])
  useEffect(() => {
    settingsService.get().then((s) => setMailConfigured(s.mail_configured)).catch(() => {})
  }, [])

  async function choose(choice) {
    try {
      setUser(await authService.updateMe(choice.prefs))
      toast.success(choice.value === 'none' ? 'Récapitulatif désactivé' : `Récapitulatif : ${choice.label.toLowerCase()}`)
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function activateHere() {
    try {
      await enablePush()
      toast.success('Notifications activées sur cet appareil')
      onPushEnabled?.()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function preview() {
    setSending(true)
    try {
      const r = await settingsService.digestPreview()
      toast.success(r.message, { description: `${r.overdue + r.today} relance(s), ${r.contracts} contrat(s), ${r.quotes} devis` })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-slate-800">Récapitulatif du matin</p>
        <p className="text-xs text-slate-500">Vos relances du jour et en retard, les contrats à renouveler et les devis sans réponse.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Recevoir le récapitulatif par">
        {CHOICES.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={value === c.value}
            onClick={() => value !== c.value && choose(c)}
            className={cn(
              'flex flex-col items-start gap-1 rounded-xl px-3 py-2.5 text-left ring-1 transition',
              value === c.value ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'ring-slate-200 hover:bg-slate-50',
            )}
          >
            <c.icon className={cn('size-4', value === c.value ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400')} />
            <span className="text-sm font-medium text-slate-900">{c.label}</span>
            <span className="text-[11px] leading-tight text-slate-500">{c.hint}</span>
          </button>
        ))}
      </div>

      {wantsPush && devices === 0 && (
        <div className="flex flex-col gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-amber-200 sm:flex-row sm:items-center">
          <span className="flex flex-1 gap-2"><AlertTriangle className="mt-px size-3.5 shrink-0" /> Aucun appareil n'est abonné : activez les notifications sur votre téléphone (ouvrez l'application installée, puis cette page).</span>
          <Button size="sm" onClick={activateHere}>Activer ici</Button>
        </div>
      )}
      {wantsEmail && !mailConfigured && (
        <p className="flex gap-2 text-xs text-amber-700"><AlertTriangle className="mt-px size-3.5 shrink-0" /> L'envoi d'emails n'est pas encore configuré sur le serveur : aucun email ne partira.</p>
      )}
      {value !== 'none' && (
        <Button size="sm" icon={Send} onClick={preview} loading={sending}>Recevoir un aperçu maintenant</Button>
      )}
    </div>
  )
}
