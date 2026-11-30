import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Textarea, ChoiceChips } from '../../components/ui/Form.jsx'
import { templateService } from '../../services/index.js'
import { VARIABLES, EXAMPLE, fill } from './variables.js'
import { TEMPLATE_CHANNELS } from './channels.js'

const EMPTY = { name: '', channel: 'email', subject: '', body: '' }

/** Création / modification d'un modèle, avec insertion des variables et aperçu */
export default function TemplateFormModal({ open, onClose, template, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const bodyRef = useRef(null)

  useEffect(() => {
    if (open) setForm(template ? { ...EMPTY, ...Object.fromEntries(Object.entries(template).map(([k, v]) => [k, v ?? ''])) } : EMPTY)
  }, [open, template])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  // Insère {variable} à l'endroit du curseur
  function insert(key) {
    const el = bodyRef.current
    const token = `{${key}}`
    const start = el?.selectionStart ?? form.body.length
    const end = el?.selectionEnd ?? form.body.length
    setForm((f) => ({ ...f, body: f.body.slice(0, start) + token + f.body.slice(end) }))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form, subject: form.channel === 'email' ? form.subject : null }
      const saved = template ? await templateService.update(template.id, payload) : await templateService.create(payload)
      toast.success(template ? 'Modèle mis à jour' : 'Modèle créé')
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
      side
      size="lg"
      title={template ? 'Modifier le modèle' : 'Nouveau modèle'}
      description="Les variables entre accolades sont remplacées par les informations du contact"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="template-form" loading={saving}>{template ? 'Enregistrer' : 'Créer'}</Button>
        </>
      }
    >
      <form id="template-form" onSubmit={handleSubmit} className="space-y-5">
        <Field label="Nom du modèle" required>
          <Input value={form.name} onChange={set('name')} required maxLength={120} autoFocus placeholder="Relance après devis…" />
        </Field>
        <Field label="Canal">
          <ChoiceChips options={TEMPLATE_CHANNELS.map((c) => ({ ...c, clearable: false }))} value={form.channel} onChange={set('channel')} />
        </Field>
        {form.channel === 'email' && (
          <Field label="Objet de l'email">
            <Input value={form.subject} onChange={set('subject')} maxLength={200} placeholder="Votre devis {devis}" />
          </Field>
        )}
        <Field label="Message" required>
          <Textarea ref={bodyRef} rows={9} value={form.body} onChange={set('body')} required placeholder={'Bonjour {prenom},\n\n…'} />
        </Field>
        <div>
          <p className="mb-2 text-[13px] font-medium text-slate-700">Insérer une variable</p>
          <div className="flex flex-wrap gap-1.5">
            {VARIABLES.map((v) => (
              <button key={v.key} type="button" onClick={() => insert(v.key)} title={v.label} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700">
                {`{${v.key}}`}
              </button>
            ))}
          </div>
        </div>
        {form.body && (
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-100">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Aperçu avec un exemple</p>
            {form.channel === 'email' && form.subject && <p className="mb-2 text-sm font-semibold text-slate-900">{fill(form.subject, EXAMPLE)}</p>}
            <p className="text-sm whitespace-pre-line text-slate-700">{fill(form.body, EXAMPLE)}</p>
          </div>
        )}
      </form>
    </Modal>
  )
}
