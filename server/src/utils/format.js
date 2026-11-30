// Petites fonctions de mise en forme partagées (emails, journal, exports)

export const fullName = (c) => [c?.first_name, c?.last_name].filter(Boolean).join(' ')

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
export const money = (n) => eur.format(Number(n) || 0)

/** 'AAAA-MM-JJ' -> '30/11/2026' (sans passer par un objet Date : aucun décalage de fuseau) */
export const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')

/** Échappe le texte inséré dans un email HTML */
export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
