// Même calcul que côté serveur (server/src/models/quoteModel.js)
const round = (n) => Math.round(n * 100) / 100

export function computeTotals(items, discountRate = 0, vatExempt = false) {
  const subtotal = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0)
  const factor = 1 - (Number(discountRate) || 0) / 100
  const ht = subtotal * factor
  const vatByRate = {}
  if (!vatExempt) {
    for (const it of items) {
      const line = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0) * factor
      const rate = Number(it.vat_rate) || 0
      vatByRate[rate] = (vatByRate[rate] ?? 0) + line * (rate / 100)
    }
  }
  const tva = Object.values(vatByRate).reduce((a, b) => a + b, 0)
  return {
    subtotal: round(subtotal),
    discount: round(subtotal - ht),
    total_ht: round(ht),
    vatByRate,
    total_tva: round(tva),
    total_ttc: round(ht + tva),
  }
}
