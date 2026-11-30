-- ============================================================
--  Schéma MySQL / MariaDB — Gestionnaire Clients
--  Migration initiale (idempotente : sans effet sur une base déjà créée)
--
--  Compatible MySQL ≥ 8.0.16 et MariaDB ≥ 10.6 (Hostinger) :
--   - identifiants UUID générés par l'application (CHAR(36))
--   - dates/heures en DATETIME(3), toujours en UTC (fixé à la connexion)
--   - booléens en TINYINT(1), montants en DECIMAL
--   - index déclarés dans CREATE TABLE (CREATE INDEX IF NOT EXISTS n'existe pas sur MySQL)
-- ============================================================

-- ------------------------------------------------------------
--  Contacts : prospects ET clients dans une seule table.
--  Un prospect gagné devient client (kind = 'client') et garde
--  tout son historique de relances et de devis.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contacts (
  id                  CHAR(36)      NOT NULL,
  kind                VARCHAR(20)   NOT NULL DEFAULT 'prospect',

  -- Identité
  first_name          VARCHAR(100)  NOT NULL,
  last_name           VARCHAR(100)  NOT NULL,
  job_title           VARCHAR(120)  NULL,
  email               VARCHAR(255)  NULL,
  phone               VARCHAR(30)   NULL,

  -- Entreprise
  company             VARCHAR(150)  NULL,
  company_type        VARCHAR(40)   NULL,
  sector              VARCHAR(120)  NULL,
  website             VARCHAR(255)  NULL,
  siret               VARCHAR(20)   NULL,
  address             VARCHAR(255)  NULL,
  postal_code         VARCHAR(10)   NULL,
  city                VARCHAR(100)  NULL,

  -- Prospection
  source              VARCHAR(40)   NULL,
  pipeline_stage      VARCHAR(30)   NOT NULL DEFAULT 'nouveau',
  temperature         VARCHAR(10)   NOT NULL DEFAULT 'tiede',
  estimated_value     DECIMAL(12,2) NULL,
  next_follow_up_at   DATETIME(3)   NULL,
  next_follow_up_note VARCHAR(255)  NULL,

  -- Client & contrat
  client_status       VARCHAR(20)   NULL,
  contract_type       VARCHAR(40)   NULL,
  contract_start      DATE          NULL,
  contract_end        DATE          NULL,
  contract_amount     DECIMAL(12,2) NULL,
  billing_frequency   VARCHAR(20)   NULL,
  auto_renew          TINYINT(1)    NOT NULL DEFAULT 0,
  notice_days         INT           NULL,
  converted_at        DATETIME(3)   NULL,

  notes               MEDIUMTEXT    NULL,
  created_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_contacts_kind (kind),
  KEY idx_contacts_follow_up (next_follow_up_at),
  KEY idx_contacts_contract (contract_end),
  KEY idx_contacts_updated (updated_at),
  CONSTRAINT chk_contacts_kind CHECK (kind IN ('prospect', 'client'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
--  Interactions : historique des relances / échanges
--  (comment : channel, quand : occurred_at, résultat : outcome)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interactions (
  id           CHAR(36)    NOT NULL,
  contact_id   CHAR(36)    NOT NULL,
  channel      VARCHAR(20) NOT NULL,
  outcome      VARCHAR(30) NULL,
  notes        MEDIUMTEXT  NULL,
  occurred_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  KEY idx_interactions_contact (contact_id, occurred_at),
  KEY idx_interactions_occurred (occurred_at),
  CONSTRAINT fk_interactions_contact FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
--  Devis
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quotes (
  id            CHAR(36)      NOT NULL,
  `number`      VARCHAR(30)   NOT NULL,
  contact_id    CHAR(36)      NOT NULL,
  title         VARCHAR(200)  NULL,
  status        VARCHAR(20)   NOT NULL DEFAULT 'brouillon',
  issue_date    DATE          NOT NULL,
  valid_until   DATE          NULL,
  discount_rate DECIMAL(5,2)  NOT NULL DEFAULT 0,
  notes         MEDIUMTEXT    NULL,
  terms         MEDIUMTEXT    NULL,
  total_ht      DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_tva     DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_ttc     DECIMAL(12,2) NOT NULL DEFAULT 0,
  sent_at       DATETIME(3)   NULL,
  created_at    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_quotes_number (`number`),
  KEY idx_quotes_contact (contact_id),
  KEY idx_quotes_status (status),
  KEY idx_quotes_created (created_at),
  CONSTRAINT fk_quotes_contact FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quote_items (
  id           CHAR(36)      NOT NULL,
  quote_id     CHAR(36)      NOT NULL,
  `position`   INT           NOT NULL DEFAULT 0,
  description  MEDIUMTEXT    NOT NULL,
  quantity     DECIMAL(12,2) NOT NULL DEFAULT 1,
  unit         VARCHAR(20)   NULL,
  unit_price   DECIMAL(12,2) NOT NULL DEFAULT 0,
  vat_rate     DECIMAL(5,2)  NOT NULL DEFAULT 20,

  PRIMARY KEY (id),
  KEY idx_quote_items_quote (quote_id, `position`),
  CONSTRAINT fk_quote_items_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
--  Paramètres : informations de VOTRE entreprise (une seule ligne)
--  Utilisées pour l'en-tête et les mentions légales des devis.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  id                  TINYINT       NOT NULL DEFAULT 1,
  company_name        VARCHAR(150)  NULL,
  legal_form          VARCHAR(60)   NULL,
  owner_name          VARCHAR(150)  NULL,
  address             VARCHAR(255)  NULL,
  postal_code         VARCHAR(10)   NULL,
  city                VARCHAR(100)  NULL,
  email               VARCHAR(255)  NULL,
  phone               VARCHAR(30)   NULL,
  website             VARCHAR(255)  NULL,
  siret               VARCHAR(20)   NULL,
  vat_number          VARCHAR(30)   NULL,
  vat_exempt          TINYINT(1)    NOT NULL DEFAULT 0,
  iban                VARCHAR(40)   NULL,
  bic                 VARCHAR(20)   NULL,
  default_vat_rate    DECIMAL(5,2)  NOT NULL DEFAULT 20,
  quote_validity_days INT           NOT NULL DEFAULT 30,
  quote_prefix        VARCHAR(10)   NOT NULL DEFAULT 'DEV',
  default_terms       MEDIUMTEXT    NULL,
  accent_color        VARCHAR(7)    NOT NULL DEFAULT '#4f46e5',
  updated_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  CONSTRAINT chk_settings_single_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO settings (id, default_terms)
VALUES (1, 'Acompte de 30 % à la signature, solde à la livraison. Paiement à 30 jours par virement bancaire.');

-- ============================================================
--  Authentification
-- ============================================================

-- Utilisateurs (pas d'inscription publique : créés par un administrateur)
-- L'email est toujours enregistré en minuscules par l'application ;
-- la collation insensible à la casse garantit en plus l'unicité « Marie@x.fr » = « marie@x.fr ».
CREATE TABLE IF NOT EXISTS users (
  id                  CHAR(36)     NOT NULL,
  email               VARCHAR(255) NOT NULL,
  name                VARCHAR(150) NOT NULL,
  password_hash       VARCHAR(255) NULL,        -- NULL tant que l'invitation n'est pas acceptée
  role                VARCHAR(20)  NOT NULL DEFAULT 'user',
  is_active           TINYINT(1)   NOT NULL DEFAULT 1,
  failed_attempts     INT          NOT NULL DEFAULT 0,
  locked_until        DATETIME(3)  NULL,
  last_login_at       DATETIME(3)  NULL,
  password_changed_at DATETIME(3)  NULL,
  created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_role CHECK (role IN ('admin', 'user'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sessions : seul le hash SHA-256 du jeton est stocké (le jeton brut ne vit que dans le cookie)
CREATE TABLE IF NOT EXISTS sessions (
  id          CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  token_hash  CHAR(64)     NOT NULL,
  user_agent  VARCHAR(255) NULL,
  ip          VARCHAR(64)  NULL,
  expires_at  DATETIME(3)  NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token_hash),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Jetons à usage unique : mot de passe oublié ('reset') et invitation ('invite')
CREATE TABLE IF NOT EXISTS password_tokens (
  id          CHAR(36)    NOT NULL,
  user_id     CHAR(36)    NOT NULL,
  token_hash  CHAR(64)    NOT NULL,
  kind        VARCHAR(10) NOT NULL,
  expires_at  DATETIME(3) NOT NULL,
  used_at     DATETIME(3) NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_password_tokens_token (token_hash),
  KEY idx_password_tokens_user (user_id),
  CONSTRAINT fk_password_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_password_tokens_kind CHECK (kind IN ('reset', 'invite'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
