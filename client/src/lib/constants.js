// Libellés et couleurs des listes de choix.
// Les clés doivent rester alignées avec server/src/config/enums.js

export const COMPANY_TYPES = {
  independant: 'Indépendant / Freelance',
  tpe: 'TPE (< 10 salariés)',
  pme: 'PME (10 – 249)',
  eti: 'ETI (250 – 4 999)',
  grand_compte: 'Grand compte',
  startup: 'Startup',
  association: 'Association',
  public: 'Secteur public',
  autre: 'Autre',
}

export const SOURCES = {
  site_web: 'Site web',
  recommandation: 'Recommandation',
  linkedin: 'LinkedIn',
  salon: 'Salon / Événement',
  prospection: 'Prospection directe',
  appel_entrant: 'Appel entrant',
  reseau: 'Réseau',
  autre: 'Autre',
}

export const STAGES = [
  { value: 'nouveau', label: 'Nouveau', dot: 'bg-slate-400', tone: 'slate' },
  { value: 'contacte', label: 'Contacté', dot: 'bg-sky-500', tone: 'sky' },
  { value: 'qualifie', label: 'Qualifié', dot: 'bg-violet-500', tone: 'violet' },
  { value: 'proposition', label: 'Proposition', dot: 'bg-amber-500', tone: 'amber' },
  { value: 'negociation', label: 'Négociation', dot: 'bg-indigo-500', tone: 'indigo' },
  { value: 'perdu', label: 'Perdu', dot: 'bg-rose-500', tone: 'rose' },
]
export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.value, s]))

export const TEMPERATURES = {
  froid: { label: 'Froid', tone: 'sky' },
  tiede: { label: 'Tiède', tone: 'amber' },
  chaud: { label: 'Chaud', tone: 'rose' },
}

export const CLIENT_STATUS = {
  actif: { label: 'Actif', tone: 'emerald' },
  en_pause: { label: 'En pause', tone: 'amber' },
  resilie: { label: 'Résilié', tone: 'slate' },
}

export const CONTRACT_TYPES = {
  developpement: 'Développement / Projet',
  maintenance: 'Maintenance (TMA)',
  saas: 'Abonnement SaaS',
  hebergement: 'Hébergement',
  infogerance: 'Infogérance',
  regie: 'Régie / Conseil',
  support: 'Support',
  formation: 'Formation',
  autre: 'Autre',
}

export const BILLING = {
  ponctuel: 'Ponctuel',
  mensuel: 'Mensuel',
  trimestriel: 'Trimestriel',
  annuel: 'Annuel',
}

export const CHANNELS = {
  appel: 'Appel',
  email: 'Email',
  linkedin: 'LinkedIn',
  sms: 'SMS',
  rendez_vous: 'Rendez-vous',
  visio: 'Visio',
  autre: 'Autre',
}

export const OUTCOMES = {
  sans_reponse: { label: 'Sans réponse', tone: 'slate' },
  a_rappeler: { label: 'À rappeler', tone: 'amber' },
  interesse: { label: 'Intéressé', tone: 'emerald' },
  rdv_pris: { label: 'RDV pris', tone: 'indigo' },
  pas_interesse: { label: 'Pas intéressé', tone: 'rose' },
  autre: { label: 'Autre', tone: 'slate' },
}

export const QUOTE_STATUS = {
  brouillon: { label: 'Brouillon', tone: 'slate' },
  envoye: { label: 'Envoyé', tone: 'sky' },
  accepte: { label: 'Accepté', tone: 'emerald' },
  refuse: { label: 'Refusé', tone: 'rose' },
  expire: { label: 'Expiré', tone: 'amber' },
}

export const DOCUMENT_CATEGORIES = {
  contrat: 'Contrat',
  cahier_des_charges: 'Cahier des charges',
  devis_signe: 'Devis signé',
  facture: 'Facture',
  administratif: 'Administratif',
  visuel: 'Visuel / maquette',
  autre: 'Autre',
}

// Formats de documents acceptés (alignés avec server/src/services/fileStorage.js)
export const DOCUMENT_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'zip', 'doc', 'xls', 'txt', 'csv']
export const MAX_UPLOAD_MB = 10

export const UNITS = ['forfait', 'jour', 'heure', 'mois', 'an', 'page', 'unité', 'licence']
export const VAT_RATES = [20, 10, 5.5, 2.1, 0]

export const toOptions = (obj) =>
  Object.entries(obj).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))
