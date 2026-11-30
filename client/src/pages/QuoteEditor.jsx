import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Save, Eye, Download, Send, Copy, Trash2, ChevronDown, Maximize2, PencilLine, FileText, AlertTriangle } from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import { Card, CardHeader } from '../components/ui/Card.jsx'
import { Field, Input, Select, Textarea } from '../components/ui/Form.jsx'
import { PageLoader, ErrorState } from '../components/ui/States.jsx'
import { useConfirm } from '../components/ui/Confirm.jsx'
import Badge from '../components/ui/Badge.jsx'
import Modal from '../components/ui/Modal.jsx'
import Segmented from '../components/ui/Segmented.jsx'
import { QuoteStatusBadge } from '../features/contacts/badges.jsx'
import SendQuoteModal from '../features/quotes/SendQuoteModal.jsx'
import QuotePreview from '../features/quotes/QuotePreview.jsx'
import LineItems from '../features/quotes/LineItems.jsx'
import TotalsCard from '../features/quotes/TotalsCard.jsx'
import { computeTotals } from '../features/quotes/totals.js'
import { useFetch } from '../hooks/useFetch.js'
import { quoteService, contactService, settingsService } from '../services/index.js'
import { QUOTE_STATUS, toOptions } from '../lib/constants.js'
import { money, fullName, todayIso } from '../lib/format.js'
import { cn } from '../lib/cn.js'

const newKey = () => `row-${crypto.randomUUID()}`

