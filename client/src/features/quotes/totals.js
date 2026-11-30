// Même calcul que côté serveur (server/src/models/quoteModel.js)
// Les prix sont saisis HT ; la remise globale s'applique au HT avant TVA.
const round = (n) => Math.round(n * 100) / 100

export const lineHt = (it) => (Number(it.quantity) || 0) * (Number(it.unit_price) || 0)

export function computeTotals(items, discountRate = 0, vatExempt = false) {
  const subtotal = items.reduce((s, it) => s + lineHt(it), 0)
  const factor = 1 - (Number(discountRate) || 0) / 100
  const ht = subtotal * factor

  // TVA regroupée par taux : base HT (après remise) + montant
  const byRate = new Map()
  if (!vatExempt) {
    for (const it of items) {
      const rate = Number(it.vat_rate) || 0
      const base = lineHt(it) * factor
      const cur = byRate.get(rate) ?? { rate, base: 0, amount: 0 }
      cur.base += base
      cur.amount += base * (rate / 100)
      byRate.set(rate, cur)
    }
  }
  const vatLines = [...byRate.values()]
    .filter((l) => l.base !== 0)
    .sort((a, b) => b.rate - a.rate)
    .map((l) => ({ rate: l.rate, base: round(l.base), amount: round(l.amount) }))
  const tva = vatLines.reduce((s, l) => s + l.amount, 0)

  return {
    subtotal: round(subtotal),
    discount: round(subtotal - ht),
    total_ht: round(ht),
    vatLines,
    total_tva: round(tva),
    total_ttc: round(ht + tva),
  }
}
