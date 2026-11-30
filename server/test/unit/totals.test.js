import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeTotals } from '../../src/models/quoteModel.js'

const items = [
  { quantity: 1, unit_price: 2500, vat_rate: 20 },
  { quantity: 10, unit_price: 15, vat_rate: 5.5 },
]

test('totaux : plusieurs taux de TVA + remise appliquée avant TVA', () => {
  assert.deepEqual(computeTotals(items, 10), { total_ht: 2385, total_tva: 457.43, total_ttc: 2842.43 })
})

test('totaux : sans remise', () => {
  assert.deepEqual(computeTotals(items, 0), { total_ht: 2650, total_tva: 508.25, total_ttc: 3158.25 })
})

test('totaux : franchise de TVA (293 B) => TTC = HT', () => {
  assert.deepEqual(computeTotals(items, 0, true), { total_ht: 2650, total_tva: 0, total_ttc: 2650 })
})

test('totaux : arrondis au centime et valeurs vides', () => {
  assert.deepEqual(computeTotals([{ quantity: 3, unit_price: 33.333, vat_rate: 20 }]), { total_ht: 100, total_tva: 20, total_ttc: 120 })
  assert.deepEqual(computeTotals([{ quantity: '', unit_price: null, vat_rate: undefined }]), { total_ht: 0, total_tva: 0, total_ttc: 0 })
  assert.deepEqual(computeTotals([]), { total_ht: 0, total_tva: 0, total_ttc: 0 })
})
