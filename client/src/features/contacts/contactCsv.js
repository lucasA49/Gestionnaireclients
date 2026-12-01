import { COMPANY_TYPES, SOURCES, STAGES, TEMPERATURES, CLIENT_STATUS, CONTRACT_TYPES, BILLING } from '../../lib/constants.js'

const label = (map, key) => (key ? (typeof map[key] === 'string' ? map[key] : map[key]?.label) ?? key : '')
const STAGE_LABELS = Object.fromEntries(STAGES.map((s) => [s.value, s.label]))
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
const frDateTime = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '')
const frNumber = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','))

/**
 * Champs importables / exportables.
 * aliases : en-têtes reconnus automatiquement à l'import (sans accents ni casse)
 */
export const FIELDS = [
  { key: 'first_name', label: 'Prénom', aliases: ['prenom', 'first name', 'firstname', 'given name'] },
  { key: 'last_name', label: 'Nom', aliases: ['nom', 'last name', 'lastname', 'surname', 'nom de famille', 'family name'] },
  { key: 'full_name', label: 'Nom complet (prénom + nom)', importOnly: true, aliases: ['nom complet', 'full name', 'name', 'contact', 'interlocuteur'] },
  { key: 'job_title', label: 'Fonction', aliases: ['fonction', 'poste', 'job title', 'title', 'titre'] },
  { key: 'email', label: 'Email', aliases: ['email', 'e mail', 'mail', 'adresse email', 'courriel'] },
  { key: 'phone', label: 'Téléphone', aliases: ['telephone', 'tel', 'phone', 'mobile', 'portable', 'numero'] },
  { key: 'company', label: 'Entreprise', aliases: ['entreprise', 'societe', 'company', 'raison sociale', 'organisation', 'organization'] },
  { key: 'company_type', label: "Type d'entreprise", enum: COMPANY_TYPES, aliases: ['type d entreprise', 'type entreprise', 'taille'] },
  { key: 'sector', label: 'Secteur', aliases: ['secteur', 'secteur d activite', 'industry', 'activite'] },
  { key: 'website', label: 'Site web', aliases: ['site web', 'site', 'website', 'url'] },
  { key: 'siret', label: 'SIRET', aliases: ['siret', 'siren'] },
  { key: 'address', label: 'Adresse', aliases: ['adresse', 'address', 'rue'] },
  { key: 'postal_code', label: 'Code postal', aliases: ['code postal', 'cp', 'postal code', 'zip'] },
  { key: 'city', label: 'Ville', aliases: ['ville', 'city', 'commune'] },
  { key: 'source', label: 'Source', enum: SOURCES, aliases: ['source', 'origine', 'provenance'] },
  { key: 'pipeline_stage', label: 'Étape', enum: STAGE_LABELS, prospect: true, aliases: ['etape', 'stage', 'statut prospect'] },
  { key: 'temperature', label: 'Température', enum: TEMPERATURES, prospect: true, aliases: ['temperature', 'chaleur', 'priorite'] },
  { key: 'estimated_value', label: 'Valeur estimée (€ HT)', number: true, prospect: true, aliases: ['valeur estimee', 'valeur', 'montant estime', 'budget'] },
  { key: 'next_follow_up_at', label: 'Prochaine relance', datetime: true, aliases: ['prochaine relance', 'relance', 'date de relance'] },
  { key: 'next_follow_up_note', label: 'Objet de la relance', aliases: ['objet de la relance', 'objet relance'] },
  { key: 'client_status', label: 'Statut client', enum: CLIENT_STATUS, client: true, aliases: ['statut client', 'statut'] },
  { key: 'contract_type', label: 'Type de contrat', enum: CONTRACT_TYPES, client: true, aliases: ['type de contrat', 'contrat'] },
  { key: 'contract_start', label: 'Début du contrat', date: true, client: true, aliases: ['debut du contrat', 'debut contrat', 'date de debut'] },
  { key: 'contract_end', label: 'Fin du contrat', date: true, client: true, aliases: ['fin du contrat', 'fin contrat', 'date de fin', 'echeance'] },
  { key: 'contract_amount', label: 'Montant du contrat (€ HT)', number: true, client: true, aliases: ['montant du contrat', 'montant contrat', 'montant'] },
  { key: 'billing_frequency', label: 'Facturation', enum: BILLING, client: true, aliases: ['facturation', 'frequence', 'periodicite'] },
  { key: 'auto_renew', label: 'Reconduction tacite', bool: true, client: true, aliases: ['reconduction tacite', 'reconduction', 'renouvellement auto'] },
  { key: 'notice_days', label: 'Préavis (jours)', number: true, client: true, aliases: ['preavis', 'preavis jours'] },
  { key: 'tags', label: 'Étiquettes', list: true, aliases: ['etiquettes', 'etiquette', 'tags', 'tag', 'labels', 'categories', 'segments'] },
  { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'commentaire', 'commentaires', 'remarques'] },
]

