// Taux de TVA français, avec un libellé explicite
export const VAT_OPTIONS = [
  { value: '20', label: '20 %', name: 'Taux normal', hint: 'Cas général : développement, design, hébergement, maintenance, conseil, logiciels' },
  { value: '10', label: '10 %', name: 'Taux intermédiaire', hint: 'Restauration, travaux de rénovation, transport de voyageurs' },
  { value: '5.5', label: '5,5 %', name: 'Taux réduit', hint: 'Livres (y compris numériques), produits alimentaires, travaux d’économie d’énergie' },
  { value: '2.1', label: '2,1 %', name: 'Taux particulier', hint: 'Presse, médicaments remboursables' },
  { value: '0', label: '0 %', name: 'Sans TVA', hint: 'Client professionnel dans l’UE (autoliquidation) ou client hors UE — ajoutez la mention légale dans les notes' },
]

export const vatLabel = (rate) => `${String(Number(rate)).replace('.', ',')} %`

export const vatSelectOptions = VAT_OPTIONS.map((o) => ({ value: o.value, label: `${o.label} · ${o.name.toLowerCase()}` }))
