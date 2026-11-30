import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { PartyPopper } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Select, Toggle } from '../../components/ui/Form.jsx'
import { contactService } from '../../services/index.js'
import { CONTRACT_TYPES, BILLING, toOptions } from '../../lib/constants.js'
import { fullName, todayIso } from '../../lib/format.js'

// Prospect gagné -> client, avec les informations du contrat signé
export default function ConvertModal({ open, onClose, contact, onSaved }) {
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm({
        contract_type: '',
        contract_start: todayIso(),
        contract_end: '',
        contract_amount: contact?.estimated_value ?? '',
        billing_frequency: '',
        auto_renew: false,
      })
    }
  }, [open, contact])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await contactService.convert(contact.id, form)
      toast.success(`${fullName(contact)} est maintenant client 🎉`)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Convertir en client"
      description="Affaire gagnée ! Renseignez le contrat signé (modifiable plus tard)."
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="success" type="submit" form="convert-form" loading={saving} icon={PartyPopper}>
            Convertir
          </Button>
        </>
      }
    >
      <form id="convert-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Type de contrat" className="sm:col-span-2">
          <Select value={form.contract_type ?? ''} onChange={set('contract_type')} options={toOptions(CONTRACT_TYPES)} placeholder="Sélectionner…" />
        </Field>
        <Field label="Début">
          <Input type="date" value={form.contract_start ?? ''} onChange={set('contract_start')} />
        </Field>
        <Field label="Fin">
          <Input type="date" value={form.contract_end ?? ''} onChange={set('contract_end')} />
        </Field>
        <Field label="Montant HT">
          <Input type="number" min="0" step="any" value={form.contract_amount ?? ''} onChange={set('contract_amount')} suffix="€" />
        </Field>
        <Field label="Facturation">
          <Select value={form.billing_frequency ?? ''} onChange={set('billing_frequency')} options={toOptions(BILLING)} placeholder="Sélectionner…" />
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={!!form.auto_renew} onChange={set('auto_renew')} label="Reconduction tacite" />
        </div>
      </form>
    </Modal>
  )
}
