import { useState } from 'react'
import { toast } from 'sonner'
import { BellRing, Send } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Select, Toggle } from '../../components/ui/Form.jsx'
import { settingsService } from '../../services/index.js'

const HOURS = Array.from({ length: 17 }, (_, i) => i + 5).map((h) => ({ value: String(h), label: `${h} h` }))

/** Réglages du récapitulatif quotidien par email (champs liés au formulaire des paramètres) */
export default function AlertsCard({ form, set, mailConfigured }) {
  const [sending, setSending] = useState(false)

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
    <Card>
      <CardHeader
        icon={BellRing}
        title="Alertes automatiques"
        description="Un récapitulatif chaque matin, par email ou notification"
        action={<Button size="sm" icon={Send} onClick={preview} loading={sending}>Recevoir un aperçu</Button>}
      />
      <div className="space-y-4 p-5">
        <Toggle
          checked={!!form.alerts_enabled}
          onChange={set('alerts_enabled')}
          label="Envoyer le récapitulatif quotidien"
          description="Relances du jour et en retard, contrats bientôt échus, devis sans réponse. Chacun reçoit ses contacts et ceux non attribués, et choisit dans Mon compte : email, notification sur le téléphone, les deux ou aucun."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Heure d'envoi">
            <Select value={String(form.alert_hour)} onChange={set('alert_hour')} options={HOURS} disabled={!form.alerts_enabled} />
          </Field>
          <Field label="Fin de contrat" hint="Prévenir … jours avant">
            <Input type="number" min="1" max="365" value={form.contract_alert_days} onChange={set('contract_alert_days')} suffix="j" disabled={!form.alerts_enabled} />
          </Field>
          <Field label="Devis sans réponse" hint="Signaler après … jours">
            <Input type="number" min="1" max="90" value={form.quote_reminder_days} onChange={set('quote_reminder_days')} suffix="j" disabled={!form.alerts_enabled} />
          </Field>
        </div>
        {!mailConfigured && <p className="text-xs text-amber-700">L'envoi d'emails n'est pas configuré (variables SMTP) : seules les notifications sur téléphone partiront.</p>}
      </div>
    </Card>
  )
}
