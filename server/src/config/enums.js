// Valeurs autorisées — doivent rester alignées avec client/src/lib/constants.js
export const ENUMS = {
  kind: ['prospect', 'client'],
  company_type: ['independant', 'tpe', 'pme', 'eti', 'grand_compte', 'startup', 'association', 'public', 'autre'],
  source: ['site_web', 'recommandation', 'linkedin', 'salon', 'prospection', 'appel_entrant', 'reseau', 'autre'],
  pipeline_stage: ['nouveau', 'contacte', 'qualifie', 'proposition', 'negociation', 'perdu'],
  temperature: ['froid', 'tiede', 'chaud'],
  client_status: ['actif', 'en_pause', 'resilie'],
  contract_type: ['developpement', 'maintenance', 'saas', 'hebergement', 'infogerance', 'regie', 'support', 'formation', 'autre'],
  billing_frequency: ['ponctuel', 'mensuel', 'trimestriel', 'annuel'],
  channel: ['appel', 'email', 'linkedin', 'sms', 'rendez_vous', 'visio', 'autre'],
  outcome: ['sans_reponse', 'a_rappeler', 'interesse', 'rdv_pris', 'pas_interesse', 'autre'],
  quote_status: ['brouillon', 'envoye', 'accepte', 'refuse', 'expire'],
  tag_color: ['slate', 'sky', 'violet', 'amber', 'indigo', 'rose', 'emerald'],
  document_category: ['contrat', 'cahier_des_charges', 'devis_signe', 'facture', 'administratif', 'visuel', 'autre'],
}
