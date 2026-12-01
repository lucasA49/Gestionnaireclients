import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Select, Textarea, Toggle, ChoiceChips } from '../../components/ui/Form.jsx'
import { contactService } from '../../services/index.js'
import { COMPANY_TYPES, SOURCES, STAGES, CLIENT_STATUS, CONTRACT_TYPES, BILLING, toOptions } from '../../lib/constants.js'
import { toLocalInput, fromLocalInput } from '../../lib/format.js'
import { temperatureOptions } from './badges.jsx'
import { useTeam } from './useTeam.js'
import { useAuth } from '../auth/AuthContext.jsx'
import TagPicker from '../tags/TagPicker.jsx'

const EMPTY = {
  owner_id: '',
  tag_ids: [],
  first_name: '', last_name: '', job_title: '', email: '', phone: '',
  company: '', company_type: '', sector: '', website: '', siret: '', address: '', postal_code: '', city: '',
  source: '', pipeline_stage: 'nouveau', temperature: 'tiede', estimated_value: '',
  next_follow_up_at: '', next_follow_up_note: '',
  client_status: 'actif', contract_type: '', contract_start: '', contract_end: '', contract_amount: '',
  billing_frequency: '', auto_renew: false, notice_days: '', notes: '',
}

function Section({ title, description, children }) {
  return (
    <section className="border-b border-slate-100 pb-6 last:border-0 last:pb-0">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

/**
 * Création / modification d'un contact.
 * - contact : contact existant (édition) ou null (création)
 * - kind : 'prospect' | 'client' pour une création
 */
export default function ContactFormModal({ open, onClose, contact, kind = 'prospect', onSaved }) {
  const isEdit = !!contact
  const type = contact?.kind ?? kind
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const team = useTeam()
  const { user } = useAuth()

  useEffect(() => {
    if (!open) return
    if (contact) {
      const values = { ...EMPTY }
      for (const k of Object.keys(EMPTY)) if (contact[k] !== null && contact[k] !== undefined) values[k] = contact[k]
      values.next_follow_up_at = toLocalInput(contact.next_follow_up_at)
      values.tag_ids = (contact.tags ?? []).map((t) => t.id)
      setForm(values)
    } else {
      setForm({ ...EMPTY, owner_id: user.id }) // par défaut : la personne qui crée la fiche
    }
  }, [open, contact, user.id])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form, kind: type, next_follow_up_at: fromLocalInput(form.next_follow_up_at) }
      if (type === 'prospect') {
        for (const k of ['client_status', 'contract_type', 'contract_start', 'contract_end', 'contract_amount', 'billing_frequency', 'auto_renew', 'notice_days']) delete payload[k]
      }
      const saved = isEdit ? await contactService.update(contact.id, payload) : await contactService.create(payload)
      toast.success(isEdit ? 'Modifications enregistrées' : type === 'client' ? 'Client créé' : 'Prospect ajouté')
      onSaved?.(saved)
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const title = isEdit ? 'Modifier la fiche' : type === 'client' ? 'Nouveau client' : 'Nouveau prospect'

  return (
    <Modal
      open={open}
      onClose={onClose}
      side
      size="lg"
      title={title}
      description={type === 'client' ? 'Coordonnées, entreprise et contrat' : 'Coordonnées, entreprise et suivi commercial'}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="contact-form" loading={saving}>
            {isEdit ? 'Enregistrer' : 'Créer la fiche'}
          </Button>
        </>
      }
    >
      <form id="contact-form" onSubmit={handleSubmit} className="space-y-6">
        <Section title="Interlocuteur">
          <Field label="Prénom" required>
            <Input value={form.first_name} onChange={set('first_name')} required autoFocus />
          </Field>
          <Field label="Nom" required>
            <Input value={form.last_name} onChange={set('last_name')} required />
          </Field>
          <Field label="Fonction">
            <Input value={form.job_title} onChange={set('job_title')} placeholder="Gérant, DSI, Responsable marketing…" />
          </Field>
          <Field label="Téléphone">
            <Input type="tel" value={form.phone} onChange={set('phone')} placeholder="06 12 34 56 78" />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={set('email')} placeholder="nom@entreprise.fr" />
          </Field>
          <Field label="Responsable" hint="Qui suit ce contact dans l'équipe">
            <Select value={form.owner_id ?? ''} onChange={set('owner_id')} options={team.map((u) => ({ value: u.id, label: u.name }))} placeholder="Non attribué" />
          </Field>
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Étiquettes</span>
            <TagPicker value={form.tag_ids} onChange={(ids) => setForm((f) => ({ ...f, tag_ids: ids }))} />
          </div>
        </Section>

        <Section title="Entreprise">
          <Field label="Nom de l'entreprise">
            <Input value={form.company} onChange={set('company')} />
          </Field>
          <Field label="Type d'entreprise">
            <Select value={form.company_type} onChange={set('company_type')} options={toOptions(COMPANY_TYPES)} placeholder="Sélectionner…" />
          </Field>
          <Field label="Secteur d'activité">
            <Input value={form.sector} onChange={set('sector')} placeholder="Restauration, BTP, e-commerce…" />
          </Field>
          <Field label="Site web">
            <Input value={form.website} onChange={set('website')} placeholder="https://" />
          </Field>
          <Field label="SIRET">
            <Input value={form.siret} onChange={set('siret')} />
          </Field>
          <Field label="Adresse">
            <Input value={form.address} onChange={set('address')} />
          </Field>
          <Field label="Code postal">
            <Input value={form.postal_code} onChange={set('postal_code')} />
          </Field>
          <Field label="Ville">
            <Input value={form.city} onChange={set('city')} />
          </Field>
        </Section>

        {type === 'prospect' && (
          <Section title="Prospection" description="Où en est ce prospect dans votre cycle de vente">
            <Field label="Étape du pipeline">
              <Select value={form.pipeline_stage} onChange={set('pipeline_stage')} options={STAGES} />
            </Field>
            <Field label="Source">
              <Select value={form.source} onChange={set('source')} options={toOptions(SOURCES)} placeholder="Sélectionner…" />
            </Field>
            <Field label="Température" className="sm:col-span-2">
              <ChoiceChips options={temperatureOptions} value={form.temperature} onChange={set('temperature')} />
            </Field>
            <Field label="Valeur estimée" hint="Montant HT potentiel de l'affaire">
              <Input type="number" min="0" step="any" value={form.estimated_value} onChange={set('estimated_value')} suffix="€" />
            </Field>
            <div className="hidden sm:block" />
            <Field label="Prochaine relance">
              <Input type="datetime-local" value={form.next_follow_up_at} onChange={set('next_follow_up_at')} />
            </Field>
            <Field label="Objet de la relance">
              <Input value={form.next_follow_up_note} onChange={set('next_follow_up_note')} placeholder="Rappeler pour le devis…" />
            </Field>
          </Section>
        )}

        {type === 'client' && (
          <Section title="Contrat" description="Suivi de l'engagement et des échéances">
            <Field label="Statut du client">
              <Select value={form.client_status} onChange={set('client_status')} options={toOptions(CLIENT_STATUS)} />
            </Field>
            <Field label="Type de contrat">
              <Select value={form.contract_type} onChange={set('contract_type')} options={toOptions(CONTRACT_TYPES)} placeholder="Sélectionner…" />
            </Field>
            <Field label="Début du contrat">
              <Input type="date" value={form.contract_start} onChange={set('contract_start')} />
            </Field>
            <Field label="Fin du contrat">
              <Input type="date" value={form.contract_end} onChange={set('contract_end')} />
            </Field>
            <Field label="Montant HT">
              <Input type="number" min="0" step="any" value={form.contract_amount} onChange={set('contract_amount')} suffix="€" />
            </Field>
            <Field label="Facturation">
              <Select value={form.billing_frequency} onChange={set('billing_frequency')} options={toOptions(BILLING)} placeholder="Sélectionner…" />
            </Field>
            <Field label="Préavis de résiliation">
              <Input type="number" min="0" value={form.notice_days} onChange={set('notice_days')} suffix="j" />
            </Field>
            <div className="flex items-end pb-1">
              <Toggle checked={!!form.auto_renew} onChange={set('auto_renew')} label="Reconduction tacite" description="Renouvelé automatiquement à l'échéance" />
            </div>
            <Field label="Prochain point / relance">
              <Input type="datetime-local" value={form.next_follow_up_at} onChange={set('next_follow_up_at')} />
            </Field>
            <Field label="Objet">
              <Input value={form.next_follow_up_note} onChange={set('next_follow_up_note')} placeholder="Point annuel, renouvellement…" />
            </Field>
          </Section>
        )}

        <Section title="Notes">
          <Field className="sm:col-span-2">
            <Textarea rows={4} value={form.notes} onChange={set('notes')} placeholder="Contexte, besoins, interlocuteurs clés, budget…" />
          </Field>
        </Section>
      </form>
    </Modal>
  )
}
