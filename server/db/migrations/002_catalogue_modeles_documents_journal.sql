-- ============================================================
--  Migration 002 : catalogue de prestations, modèles de messages,
--  documents clients, journal d'activité, alertes envoyées.
--  Uniquement des CREATE TABLE IF NOT EXISTS / INSERT IGNORE : relançable sans risque.
-- ============================================================

-- Catalogue : prestations et tarifs habituels, ajoutés aux devis en un clic
CREATE TABLE IF NOT EXISTS catalog_items (
  id           CHAR(36)      NOT NULL,
  name         VARCHAR(150)  NOT NULL,
  description  MEDIUMTEXT    NULL,
  category     VARCHAR(80)   NULL,
  unit         VARCHAR(20)   NULL,
  unit_price   DECIMAL(12,2) NOT NULL DEFAULT 0,
  vat_rate     DECIMAL(5,2)  NOT NULL DEFAULT 20,
  is_active    TINYINT(1)    NOT NULL DEFAULT 1,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_catalog_category (category, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Modèles de messages de relance (variables : {prenom}, {nom}, {entreprise}…)
CREATE TABLE IF NOT EXISTS message_templates (
  id          CHAR(36)     NOT NULL,
  name        VARCHAR(120) NOT NULL,
  channel     VARCHAR(20)  NOT NULL DEFAULT 'email',
  subject     VARCHAR(200) NULL,
  body        MEDIUMTEXT   NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_templates_channel (channel, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Documents rattachés à un contact. Le fichier est stocké sur le disque sous un nom
-- aléatoire (stored_name), HORS du dossier de l'application ; seule sa trace est en base.
CREATE TABLE IF NOT EXISTS documents (
  id             CHAR(36)     NOT NULL,
  contact_id     CHAR(36)     NOT NULL,
  original_name  VARCHAR(255) NOT NULL,
  stored_name    CHAR(36)     NOT NULL,
  mime_type      VARCHAR(100) NOT NULL,
  size           INT          NOT NULL,
  category       VARCHAR(30)  NULL,
  uploaded_by    CHAR(36)     NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_documents_stored (stored_name),
  KEY idx_documents_contact (contact_id, created_at),
  CONSTRAINT fk_documents_contact FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE,
  CONSTRAINT fk_documents_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Journal d'activité : qui a fait quoi, et quand.
-- Le nom de l'utilisateur et le libellé sont recopiés : la trace reste lisible
-- même si l'utilisateur ou la fiche sont supprimés ensuite.
CREATE TABLE IF NOT EXISTS activity_log (
  id           CHAR(36)     NOT NULL,
  user_id      CHAR(36)     NULL,
  user_name    VARCHAR(150) NULL,
  action       VARCHAR(40)  NOT NULL,
  entity_type  VARCHAR(20)  NOT NULL,
  entity_id    CHAR(36)     NULL,
  contact_id   CHAR(36)     NULL,
  label        VARCHAR(255) NULL,
  details      VARCHAR(500) NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_activity_created (created_at),
  KEY idx_activity_contact (contact_id, created_at),
  KEY idx_activity_user (user_id, created_at),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Alertes déjà signalées (une seule fois chacune) : fin de contrat, devis sans réponse.
-- ref_key = la date concernée : si le contrat est prolongé ou le devis renvoyé, une nouvelle alerte part.
CREATE TABLE IF NOT EXISTS alerts_sent (
  kind        VARCHAR(30)  NOT NULL,
  ref_id      CHAR(36)     NOT NULL,
  ref_key     VARCHAR(30)  NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (kind, ref_id, ref_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Quelques modèles de départ (identifiants fixes : jamais dupliqués)
INSERT IGNORE INTO message_templates (id, name, channel, subject, body) VALUES
('00000000-0000-4000-8000-000000000001', 'Premier contact', 'email', 'Échange au sujet de {entreprise}',
 'Bonjour {prenom},\n\nJe me permets de vous contacter au sujet de {entreprise}. J''accompagne les entreprises dans leurs projets numériques (site web, applications, outils sur mesure).\n\nSeriez-vous disponible pour un court échange de 15 minutes cette semaine ?\n\nBien cordialement,\n{mon_nom}\n{mon_entreprise}'),
('00000000-0000-4000-8000-000000000002', 'Relance devis', 'email', 'Votre devis {devis}',
 'Bonjour {prenom},\n\nJe reviens vers vous concernant le devis {devis} que je vous ai transmis. Avez-vous pu en prendre connaissance ?\n\nJe reste à votre disposition pour en discuter ou l''ajuster à vos besoins.\n\nBien cordialement,\n{mon_nom}'),
('00000000-0000-4000-8000-000000000003', 'Relance LinkedIn', 'linkedin', NULL,
 'Bonjour {prenom}, merci pour la connexion ! J''ai vu le travail de {entreprise} et j''aimerais échanger quelques minutes sur vos projets digitaux. Seriez-vous ouvert(e) à un appel rapide ?'),
('00000000-0000-4000-8000-000000000004', 'Rappel rendez-vous', 'sms', NULL,
 'Bonjour {prenom}, c''est {mon_nom} de {mon_entreprise}. Je vous confirme notre rendez-vous. À bientôt !'),
('00000000-0000-4000-8000-000000000005', 'Renouvellement de contrat', 'email', 'Renouvellement de votre contrat',
 'Bonjour {prenom},\n\nVotre contrat avec {mon_entreprise} arrive à échéance le {fin_contrat}. Je vous propose de faire le point ensemble sur l''année écoulée et sur vos besoins à venir.\n\nQuelles sont vos disponibilités dans les prochains jours ?\n\nBien cordialement,\n{mon_nom}');
