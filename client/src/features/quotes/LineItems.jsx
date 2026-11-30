import { useState } from 'react'
import { Plus, ChevronUp, ChevronDown, X, Sparkles, Info, BadgePercent, HelpCircle, Package } from 'lucide-react'
import CatalogPicker from '../catalog/CatalogPicker.jsx'
import Button from '../../components/ui/Button.jsx'
import { Select } from '../../components/ui/Form.jsx'
import { PRESETS } from './presets.js'
import { lineHt } from './totals.js'
import { VAT_OPTIONS, vatSelectOptions, vatLabel } from './vat.js'
import { UNITS } from '../../lib/constants.js'
import { money } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

const numberInput =
  'h-10 sm:h-9 w-full rounded-lg border-0 bg-surface px-2.5 text-right text-base sm:text-sm tabular-nums ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none'

function Mini({ label, children, className }) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1 block text-[11px] font-medium text-slate-500">{label}</span>
      {children}
    </label>
  )
}

// Bandeau qui explique le régime de TVA appliqué au devis
function VatBanner({ vatExempt, defaultRate, onApplyAll }) {
  const [rate, setRate] = useState(String(Number(defaultRate)))
  const [help, setHelp] = useState(false)

  if (vatExempt) {
    return (
      <div className="flex gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm ring-1 ring-emerald-100">
        <Info className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p className="text-emerald-900">
          <span className="font-medium">Franchise en base de TVA</span> — vous ne facturez pas de TVA. Le total est net et la
          mention « TVA non applicable, art. 293 B du CGI » est ajoutée automatiquement au devis.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-lg bg-indigo-50/60 px-4 py-3 text-sm ring-1 ring-indigo-100">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex flex-1 items-center gap-2 text-indigo-950">
          <BadgePercent className="size-4 shrink-0 text-indigo-500" />
          <span>
            Saisissez vos prix <strong>hors taxes (HT)</strong> : la TVA est calculée automatiquement, ligne par ligne.
          </span>
        </p>
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-52 sm:flex-none">
            <Select value={rate} onChange={(e) => setRate(e.target.value)} options={vatSelectOptions} aria-label="Taux à appliquer" className="sm:h-8 sm:text-[13px]" />
          </div>
          <Button size="sm" onClick={() => onApplyAll(rate)} className="shrink-0">Appliquer à tout</Button>
        </div>
      </div>
      <button type="button" onClick={() => setHelp((h) => !h)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline">
        <HelpCircle className="size-3.5" /> Quel taux choisir ?
      </button>
      {help && (
        <ul className="mt-2 space-y-1.5 border-t border-indigo-100 pt-2.5">
          {VAT_OPTIONS.map((o) => (
            <li key={o.value} className="flex gap-2 text-xs">
              <span className="w-12 shrink-0 font-semibold text-slate-900 tabular-nums">{o.label}</span>
              <span className="text-slate-600"><span className="font-medium text-slate-800">{o.name}</span> — {o.hint}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function LineItems({ items, vatExempt, defaultRate, discountRate, onChange }) {
  const [picker, setPicker] = useState(false)
  const hasDiscount = Number(discountRate) > 0
  const update = (key, field, value) => onChange(items.map((it) => (it.key === key ? { ...it, [field]: value } : it)))
  const remove = (key) => onChange(items.filter((it) => it.key !== key))
  const move = (index, dir) => {
    const next = [...items]
    const [it] = next.splice(index, 1)
    next.splice(index + dir, 0, it)
    onChange(next)
  }
  const newRow = (preset) => ({ key: `row-${crypto.randomUUID()}`, description: '', quantity: 1, unit: 'forfait', unit_price: 0, vat_rate: defaultRate, ...preset })
  // Remplace la première ligne si elle est encore vide
  const base = () => (items.length === 1 && !items[0].description && !Number(items[0].unit_price) ? [] : items)
  const add = (preset) => onChange([...base(), newRow(preset)])
  const addFromCatalog = (picked) =>
    onChange([
      ...base(),
      ...picked.map((i) =>
        newRow({
          description: i.description ? `${i.name}\n${i.description}` : i.name,
          unit: i.unit || null,
          unit_price: Number(i.unit_price),
          vat_rate: String(Number(i.vat_rate)),
        }),
      ),
    ])

  return (
    <>
      <div className="space-y-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <VatBanner vatExempt={vatExempt} defaultRate={defaultRate} onApplyAll={(rate) => onChange(items.map((it) => ({ ...it, vat_rate: rate })))} />
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Sparkles className="size-3.5 text-indigo-500" /> Ajout rapide
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              <Package className="size-3.5" /> Depuis le catalogue
            </button>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => add({ description: p.description, quantity: p.quantity, unit: p.unit, unit_price: p.unit_price })}
                className="rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:text-indigo-700 hover:ring-indigo-200"
              >
                + {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ol className="@container divide-y divide-slate-100">
        {items.map((it, idx) => {
          const ht = lineHt(it)
          const ttc = vatExempt ? ht : ht * (1 + (Number(it.vat_rate) || 0) / 100)
          return (
            <li key={it.key} className="group flex gap-2.5 px-3 py-4 sm:gap-3 sm:px-5">
              <div className="flex flex-col items-center gap-1 pt-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500 tabular-nums">{idx + 1}</span>
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="text-slate-300 hover:text-slate-600 disabled:invisible" aria-label="Monter">
                  <ChevronUp className="size-4" />
                </button>
                <button type="button" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} className="text-slate-300 hover:text-slate-600 disabled:invisible" aria-label="Descendre">
                  <ChevronDown className="size-4" />
                </button>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex gap-2">
                  <textarea
                    rows={1}
                    value={it.description}
                    onChange={(e) => update(it.key, 'description', e.target.value)}
                    placeholder="Désignation de la prestation (ex : Développement de l'espace client)"
                    className="field-sizing-content min-h-10 sm:min-h-9 w-full resize-none rounded-lg border-0 bg-surface px-3 py-2 text-base sm:text-sm text-slate-900 ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => remove(it.key)}
                    disabled={items.length === 1}
                    className="h-9 shrink-0 rounded-lg px-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600 disabled:invisible"
                    aria-label="Supprimer la ligne"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className={cn('grid grid-cols-2 gap-2 @lg:grid-cols-[72px_110px_1fr_1fr_auto]', vatExempt && '@lg:grid-cols-[72px_110px_1fr_auto]')}>
                  <Mini label="Quantité">
                    <input type="number" step="any" min="0" value={it.quantity} onChange={(e) => update(it.key, 'quantity', e.target.value)} className={numberInput} />
                  </Mini>
                  <Mini label="Unité">
                    <Select value={it.unit ?? ''} onChange={(e) => update(it.key, 'unit', e.target.value)} options={UNITS.map((u) => ({ value: u, label: u }))} placeholder="—" />
                  </Mini>
                  <Mini label="Prix unitaire HT">
                    <div className="relative">
                      <input type="number" step="any" value={it.unit_price} onChange={(e) => update(it.key, 'unit_price', e.target.value)} className={cn(numberInput, 'pr-7')} />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-slate-400">€</span>
                    </div>
                  </Mini>
                  {!vatExempt && (
                    <Mini label="TVA">
                      <Select value={String(Number(it.vat_rate))} onChange={(e) => update(it.key, 'vat_rate', e.target.value)} options={vatSelectOptions} />
                    </Mini>
                  )}
                  <div className="col-span-2 flex flex-col items-end justify-end rounded-lg bg-slate-50 px-3 py-1.5 @lg:col-span-1 @lg:min-w-32">
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">{money(ht)} <span className="text-[11px] font-medium text-slate-400">HT</span></span>
                    {!vatExempt && (
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {money(ttc)} TTC <span className="text-slate-400">({vatLabel(it.vat_rate)}{hasDiscount && ', avant remise'})</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-3">
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => add()}>Ajouter une ligne</Button>
        <Button size="sm" variant="ghost" icon={Package} onClick={() => setPicker(true)}>Depuis le catalogue</Button>
      </div>
      <CatalogPicker open={picker} onClose={() => setPicker(false)} onPick={addFromCatalog} />
    </>
  )
}
