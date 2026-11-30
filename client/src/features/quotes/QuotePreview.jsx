import { useLayoutEffect, useRef, useState } from 'react'
import { computeTotals, lineHt } from './totals.js'
import { vatLabel } from './vat.js'
import { money, date, fullName } from '../../lib/format.js'

// Largeur d'une page A4 à 96 dpi : l'aperçu est dessiné à cette taille puis mis à l'échelle
const PAGE_W = 794
const PAGE_H = 1123

const num = (n) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(n) || 0)

/**
 * Aperçu du devis, fidèle au PDF généré par le serveur (server/src/services/pdfService.js).
 * Se met à jour à chaque frappe.
 */
export default function QuotePreview({ form, items, contact, settings, number }) {
  const wrapRef = useRef(null)
  const pageRef = useRef(null)
  const [scale, setScale] = useState(0.5)
  const [height, setHeight] = useState(PAGE_H)

  // Adapte l'échelle à la largeur disponible
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setScale(el.clientWidth / PAGE_W)
      setHeight(pageRef.current?.offsetHeight ?? PAGE_H)
    })
    ro.observe(el)
    if (pageRef.current) ro.observe(pageRef.current)
    return () => ro.disconnect()
  }, [])

  const accent = settings.accent_color || '#4f46e5'
  const vatExempt = settings.vat_exempt
  const t = computeTotals(items, form.discount_rate, vatExempt)
  const filledItems = items.filter((it) => it.description || Number(it.unit_price))

  const emitter = [
    [settings.legal_form, settings.owner_name].filter(Boolean).join(' · '),
    settings.address,
    [settings.postal_code, settings.city].filter(Boolean).join(' '),
    settings.email,
    settings.phone,
    settings.website,
  ].filter(Boolean)

  const recipient = contact
    ? [
        fullName(contact),
        contact.address,
        [contact.postal_code, contact.city].filter(Boolean).join(' '),
        contact.email,
        contact.siret ? `SIRET : ${contact.siret}` : null,
      ].filter(Boolean)
    : []

  const legal = [
    settings.company_name,
    settings.legal_form,
    settings.siret ? `SIRET ${settings.siret}` : null,
    settings.vat_number && !vatExempt ? `TVA ${settings.vat_number}` : null,
  ].filter(Boolean).join('  ·  ')

  const placeholder = 'rounded bg-amber-100/70 px-1 text-amber-700'

  return (
    <div ref={wrapRef} className="relative w-full overflow-hidden" style={{ height: height * scale }}>
      <div
        ref={pageRef}
        className="theme-fixed absolute top-0 left-0 origin-top-left bg-surface text-[12px] leading-snug text-slate-600 shadow-[0_1px_3px_rgba(0,0,0,0.08),0_8px_24px_-8px_rgba(0,0,0,0.12)]"
        style={{ width: PAGE_W, minHeight: PAGE_H, transform: `scale(${scale})`, fontFamily: 'Helvetica, Arial, sans-serif' }}
      >
        <div className="h-[6px]" style={{ background: accent }} />
        <div className="flex min-h-[1117px] flex-col px-[66px] pt-[60px] pb-[40px]">
          {/* En-tête */}
          <div className="flex justify-between gap-8">
            <div className="max-w-[50%]">
              <p className="text-[21px] leading-tight font-bold text-slate-900">
                {settings.company_name || <span className={placeholder}>Votre entreprise</span>}
              </p>
              <div className="mt-1.5 space-y-px">
                {emitter.map((l) => <p key={l}>{l}</p>)}
              </div>
            </div>
            <div className="text-right">
              <p className="text-[34px] leading-none font-bold" style={{ color: accent }}>DEVIS</p>
              <p className="mt-2.5 text-[13px] text-slate-900">N° {number}</p>
              <p className="mt-1">Date d'émission : {date(form.issue_date, { day: '2-digit', month: '2-digit', year: 'numeric' })}</p>
              {form.valid_until && <p>Valable jusqu'au : {date(form.valid_until, { day: '2-digit', month: '2-digit', year: 'numeric' })}</p>}
            </div>
          </div>

          {/* Destinataire */}
          <div className="mt-7 flex justify-end">
            <div className="w-[50%] rounded-lg bg-slate-100 px-5 py-4">
              <p className="text-[10px] font-bold tracking-wide text-slate-400">DESTINATAIRE</p>
              {contact ? (
                <>
                  <p className="mt-1.5 text-[13px] font-bold text-slate-900">{contact.company || fullName(contact)}</p>
                  {recipient.slice(contact.company ? 0 : 1).map((l) => <p key={l}>{l}</p>)}
                </>
              ) : (
                <p className={`mt-1.5 inline-block ${placeholder}`}>Choisissez un client</p>
              )}
            </div>
          </div>

          {form.title && <p className="mt-8 text-[14px] font-bold text-slate-900">Objet : {form.title}</p>}

          {/* Lignes */}
          <table className="mt-5 w-full border-collapse">
            <thead>
              <tr className="text-[10.5px] font-bold text-white" style={{ background: accent }}>
                <th className="px-2.5 py-2 text-left">DÉSIGNATION</th>
                <th className="w-[56px] px-2.5 py-2 text-right">QTÉ</th>
                <th className="w-[62px] px-2.5 py-2 text-left">UNITÉ</th>
                <th className="w-[96px] px-2.5 py-2 text-right">PU HT</th>
                {!vatExempt && <th className="w-[56px] px-2.5 py-2 text-right">TVA</th>}
                <th className="w-[100px] px-2.5 py-2 text-right">TOTAL HT</th>
              </tr>
            </thead>
            <tbody>
              {filledItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="border-b border-slate-200 px-2.5 py-4 text-center text-slate-400 italic">
                    Ajoutez des prestations…
                  </td>
                </tr>
              )}
              {filledItems.map((it, i) => (
                <tr key={it.key} className={`border-b border-slate-200 align-top ${i % 2 ? 'bg-slate-50' : ''}`}>
                  <td className="px-2.5 py-2.5 whitespace-pre-line text-slate-900">{it.description || <span className="text-slate-300 italic">Sans désignation</span>}</td>
                  <td className="px-2.5 py-2.5 text-right">{num(it.quantity)}</td>
                  <td className="px-2.5 py-2.5">{it.unit}</td>
                  <td className="px-2.5 py-2.5 text-right whitespace-nowrap">{money(it.unit_price)}</td>
                  {!vatExempt && <td className="px-2.5 py-2.5 text-right whitespace-nowrap">{vatLabel(it.vat_rate)}</td>}
                  <td className="px-2.5 py-2.5 text-right whitespace-nowrap">{money(lineHt(it))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totaux */}
          <div className="mt-5 ml-auto w-[300px] text-[12.5px]">
            <div className="space-y-1.5 px-2.5">
              <div className="flex justify-between"><span>Sous-total HT</span><span className="text-slate-900">{money(t.subtotal)}</span></div>
              {t.discount > 0 && (
                <>
                  <div className="flex justify-between"><span>Remise ({num(form.discount_rate)} %)</span><span className="text-slate-900">- {money(t.discount)}</span></div>
                  <div className="flex justify-between"><span>Total HT</span><span className="text-slate-900">{money(t.total_ht)}</span></div>
                </>
              )}
              {!vatExempt &&
                t.vatLines.map((l) => (
                  <div key={l.rate} className="flex justify-between">
                    <span>TVA {vatLabel(l.rate)}{t.vatLines.length > 1 && <span className="text-slate-400"> sur {money(l.base)}</span>}</span>
                    <span className="text-slate-900">{money(l.amount)}</span>
                  </div>
                ))}
            </div>
            <div className="mt-3 flex justify-between rounded-md px-3 py-2.5 text-[14px] font-bold text-white" style={{ background: accent }}>
              <span>{vatExempt ? 'Total net' : 'Total TTC'}</span>
              <span>{money(t.total_ttc)}</span>
            </div>
            {vatExempt && <p className="mt-2 text-right text-[10.5px] italic">TVA non applicable, art. 293 B du CGI</p>}
          </div>

          {/* Notes / conditions */}
          <div className="mt-7 space-y-4">
            {form.notes && (
              <div>
                <p className="font-bold text-slate-900">Notes</p>
                <p className="mt-0.5 whitespace-pre-line">{form.notes}</p>
              </div>
            )}
            {form.terms && (
              <div>
                <p className="font-bold text-slate-900">Conditions</p>
                <p className="mt-0.5 whitespace-pre-line">{form.terms}</p>
              </div>
            )}
            {settings.iban && (
              <div>
                <p className="font-bold text-slate-900">Coordonnées bancaires</p>
                <p className="mt-0.5">IBAN : {settings.iban}{settings.bic && `   ·   BIC : ${settings.bic}`}</p>
              </div>
            )}
          </div>

          <div className="mt-6 ml-auto h-[112px] w-[320px] rounded-lg border border-slate-200 px-4 py-3">
            <p className="font-bold text-slate-900">Bon pour accord</p>
            <p className="mt-0.5 text-[10.5px] text-slate-400">Date, signature et cachet, précédés de la mention « Bon pour accord »</p>
          </div>

          {/* Pied de page */}
          <div className="mt-auto flex justify-between border-t border-slate-200 pt-2 text-[10px] text-slate-400">
            <span>{legal || <span className={placeholder}>Mentions légales : renseignez vos paramètres</span>}</span>
            <span>Page 1</span>
          </div>
        </div>
      </div>
    </div>
  )
}
