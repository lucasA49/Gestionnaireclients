import { describe, it, expect } from 'vitest'
import { computeTotals, lineHt } from '../features/quotes/totals.js'
// Calcul de référence du serveur : l'aperçu doit afficher exactement les mêmes montants que le PDF
import { computeTotals as serverTotals } from '../../../server/src/models/quoteModel.js'

const items = [
  { quantity: 1, unit_price: 2500, vat_rate: 20 },
  { quantity: 10, unit_price: 15, vat_rate: 5.5 },
]

describe('computeTotals (interface)', () => {
  it('détaille la TVA par taux, avec la base après remise', () => {
    const t = computeTotals(items, 10)
    expect(t.subtotal).toBe(2650)
    expect(t.discount).toBe(265)
    expect(t.total_ht).toBe(2385)
    expect(t.vatLines).toEqual([
      { rate: 20, base: 2250, amount: 450 },
      { rate: 5.5, base: 135, amount: 7.43 },
    ])
    expect(t.total_ttc).toBe(2842.43)
  })

  it('franchise de TVA : aucune ligne de TVA', () => {
    const t = computeTotals(items, 0, true)
    expect(t.vatLines).toEqual([])
    expect(t.total_ttc).toBe(t.total_ht)
  })

  it('accepte les valeurs saisies sous forme de texte (champs de formulaire)', () => {
    expect(computeTotals([{ quantity: '2', unit_price: '450', vat_rate: '20' }]).total_ttc).toBe(1080)
    expect(lineHt({ quantity: '', unit_price: '' })).toBe(0)
  })

  it.each([
    [items, 0, false],
    [items, 10, false],
    [items, 33.33, false],
    [items, 5, true],
    [[{ quantity: 3, unit_price: 33.333, vat_rate: 20 }, { quantity: 0.5, unit_price: 450, vat_rate: 10 }], 0, false],
    [[{ quantity: 7, unit_price: 19.99, vat_rate: 2.1 }, { quantity: 1, unit_price: 1, vat_rate: 0 }], 12.5, false],
  ])('identique au calcul du serveur (%#)', (lines, discount, exempt) => {
    const front = computeTotals(lines, discount, exempt)
    const back = serverTotals(lines, discount, exempt)
    expect({ ht: front.total_ht, tva: front.total_tva, ttc: front.total_ttc }).toEqual({ ht: back.total_ht, tva: back.total_tva, ttc: back.total_ttc })
  })
})
