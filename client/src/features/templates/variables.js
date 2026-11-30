import { fullName, date } from '../../lib/format.js'

// Variables utilisables dans les modèles de messages
export const VARIABLES = [
  { key: 'prenom', label: 'Prénom du contact', example: 'Élodie' },
  { key: 'nom', label: 'Nom du contact', example: 'Martin' },
  { key: 'nom_complet', label: 'Prénom et nom', example: 'Élodie Martin' },
  { key: 'entreprise', label: 'Entreprise du contact', example: 'Boulangerie Martin' },
  { key: 'fonction', label: 'Fonction du contact', example: 'Gérante' },
  { key: 'ville', label: 'Ville du contact', example: 'Angers' },
  { key: 'devis', label: 'Numéro du dernier devis', example: 'DEV-2026-0012' },
  { key: 'fin_contrat', label: 'Date de fin de contrat', example: '30 juin 2027' },
  { key: 'mon_nom', label: 'Votre nom', example: 'Lucas' },
  { key: 'mon_entreprise', label: 'Votre entreprise', example: 'Mon Studio' },
]

export const EXAMPLE = Object.fromEntries(VARIABLES.map((v) => [v.key, v.example]))

/** Valeurs des variables pour un contact donné */
export function variablesFor(contact, { user, settings } = {}) {
  const lastQuote = contact?.quotes?.[0]
  return {
    prenom: contact?.first_name ?? '',
    nom: contact?.last_name ?? '',
    nom_complet: fullName(contact),
    entreprise: contact?.company ?? '',
    fonction: contact?.job_title ?? '',
    ville: contact?.city ?? '',
    devis: lastQuote?.number ?? '',
    fin_contrat: contact?.contract_end ? date(contact.contract_end, { day: 'numeric', month: 'long', year: 'numeric' }) : '',
    mon_nom: user?.name ?? '',
    mon_entreprise: settings?.company_name ?? '',
  }
}

/** Remplace {variable} par sa valeur ; les variables inconnues restent visibles */
export const fill = (text, vars) => String(text ?? '').replace(/\{([a-z_]+)\}/g, (m, k) => (k in vars ? vars[k] : m))

/** Variables sans valeur pour ce contact (à compléter avant envoi) */
export const missingVariables = (text, vars) =>
  [...new Set([...String(text ?? '').matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]))].filter((k) => k in vars && !vars[k])