export const fieldsFor = (kind) => FIELDS.filter((f) => !(kind === 'prospect' && f.client) && !(kind === 'client' && f.prospect))

/** Associe automatiquement chaque colonne du fichier à un champ */
export function guessMapping(headers, kind) {
  const fields = fieldsFor(kind)
  const used = new Set()
  return headers.map((h) => {
    const n = norm(h)
    const f = fields.find((x) => !used.has(x.key) && (norm(x.label) === n || x.aliases.includes(n)))
    if (f) used.add(f.key)
    return f?.key ?? ''
  })
}

// Valeur d'une liste fermée : accepte le code (« pme ») ou le libellé (« PME (10 – 249) »)
function enumValue(map, raw) {
  const n = norm(raw)
  if (!n) return null
  for (const [key, v] of Object.entries(map)) {
    const l = typeof v === 'string' ? v : v.label
    if (norm(key) === n || norm(l) === n || norm(l).startsWith(`${n} `)) return key
  }
  return raw // valeur inconnue : le serveur signalera la ligne
}

function dateValue(raw) {
  const v = raw.trim()
  if (!v) return null
  let m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? m[0] : v
}

function dateTimeValue(raw) {
  const v = raw.trim()
  if (!v) return null
  const d = dateValue(v)
  const t = v.match(/(\d{1,2})[:h](\d{2})/)
  const local = new Date(`${d}T${t ? `${t[1].padStart(2, '0')}:${t[2]}` : '10:00'}:00`)
  return Number.isNaN(local.getTime()) ? v : local.toISOString()
}

/** Transforme les lignes du fichier en contacts prêts à envoyer au serveur */
export function buildRows(rows, mapping) {
  return rows.map((cells) => {
    const out = {}
    mapping.forEach((key, i) => {
      if (!key) return
      const raw = (cells[i] ?? '').trim()
      if (!raw) return
      const f = FIELDS.find((x) => x.key === key)
      if (key === 'full_name') {
        const [first, ...rest] = raw.split(/\s+/)
        out.first_name ??= first
        if (rest.length) out.last_name ??= rest.join(' ')
      } else if (f.enum) out[key] = enumValue(f.enum, raw)
      else if (f.date) out[key] = dateValue(raw)
      else if (f.datetime) out[key] = dateTimeValue(raw)
      else if (f.bool) out[key] = /^(oui|yes|true|vrai|1|x)$/i.test(raw)
      else out[key] = raw
    })
    return out
  })
}

/** Lignes d'export (en-têtes lisibles, valeurs au format français) */
export function exportRows(contacts, kind) {
  const fields = fieldsFor(kind).filter((f) => !f.importOnly)
  const header = [...fields.map((f) => f.label), 'Responsable', 'Créé le']
  const rows = contacts.map((c) => [
    ...fields.map((f) => {
      const v = c[f.key]
      if (f.enum) return label(f.enum, v)
      if (f.date) return frDate(v)
      if (f.datetime) return frDateTime(v)
      if (f.number) return frNumber(v)
      if (f.bool) return v ? 'Oui' : 'Non'
      if (f.list) return (v ?? []).map((t) => t.name).join(', ')
      return v ?? ''
    }),
    c.owner_name ?? '',
    frDate(c.created_at?.slice?.(0, 10)),
  ])
  return [header, ...rows]
}
