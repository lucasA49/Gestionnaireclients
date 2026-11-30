import { Card } from '../../components/ui/Card.jsx'
import { Input } from '../../components/ui/Form.jsx'
import { vatLabel } from './vat.js'
import { money } from '../../lib/format.js'

function Row({ label, sub, value, className = '' }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${className}`}>
      <dt className="text-slate-600">
        {label}
        {sub && <span className="block text-[11px] text-slate-400">{sub}</span>}
      </dt>
      <dd className="text-slate-900 tabular-nums">{value}</dd>
    </div>
  )
}

// Récapitulatif : du HT au TTC, étape par étape
export default function TotalsCard({ totals: t, discountRate, onDiscountChange, vatExempt }) {
  return (
    <Card className="overflow-hidden">
      <dl className="space-y-2.5 px-5 py-4 text-sm">
        <Row label="Total des prestations" sub="Hors taxes, avant remise" value={money(t.subtotal)} />
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-600">Remise commerciale</dt>
          <dd className="flex items-center gap-2">
            {t.discount > 0 && <span className="whitespace-nowrap text-emerald-700 tabular-nums">- {money(t.discount)}</span>}
            <div className="w-20">
              <Input type="number" min="0" max="100" step="any" value={discountRate} onChange={onDiscountChange} suffix="%" className="h-8 text-right" />
            </div>
          </dd>
        </div>
        <Row label="Total HT" value={money(t.total_ht)} className="border-t border-slate-100 pt-2.5 font-medium" />
        {vatExempt ? (
          <Row label="TVA" sub="Franchise en base — art. 293 B du CGI" value="0,00 €" />
        ) : t.vatLines.length === 0 ? (
          <Row label="TVA" value={money(0)} />
        ) : (
          t.vatLines.map((l) => (
            <Row key={l.rate} label={`TVA ${vatLabel(l.rate)}`} sub={`calculée sur ${money(l.base)} HT`} value={money(l.amount)} />
          ))
        )}
      </dl>
      <div className="flex items-center justify-between bg-gradient-to-br from-indigo-600 to-violet-600 px-5 py-4 text-white">
        <div>
          <p className="text-sm font-semibold">{vatExempt ? 'Total net' : 'Total TTC'}</p>
          <p className="text-xs text-indigo-100">Montant payé par le client</p>
        </div>
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{money(t.total_ttc)}</p>
      </div>
    </Card>
  )
}
