// Calcul des totaux d'un devis — module pur (aucun accès à la base), partagé par :
//  - le modèle des devis (montants enregistrés et PDF)
//  - les tests de l'interface, qui vérifient que l'aperçu affiche exactement les mêmes montants
const round = (n) => Math.round(n * 100) / 100

// Remise globale appliquée sur le HT, TVA calculée ligne par ligne
export function computeTotals(items, discountRate = 0, vatExempt = false) {
  const factor = 1 - (Number(discountRate) || 0) / 100
  let ht = 0
  let tva = 0
  for (const it of items) {
    const line = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0) * factor
    ht += line
    if (!vatExempt) tva += line * ((Number(it.vat_rate) || 0) / 100)
  }
  return { total_ht: round(ht), total_tva: round(tva), total_ttc: round(ht + tva) }
}
