import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Save, Building2, MapPin, Landmark, FileText, Mail, CheckCircle2, Info } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import { Field, Input, Select, Textarea, Toggle } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState } from '../components/ui/States.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { settingsService } from '../services/index.js'
import { VAT_RATES } from '../lib/constants.js'
import BackupsCard from '../features/settings/BackupsCard.jsx'

const LEGAL_FORMS = ['Micro-entreprise', 'EI', 'EURL', 'SASU', 'SAS', 'SARL', 'SA', 'Association'].map((v) => ({ value: v, label: v }))

export default function Settings() {
  const { data, loading, error, reload } = useFetch(() => settingsService.get(), [])
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) setForm(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? ''])))
  }, [data])

  if (loading || (data && !form)) return <PageLoader />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      await settingsService.update(form)
      toast.success('Paramètres enregistrés')
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <PageHeader
        title="Paramètres"
        description="Les informations de votre entreprise, utilisées sur vos devis"
        actions={<Button variant="primary" icon={Save} type="submit" loading={saving}>Enregistrer</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader icon={Building2} title="Entreprise" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Nom commercial" className="sm:col-span-2">
              <Input value={form.company_name} onChange={set('company_name')} placeholder="Mon Studio Digital" />
            </Field>
            <Field label="Forme juridique">
              <Select value={form.legal_form} onChange={set('legal_form')} options={LEGAL_FORMS} placeholder="Sélectionner…" />
            </Field>
            <Field label="Dirigeant / signataire">
              <Input value={form.owner_name} onChange={set('owner_name')} />
            </Field>
            <Field label="SIRET">
              <Input value={form.siret} onChange={set('siret')} placeholder="14 chiffres" />
            </Field>
            <Field label="N° TVA intracommunautaire">
              <Input value={form.vat_number} onChange={set('vat_number')} placeholder="FR…" disabled={form.vat_exempt} />
            </Field>
            <div className="sm:col-span-2">
              <Toggle
                checked={!!form.vat_exempt}
                onChange={set('vat_exempt')}
                label="Franchise en base de TVA"
                description="Micro-entreprise : les devis afficheront « TVA non applicable, art. 293 B du CGI »"
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={MapPin} title="Coordonnées" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Adresse" className="sm:col-span-2">
              <Input value={form.address} onChange={set('address')} />
            </Field>
            <Field label="Code postal">
              <Input value={form.postal_code} onChange={set('postal_code')} />
            </Field>
            <Field label="Ville">
              <Input value={form.city} onChange={set('city')} />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={set('email')} />
            </Field>
            <Field label="Téléphone">
              <Input value={form.phone} onChange={set('phone')} />
            </Field>
            <Field label="Site web" className="sm:col-span-2">
              <Input value={form.website} onChange={set('website')} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader icon={FileText} title="Devis" />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label="Préfixe de numérotation" hint={`Ex : ${form.quote_prefix || 'DEV'}-${new Date().getFullYear()}-0001`}>
              <Input value={form.quote_prefix} onChange={set('quote_prefix')} maxLength={10} />
            </Field>
            <Field label="Validité par défaut">
              <Input type="number" min="1" value={form.quote_validity_days} onChange={set('quote_validity_days')} suffix="j" />
            </Field>
            <Field label="TVA par défaut">
              <Select value={String(form.default_vat_rate)} onChange={set('default_vat_rate')} options={VAT_RATES.map((r) => ({ value: String(r), label: `${String(r).replace('.', ',')} %` }))} />
            </Field>
            <Field label="Couleur des devis" className="sm:col-span-3">
              <div className="flex items-center gap-3">
                <input type="color" value={form.accent_color || '#4f46e5'} onChange={set('accent_color')} className="h-9 w-14 cursor-pointer rounded-lg border-0 bg-white p-1 ring-1 ring-slate-200" />
                <div className="flex gap-1.5">
                  {['#4f46e5', '#0ea5e9', '#059669', '#e11d48', '#0f172a', '#d97706'].map((c) => (
                    <button key={c} type="button" onClick={() => set('accent_color')(c)} className="size-7 rounded-full ring-2 ring-white ring-offset-1 ring-offset-slate-200 transition hover:scale-110" style={{ background: c }} aria-label={c} />
                  ))}
                </div>
              </div>
            </Field>
            <Field label="Conditions par défaut" className="sm:col-span-3">
              <Textarea rows={3} value={form.default_terms} onChange={set('default_terms')} />
            </Field>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader icon={Landmark} title="Coordonnées bancaires" description="Affichées sur les devis pour faciliter le paiement" />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <Field label="IBAN" className="sm:col-span-2">
                <Input value={form.iban} onChange={set('iban')} placeholder="FR76 …" />
              </Field>
              <Field label="BIC">
                <Input value={form.bic} onChange={set('bic')} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader icon={Mail} title="Envoi des devis par email" />
            <div className="p-5">
              {data.mail_configured ? (
                <p className="flex items-center gap-2 text-sm text-emerald-700">
                  <CheckCircle2 className="size-4" /> Envoi direct activé : les devis partent en pièce jointe depuis l'application.
                </p>
              ) : (
                <div className="flex gap-3 text-sm text-slate-600">
                  <Info className="mt-0.5 size-4 shrink-0 text-sky-500" />
                  <div>
                    <p>
                      Non configuré. Renseignez <code className="rounded bg-slate-100 px-1 text-xs">SMTP_HOST</code>, <code className="rounded bg-slate-100 px-1 text-xs">SMTP_USER</code>, <code className="rounded bg-slate-100 px-1 text-xs">SMTP_PASS</code>… dans <code className="rounded bg-slate-100 px-1 text-xs">server/.env</code> puis redémarrez l'API.
                    </p>
                    <p className="mt-1 text-slate-500">En attendant, vous pouvez télécharger le PDF et l'envoyer depuis votre messagerie.</p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <BackupsCard />
      </div>
    </form>
  )
}
