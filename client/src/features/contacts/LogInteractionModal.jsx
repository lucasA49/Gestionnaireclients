import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Select, Textarea, ChoiceChips } from '../../components/ui/Form.jsx'
import { contactService } from '../../services/index.js'
import { OUTCOMES, STAGES, toOptions } from '../../lib/constants.js'
import { toLocalInput, fromLocalInput, fullName } from '../../lib/format.js'
import { channelOptions } from './badges.jsx'
import { cn } from '../../lib/cn.js'

const QUICK_DELAYS = [
  { label: '+2 jours', days: 2 },
  { label: '+1 semaine', days: 7 },
  { label: '+2 semaines', days: 14 },
  { label: '+1 mois', days: 30 },
]

function inDays(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(10, 0, 0, 0)
  return toLocalInput(d.toISOString())
}

/**
 * Enregistre une relance effectuée (canal, date, résultat, notes)
 * et planifie la suivante en une seule action.
 */
export default function LogInteractionModal({ open, onClose, contact, onSaved, initial }) {
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm({
        channel: 'appel',
        occurred_at: toLocalInput(new Date().toISOString()),
        outcome: '',
        notes: '',
        plan: true,
        next_follow_up_at: inDays(7),
        next_follow_up_note: '',
        pipeline_stage: contact?.pipeline_stage ?? '',
        ...initial, // pré-rempli depuis « Écrire un message » (canal, compte rendu)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contact])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        channel: form.channel,
        outcome: form.outcome || null,
        notes: form.notes,
        occurred_at: fromLocalInput(form.occurred_at),
        next_follow_up_at: form.plan ? fromLocalInput(form.next_follow_up_at) : null,
        next_follow_up_note: form.plan ? form.next_follow_up_note : null,
      }
      if (contact.kind === 'prospect' && form.pipeline_stage !== contact.pipeline_stage) payload.pipeline_stage = form.pipeline_stage
      await contactService.addInteraction(contact.id, payload)
      toast.success('Relance enregistrée')
      onSaved?.()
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
      size="lg"
      title="Enregistrer une relance"
      description={contact ? `${fullName(contact)}${contact.company ? ` · ${contact.company}` : ''}` : ''}
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="interaction-form" loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="interaction-form" onSubmit={handleSubmit} className="space-y-5">
        <Field label="Comment avez-vous relancé ?">
          <ChoiceChips options={channelOptions} value={form.channel} onChange={set('channel')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quand ?">
            <Input type="datetime-local" value={form.occurred_at ?? ''} onChange={set('occurred_at')} required />
          </Field>
          {contact?.kind === 'prospect' && (
            <Field label="Étape du pipeline">
              <Select value={form.pipeline_stage ?? ''} onChange={set('pipeline_stage')} options={STAGES} />
            </Field>
          )}
        </div>

        <Field label="Résultat">
          <ChoiceChips options={toOptions(OUTCOMES)} value={form.outcome} onChange={set('outcome')} />
        </Field>

        <Field label="Compte rendu">
          <Textarea rows={3} value={form.notes ?? ''} onChange={set('notes')} placeholder="Ce qui a été dit, besoins exprimés, objections…" />
        </Field>

        <div className={cn('rounded-xl p-4 ring-1 transition', form.plan ? 'bg-indigo-50/50 ring-indigo-100' : 'bg-slate-50 ring-slate-100')}>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={!!form.plan}
              onChange={(e) => setForm((f) => ({ ...f, plan: e.target.checked }))}
              className="size-4 rounded border-slate-300 text-indigo-600 accent-indigo-600"
            />
            <span className="text-sm font-medium text-slate-900">Planifier la prochaine relance</span>
          </label>
          {form.plan && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DELAYS.map((q) => (
                  <button
                    key={q.days}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, next_follow_up_at: inDays(q.days) }))}
                    className="rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-indigo-700"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input type="datetime-local" value={form.next_follow_up_at ?? ''} onChange={set('next_follow_up_at')} required />
                <Input value={form.next_follow_up_note ?? ''} onChange={set('next_follow_up_note')} placeholder="Objet : envoyer la proposition…" />
              </div>
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}
