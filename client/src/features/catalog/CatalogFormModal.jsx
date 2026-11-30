import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Select, Textarea, Toggle } from '../../components/ui/Form.jsx'
import { catalogService } from '../../services/index.js'
import { UNITS } from '../../lib/constants.js'
import { vatSelectOptions } from '../quotes/vat.js'

const EMPTY = { name: '', description: '', category: '', unit: 'forfait', unit_price: '', vat_rate: '20', is_active: true }

/** Création / modification d'une prestation du catalogue */
export default function CatalogFormModal({ open, onClose, item, categories = [], defaultVat = 20, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(
      item
        ? { ...EMPTY, ...Object.fromEntries(Object.entries(item).map(([k, v]) => [k, v ?? ''])), vat_rate: String(Number(item.vat_rate)), unit_price: String(item.unit_price) }
        : { ...EMPTY, vat_rate: String(Number(defaultVat)) },
    )
  }, [open, item, defaultVat])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name: form.name,
        description: form.description,
        category: form.category,
        unit: form.unit,
        unit_price: form.unit_price === '' ? 0 : form.unit_price,
        vat_rate: form.vat_rate,
        is_active: form.is_active,
      }
      const saved = item ? await catalogService.update(item.id, payload) : await catalogService.create(payload)
      toast.success(item ? 'Prestation mise à jour' : 'Prestation ajoutée au catalogue')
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
      size="lg"
      title={item ? 'Modifier la prestation' : 'Nouvelle prestation'}
      description="Elle pourra être ajoutée à vos devis en un clic"
      footer={
        <>
          <Button onClick={onClose}>Annuler</Button>
          <Button variant="primary" type="submit" form="catalog-form" loading={saving}>{item ? 'Enregistrer' : 'Ajouter'}</Button>
        </>
      }
    >
      <form id="catalog-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom" required className="sm:col-span-2">
          <Input value={form.name} onChange={set('name')} required maxLength={150} autoFocus placeholder="Site vitrine, Maintenance mensuelle…" />
        </Field>
        <Field label="Description sur le devis" className="sm:col-span-2" hint="Texte repris tel quel dans la ligne du devis">
          <Textarea rows={3} value={form.description} onChange={set('description')} placeholder="Création d'un site vitrine responsive (jusqu'à 5 pages)…" />
        </Field>
        <Field label="Catégorie" hint="Pour regrouper vos prestations">
          <Input value={form.category} onChange={set('category')} list="catalog-categories" maxLength={80} placeholder="Web, Maintenance, Conseil…" />
          <datalist id="catalog-categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
        <Field label="Unité">
          <Select value={form.unit} onChange={set('unit')} options={UNITS.map((u) => ({ value: u, label: u }))} placeholder="—" />
        </Field>
        <Field label="Prix unitaire HT">
          <Input type="number" step="any" value={form.unit_price} onChange={set('unit_price')} suffix="€" placeholder="0" />
        </Field>
        <Field label="TVA">
          <Select value={form.vat_rate} onChange={set('vat_rate')} options={vatSelectOptions} />
        </Field>
        <div className="sm:col-span-2">
          <Toggle checked={!!form.is_active} onChange={set('is_active')} label="Proposée dans les devis" description="Désactivez pour archiver une prestation sans la supprimer" />
        </div>
      </form>
    </Modal>
  )
}