const addDays = (iso, days) => {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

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
  const [previewOpen, setPreviewOpen] = useState(false)
  const [mobileView, setMobileView] = useState('edit') // écrans < lg : 'edit' | 'preview'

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
  const changeItems = (next) => {
    setItems(next)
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

  // Ouvre le vrai PDF (enregistre d'abord si besoin)
  async function openPdf() {
    const win = window.open('', '_blank') // ouvert tout de suite, sinon bloqué par le navigateur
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
  const number = quote?.number ?? `${settings.quote_prefix}-${new Date(form.issue_date).getFullYear()}-····`
  const previewProps = { form, items, contact, settings, number }

  return (
    <>
      <Link to="/devis" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-slate-900">
        <ArrowLeft className="size-4" />
        Devis
      </Link>

      {/* En-tête */}
      <div className="mb-6 flex flex-col gap-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-[22px]">{isNew ? 'Nouveau devis' : quote.number}</h1>
          {!isNew && <QuoteStatusBadge status={quote.status} />}
          <span className="hidden text-lg font-semibold text-slate-400 tabular-nums lg:inline">{money(totals.total_ttc)}</span>
          {dirty && <Badge tone="amber">Non enregistré</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <>
              <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                <Select value={quote.status} onChange={changeStatus} options={toOptions(QUOTE_STATUS)} aria-label="Statut" />
              </div>
              <Button size="icon" variant="ghost" icon={Copy} onClick={duplicate} title="Dupliquer" aria-label="Dupliquer" />
              <Button size="icon" variant="danger-ghost" icon={Trash2} onClick={remove} title="Supprimer" aria-label="Supprimer" />
              <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
              <div className="flex w-full gap-2 sm:w-auto">
                <Button icon={Download} href={quoteService.pdfUrl(id, true)} disabled={dirty} className="flex-1 sm:flex-none">PDF</Button>
                <Button icon={Send} onClick={openSend} className="flex-1 sm:flex-none">Envoyer</Button>
              </div>
            </>
          )}
          {/* Sur mobile, « Enregistrer » est dans la barre fixe du bas */}
          <div className="hidden lg:block">
            <Button variant="primary" icon={Save} onClick={save} loading={saving} disabled={!dirty && !isNew}>
              Enregistrer
            </Button>
          </div>
        </div>
      </div>

      {/* Bascule édition / aperçu sur les écrans moyens */}
      <div className="mb-4 lg:hidden">
        <Segmented
          value={mobileView}
          onChange={setMobileView}
          options={[
            { value: 'edit', label: 'Édition', icon: PencilLine },
            { value: 'preview', label: 'Aperçu', icon: Eye },
          ]}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,40%)]">
        {/* ---------- Formulaire ---------- */}
        <div className={cn('min-w-0 space-y-6', mobileView === 'preview' && 'max-lg:hidden')}>
          <Card>
            <CardHeader title="Informations" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Client / prospect" required className="sm:col-span-2">
                <div className="relative">
                  <select
                    value={form.contact_id}
                    onChange={set('contact_id')}
                    className="block h-10 sm:h-9 w-full appearance-none rounded-lg border-0 bg-surface px-3 pr-9 text-base sm:text-sm text-slate-900 shadow-xs ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
                {contact && !contact.email && (
                  <span className="mt-1 block text-xs text-amber-600">Pas d'email sur cette fiche : pensez à l'ajouter pour envoyer le devis.</span>
                )}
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

          <Card>
            <CardHeader title="Prestations" description={`${items.length} ligne${items.length > 1 ? 's' : ''} · prix hors taxes`} />
            <LineItems items={items} vatExempt={vatExempt} defaultRate={settings.default_vat_rate} discountRate={form.discount_rate} onChange={changeItems} />
          </Card>

          <TotalsCard totals={totals} discountRate={form.discount_rate} onDiscountChange={set('discount_rate')} vatExempt={vatExempt} />

          <Card>
            <CardHeader title="Notes & conditions" description="Affichées en bas du devis" />
            <div className="grid gap-4 p-5">
              <Field label="Notes" hint="Périmètre, planning, hypothèses… Pour une TVA à 0 %, indiquez ici la mention légale (ex. « Autoliquidation – art. 283-2 du CGI »).">
                <Textarea rows={3} value={form.notes} onChange={set('notes')} />
              </Field>
              <Field label="Conditions de paiement">
                <Textarea rows={3} value={form.terms} onChange={set('terms')} />
              </Field>
            </div>
          </Card>
        </div>

        {/* ---------- Aperçu en direct ---------- */}
        <div className={cn('min-w-0', mobileView === 'edit' && 'max-lg:hidden')}>
          <div className="lg:sticky lg:top-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                Aperçu en direct
              </p>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" icon={Maximize2} onClick={() => setPreviewOpen(true)}>Agrandir</Button>
                <Button size="sm" variant="ghost" icon={FileText} onClick={openPdf}>PDF réel</Button>
              </div>
            </div>
            <div className="scrollbar-thin rounded-xl bg-slate-200/60 p-3 ring-1 ring-slate-200 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto sm:p-4">
              <QuotePreview {...previewProps} />
            </div>
            {!settings.company_name && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                <AlertTriangle className="mt-px size-3.5 shrink-0" />
                <span>
                  Vos coordonnées et mentions légales sont vides.{' '}
                  <Link to="/parametres" className="font-medium underline">Compléter les paramètres</Link>
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Mobile / tablette : total + aperçu + enregistrer toujours à portée de pouce */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.15)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] leading-tight text-slate-500">{vatExempt ? 'Total net' : 'Total TTC'}{dirty && <span className="text-amber-600"> · non enregistré</span>}</p>
            <p className="truncate text-lg font-semibold text-slate-900 tabular-nums">{money(totals.total_ttc)}</p>
          </div>
          <Button
            size="icon"
            icon={mobileView === 'edit' ? Eye : PencilLine}
            onClick={() => {
              setMobileView((v) => (v === 'edit' ? 'preview' : 'edit'))
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            aria-label={mobileView === 'edit' ? 'Voir l’aperçu' : 'Revenir à l’édition'}
          />
          <Button variant="primary" icon={Save} onClick={save} loading={saving} disabled={!dirty && !isNew}>
            Enregistrer
          </Button>
        </div>
      </div>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} size="xl" title="Aperçu du devis" description="Rendu identique au PDF envoyé au client">
        <div className="rounded-lg bg-slate-100 p-4">
          <QuotePreview {...previewProps} />
        </div>
      </Modal>

      {!isNew && (
        <SendQuoteModal open={sendOpen} onClose={() => setSendOpen(false)} quote={quote} settings={settings} onSent={reload} />
      )}
    </>
  )
}
