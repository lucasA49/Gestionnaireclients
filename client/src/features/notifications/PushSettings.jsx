import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BellRing, Send } from 'lucide-react'
import Button from '../../components/ui/Button.jsx'
import { Toggle } from '../../components/ui/Form.jsx'
import { pushService } from '../../services/index.js'
import { pushBlocker, currentSubscription, enablePush, disablePush } from '../../lib/push.js'

/** Notifications push sur cet appareil : rappel à l'heure de chaque relance */
export default function PushSettings({ onChanged, version }) {
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [devices, setDevices] = useState(0)
  const blocker = pushBlocker()

  useEffect(() => {
    currentSubscription().then((s) => setEnabled(Boolean(s))).catch(() => {})
    pushService.status().then((s) => setDevices(s.devices)).catch(() => {})
  }, [version])

  async function toggle(value) {
    setBusy(true)
    try {
      if (value) {
        await enablePush()
        toast.success('Notifications activées sur cet appareil')
      } else {
        await disablePush()
        toast.success('Notifications désactivées sur cet appareil')
      }
      setEnabled(value)
      setDevices((await pushService.status()).devices)
      onChanged?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    try {
      await pushService.test()
      toast.success('Notification de test envoyée')
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-3">
      <div className={busy ? 'pointer-events-none opacity-60' : ''}>
        <Toggle
          checked={enabled}
          onChange={toggle}
          label="Notifications sur cet appareil"
          description="Rappel à l'heure de chaque relance planifiée, et récapitulatif du matin si vous le choisissez ci-dessous."
        />
      </div>
      {blocker && !enabled && <p className="flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200"><BellRing className="mt-px size-3.5 shrink-0" /> {blocker}</p>}
      {enabled && (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" icon={Send} onClick={test}>Envoyer une notification de test</Button>
          <span className="text-xs text-slate-500">{devices} appareil{devices > 1 ? 's' : ''} enregistré{devices > 1 ? 's' : ''}</span>
        </div>
      )}
    </div>
  )
}
