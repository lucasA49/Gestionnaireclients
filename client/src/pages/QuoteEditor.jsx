import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft, Save, Eye, Download, Send, Copy, Trash2, Plus, ChevronUp, ChevronDown, X, Sparkles, User, Building2, Mail,
} from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import { Field, Input, Select, Textarea } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import Badge from '../components/ui/Badge.jsx'
import { QuoteStatusBadge } from '../features/contacts/badges.jsx'
import SendQuoteModal from '../features/quotes/SendQuoteModal.jsx'
import { computeTotals } from '../features/quotes/totals.js'
import { PRESETS } from '../features/quotes/presets.js'
import { useFetch } from '../hooks/useFetch.js'
import { quoteService, contactService, settingsService } from '../services/index.js'
import { QUOTE_STATUS, UNITS, VAT_RATES, toOptions } from '../lib/constants.js'
import { money, fullName, todayIso } from '../lib/format.js'

let keySeq = 0
const newKey = () => `row-${++keySeq}`

const addDays = (iso, days) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const numberInput =
  'h-9 w-full rounded-lg border-0 bg-white px-2.5 text-right text-sm tabular-nums ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none'

export default function QuoteEditor() {
  const { id } = useParams()
  const isNew = !id
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const confirm = useConfirm()

  const { data, loading, error, reload } = useFetch(
    () =>
      Promise.all([
        settingsService.get(),
        contactService.list(),
        isNew ? Promise.resolve(null) : quoteService.get(id),
      ]).then(([settings, contacts, quote]) => ({ settings, contacts, quote })),
    [id],
  )

  const [form, setForm] = useState(null)
  const [items, setItems] = useState([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)

  // Initialise le formulaire (nouveau devis ou devis existant)
  useEffect(() => {
    if (!data) return
    const { settings, quote } = data
    if (quote) {
      setForm({
        contact_id: quote.contact_id,
        title: quote.title ?? '',
        issue_date: quote.issue_date,
        valid_until: quote.valid_until ?? '',
        discount_rate: quote.discount_rate ?? 0,
        notes: quote.notes ?? '',
        terms: quote.terms ?? '',
      })
      setItems(quote.items.map((it) => ({ ...it, key: newKey(), unit: it.unit ?? '' })))
    } else {
      const issue = todayIso()
      setForm({
        contact_id: params.get('contact') ?? '',
        title: '',
        issue_date: issue,
        valid_until: addDays(issue, settings.quote_validity_days),
        discount_rate: 0,
        notes: '',
        terms: settings.default_terms ?? '',
      })
      setItems([{ key: newKey(), description: '', quantity: 1, unit: 'forfait', unit_price: 0, vat_rate: settings.default_vat_rate }])
    }
    setDirty(false)
  }, [data, params])

  const settings = data?.settings
  const quote = data?.quote
  const vatExempt = settings?.vat_exempt
  const totals = useMemo(() => computeTotals(items, form?.discount_rate, vatExempt), [items, form?.discount_rate, vatExempt])
  const contact = data?.contacts.find((c) => c.id === form?.contact_id)

  if (loading || (data && !form)) return <PageLoader />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setDirty(true)
  }
  const updateItem = (key, field, value) => {
    setItems((list) => list.map((it) => (it.key === key ? { ...it, [field]: value } : it)))
    setDirty(true)
  }
  const addItem = (preset) => {
    setItems((list) => {
      // Remplace la première ligne si elle est encore vide
      const base = list.length === 1 && !list[0].description && !Number(list[0].unit_price) ? [] : list
      return [...base, { key: newKey(), description: '', quantity: 1, unit: 'forfait', unit_price: 0, vat_rate: settings.default_vat_rate, ...preset }]
    })
    setDirty(true)
  }
  const removeItem = (key) => {
    setItems((list) => list.filter((it) => it.key !== key))
    setDirty(true)
  }
  const moveItem = (index, dir) => {
    setItems((list) => {
      const next = [...list]
      const [it] = next.splice(index, 1)
      next.splice(index + dir, 0, it)
      return next
    })
    setDirty(true)
  }

  async function save() {
    if (!form.contact_id) {
      toast.error('Choisissez un client ou un prospect')
      return null
    }
    setSaving(true)
    try {
      const payload = {
        ...form,
        items: items.map(({ description, quantity, unit, unit_price, vat_rate }) => ({ description, quantity, unit, unit_price, vat_rate: vatExempt ? 0 : vat_rate })),
      }
      const saved = isNew ? await quoteService.create(payload) : await quoteService.update(id, payload)
      setDirty(false)
      if (isNew) {
        toast.success(`Devis ${saved.number} créé`)
        navigate(`/devis/${saved.id}`, { replace: true })
      } else {
        toast.success('Devis enregistré')
        reload()
      }
      return saved
    } catch (err) {
      toast.error(err.message)
      return null
    } finally {
      setSaving(false)
    }
  }

  async function preview() {
    // On ouvre l'onglet tout de suite (sinon bloqué par le navigateur), puis on y charge le PDF
    const win = window.open('', '_blank')
    const saved = dirty || isNew ? await save() : quote
    if (saved && win) win.location.href = quoteService.pdfUrl(saved.id)
    else win?.close()
  }

  async function openSend() {
    if (dirty && !(await save())) return
    setSendOpen(true)
  }

  async function changeStatus(e) {
    try {
      await quoteService.setStatus(id, e.target.value)
      toast.success(`Statut : ${QUOTE_STATUS[e.target.value].label}`)
      reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function duplicate() {
    const copy = await quoteService.duplicate(id)
    toast.success(`Copie créée : ${copy.number}`)
    navigate(`/devis/${copy.id}`)
  }

  async function remove() {
    const ok = await confirm({ title: 'Supprimer ce devis ?', message: `Le devis ${quote.number} sera définitivement supprimé.`, danger: true, confirmLabel: 'Supprimer' })
    if (!ok) return
    await quoteService.remove(id)
    toast.success('Devis supprimé')
    navigate('/devis')
  }

  const prospects = data.contacts.filter((c) => c.kind === 'prospect')
  const clients = data.contacts.filter((c) => c.kind === 'client')
  const contactLabel = (c) => `${c.company ? `${c.company} — ` : ''}${fullName(c)}`

  return (
    <>
      <Link to="/devis" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-slate-900">
        <ArrowLeft className="size-4" />
        Devis
      </Link>

      {/* En-tête */}
      <div className="mb-6 flex flex-col gap-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{isNew ? 'Nouveau devis' : quote.number}</h1>
          {!isNew && <QuoteStatusBadge status={quote.status} />}
          {dirty && <Badge tone="amber">Modifications non enregistrées</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <>
              <div className="w-36">
                <Select value={quote.status} onChange={changeStatus} options={toOptions(QUOTE_STATUS)} aria-label="Statut" />
              </div>
              <Button size="icon" variant="ghost" icon={Copy} onClick={duplicate} title="Dupliquer" aria-label="Dupliquer" />
              <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={remove} title="Supprimer" aria-label="Supprimer" />
              <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
              <Button icon={Download} href={quoteService.pdfUrl(id, true)} disabled={dirty}>PDF</Button>
            </>
          )}
          <Button icon={Eye} onClick={preview}>Aperçu</Button>
          {!isNew && <Button icon={Send} onClick={openSend}>Envoyer</Button>}
          <Button variant="primary" icon={Save} onClick={save} loading={saving} disabled={!dirty && !isNew}>
            Enregistrer
          </Button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {/* Informations */}
          <Card>
            <CardHeader title="Informations" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Client / prospect" required className="sm:col-span-2">
                <div className="relative">
                  <select
                    value={form.contact_id}
                    onChange={set('contact_id')}
                    className="block h-9 w-full appearance-none rounded-lg border-0 bg-white px-3 pr-9 text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="">Sélectionner…</option>
                    {clients.length > 0 && (
                      <optgroup label="Clients">
                        {clients.map((c) => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}
                      </optgroup>
                    )}
                    {prospects.length > 0 && (
                      <optgroup label="Prospects">
                        {prospects.map((c) => <option key={c.id} value={c.id}>{contactLabel(c)}</option>)}
                      </optgroup>
                    )}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" />
                </div>
              </Field>
              <Field label="Objet du devis" className="sm:col-span-2">
                <Input value={form.title} onChange={set('title')} placeholder="Refonte du site internet, application mobile…" />
              </Field>
              <Field label="Date d'émission">
                <Input type="date" value={form.issue_date} onChange={set('issue_date')} />
              </Field>
              <Field label="Valable jusqu'au">
                <Input type="date" value={form.valid_until} onChange={set('valid_until')} />
              </Field>
            </div>
          </Card>

          {/* Lignes */}
          <Card>
            <CardHeader title="Prestations" description={`${items.length} ligne${items.length > 1 ? 's' : ''}`} />
            <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Sparkles className="size-3.5 text-indigo-500" /> Ajout rapide
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => addItem({ description: p.description, quantity: p.quantity, unit: p.unit, unit_price: p.unit_price })}
                    className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:text-indigo-700 hover:ring-indigo-200"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden grid-cols-[1fr_68px_100px_108px_84px_100px_44px] gap-2 border-b border-slate-100 px-5 py-2 text-xs font-medium text-slate-500 lg:grid">
              <span>Désignation</span>
              <span className="text-right">Qté</span>
              <span>Unité</span>
              <span className="text-right">PU HT</span>
              <span>{vatExempt ? '' : 'TVA'}</span>
              <span className="text-right">Total HT</span>
              <span />
            </div>

            <div className="divide-y divide-slate-100">
              {items.map((it, idx) => (
                <div key={it.key} className="group grid grid-cols-2 gap-2 px-5 py-3 sm:grid-cols-4 lg:grid-cols-[1fr_68px_100px_108px_84px_100px_44px] lg:items-start">
                  <textarea
                    rows={1}
                    value={it.description}
                    onChange={(e) => updateItem(it.key, 'description', e.target.value)}
                    placeholder="Description de la prestation"
                    className="field-sizing-content col-span-2 min-h-9 w-full resize-none rounded-lg border-0 bg-white px-3 py-2 text-sm ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none sm:col-span-4 lg:col-span-1"
                  />
                  <label className="lg:contents">
                    <span className="mb-1 block text-xs text-slate-500 lg:hidden">Quantité</span>
                    <input type="number" step="any" min="0" value={it.quantity} onChange={(e) => updateItem(it.key, 'quantity', e.target.value)} className={numberInput} />
                  </label>
                  <label className="lg:contents">
                    <span className="mb-1 block text-xs text-slate-500 lg:hidden">Unité</span>
                    <Select value={it.unit ?? ''} onChange={(e) => updateItem(it.key, 'unit', e.target.value)} options={UNITS.map((u) => ({ value: u, label: u }))} placeholder="—" />
                  </label>
                  <label className="lg:contents">
                    <span className="mb-1 block text-xs text-slate-500 lg:hidden">Prix unitaire HT</span>
                    <input type="number" step="any" value={it.unit_price} onChange={(e) => updateItem(it.key, 'unit_price', e.target.value)} className={numberInput} />
                  </label>
                  <label className={vatExempt ? 'invisible' : 'lg:contents'}>
                    <span className="mb-1 block text-xs text-slate-500 lg:hidden">TVA</span>
                    <Select value={String(it.vat_rate)} onChange={(e) => updateItem(it.key, 'vat_rate', e.target.value)} options={VAT_RATES.map((r) => ({ value: String(r), label: `${String(r).replace('.', ',')} %` }))} />
                  </label>
                  <p className="flex h-9 items-center justify-end text-sm font-medium text-slate-900 tabular-nums max-lg:col-span-1 max-lg:self-end">
                    {money((Number(it.quantity) || 0) * (Number(it.unit_price) || 0))}
                  </p>
                  <div className="flex h-9 items-center justify-end gap-0.5 max-lg:col-span-2 sm:max-lg:col-span-4">
                    <div className="flex flex-col opacity-0 transition group-hover:opacity-100 max-lg:opacity-100">
                      <button type="button" disabled={idx === 0} onClick={() => moveItem(idx, -1)} className="text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="Monter">
                        <ChevronUp className="size-3.5" />
                      </button>
                      <button type="button" disabled={idx === items.length - 1} onClick={() => moveItem(idx, 1)} className="text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="Descendre">
                        <ChevronDown className="size-3.5" />
                      </button>
                    </div>
                    <button type="button" onClick={() => removeItem(it.key)} disabled={items.length === 1} className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label="Supprimer la ligne">
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 py-3">
              <Button size="sm" variant="ghost" icon={Plus} onClick={() => addItem()}>Ajouter une ligne</Button>
            </div>
          </Card>

          {/* Notes & conditions */}
          <Card>
            <CardHeader title="Notes & conditions" description="Affichées en bas du devis" />
            <div className="grid gap-4 p-5">
              <Field label="Notes" hint="Détails du périmètre, planning, hypothèses…">
                <Textarea rows={3} value={form.notes} onChange={set('notes')} />
              </Field>
              <Field label="Conditions de paiement">
                <Textarea rows={3} value={form.terms} onChange={set('terms')} />
              </Field>
            </div>
          </Card>
        </div>

        {/* Récapitulatif */}
        <div className="space-y-6 xl:sticky xl:top-8 xl:self-start">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-indigo-600 to-violet-600 px-5 py-5 text-white">
              <p className="text-xs font-medium tracking-wide text-indigo-100 uppercase">{vatExempt ? 'Total net' : 'Total TTC'}</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{money(totals.total_ttc)}</p>
            </div>
            <dl className="space-y-2.5 px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Sous-total HT</dt>
                <dd className="text-slate-900 tabular-nums">{money(totals.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Remise</dt>
                <dd className="w-24">
                  <Input type="number" min="0" max="100" step="any" value={form.discount_rate} onChange={set('discount_rate')} suffix="%" className="h-8 text-right" />
                </dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Économie client</dt>
                  <dd className="tabular-nums">- {money(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-100 pt-2.5 font-medium">
                <dt className="text-slate-700">Total HT</dt>
                <dd className="text-slate-900 tabular-nums">{money(totals.total_ht)}</dd>
              </div>
              {vatExempt ? (
                <p className="text-xs text-slate-500 italic">TVA non applicable, art. 293 B du CGI</p>
              ) : (
                Object.entries(totals.vatByRate).filter(([, v]) => v).map(([rate, v]) => (
                  <div key={rate} className="flex justify-between">
                    <dt className="text-slate-500">TVA {String(rate).replace('.', ',')} %</dt>
                    <dd className="text-slate-900 tabular-nums">{money(v)}</dd>
                  </div>
                ))
              )}
            </dl>
          </Card>

          {contact && (
            <Card>
              <CardHeader title="Destinataire" />
              <div className="space-y-2 px-5 py-4 text-sm">
                {contact.company && <p className="flex items-center gap-2 font-medium text-slate-900"><Building2 className="size-4 text-slate-400" />{contact.company}</p>}
                <p className="flex items-center gap-2 text-slate-700"><User className="size-4 text-slate-400" />{fullName(contact)}</p>
                {contact.email ? (
                  <p className="flex items-center gap-2 text-slate-700"><Mail className="size-4 text-slate-400" />{contact.email}</p>
                ) : (
                  <p className="text-xs text-amber-600">Pas d'email renseigné pour ce contact</p>
                )}
                <Link to={`/contacts/${contact.id}`} className="inline-block pt-1 text-xs font-medium text-indigo-600 hover:underline">
                  Voir la fiche →
                </Link>
              </div>
            </Card>
          )}

          {!settings.company_name && (
            <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
              Renseignez les informations de votre entreprise (SIRET, adresse…) pour qu'elles apparaissent sur vos devis.{' '}
              <Link to="/parametres" className="font-medium underline">Paramètres</Link>
            </div>
          )}
        </div>
      </div>

      {!isNew && (
        <SendQuoteModal open={sendOpen} onClose={() => setSendOpen(false)} quote={quote} settings={settings} onSent={reload} />
      )}
    </>
  )
}
