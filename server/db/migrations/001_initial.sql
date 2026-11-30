-- ============================================================
--  Schéma PostgreSQL — Gestionnaire Clients
--  Migration initiale (idempotente : sans effet sur une base déjà créée)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
--  Contacts : prospects ET clients dans une seule table.
--  Un prospect gagné devient client (kind = 'client') et garde
--  tout son historique de relances et de devis.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contacts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                VARCHAR(20)  NOT NULL DEFAULT 'prospect'
                        CHECK (kind IN ('prospect', 'client')),

  -- Identité
  first_name          VARCHAR(100) NOT NULL,
  last_name           VARCHAR(100) NOT NULL,
  job_title           VARCHAR(120),
  email               VARCHAR(255),
  phone               VARCHAR(30),

  -- Entreprise
  company             VARCHAR(150),
  company_type        VARCHAR(40),
  sector              VARCHAR(120),
  website             VARCHAR(255),
  siret               VARCHAR(20),
  address             VARCHAR(255),
  postal_code         VARCHAR(10),
  city                VARCHAR(100),

  -- Prospection
  source              VARCHAR(40),
  pipeline_stage      VARCHAR(30) NOT NULL DEFAULT 'nouveau',
  temperature         VARCHAR(10) NOT NULL DEFAULT 'tiede',
  estimated_value     NUMERIC(12,2),
  next_follow_up_at   TIMESTAMPTZ,
  next_follow_up_note VARCHAR(255),

  -- Client & contrat
  client_status       VARCHAR(20),
  contract_type       VARCHAR(40),
  contract_start      DATE,
  contract_end        DATE,
  contract_amount     NUMERIC(12,2),
  billing_frequency   VARCHAR(20),
  auto_renew          BOOLEAN NOT NULL DEFAULT FALSE,
  notice_days         INTEGER,
  converted_at        TIMESTAMPTZ,

  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contacts_kind       ON contacts(kind);
CREATE INDEX IF NOT EXISTS idx_contacts_follow_up  ON contacts(next_follow_up_at) WHERE next_follow_up_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_contract   ON contacts(contract_end) WHERE contract_end IS NOT NULL;

-- ------------------------------------------------------------
--  Interactions : historique des relances / échanges
--  (comment : channel, quand : occurred_at, résultat : outcome)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interactions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id   UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  channel      VARCHAR(20) NOT NULL,
  outcome      VARCHAR(30),
  notes        TEXT,
  occurred_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interactions_contact ON interactions(contact_id, occurred_at DESC);

-- ------------------------------------------------------------
--  Devis
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS quotes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  number        VARCHAR(30) NOT NULL UNIQUE,
  contact_id    UUID NOT NULL REFERENCES contacts(id) ON DELETE RESTRICT,
  title         VARCHAR(200),
  status        VARCHAR(20) NOT NULL DEFAULT 'brouillon',
  issue_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until   DATE,
  discount_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  notes         TEXT,
  terms         TEXT,
  total_ht      NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_tva     NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_ttc     NUMERIC(12,2) NOT NULL DEFAULT 0,
  sent_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotes_contact ON quotes(contact_id);

CREATE TABLE IF NOT EXISTS quote_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id     UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL DEFAULT 0,
  description  TEXT NOT NULL,
  quantity     NUMERIC(12,2) NOT NULL DEFAULT 1,
  unit         VARCHAR(20),
  unit_price   NUMERIC(12,2) NOT NULL DEFAULT 0,
  vat_rate     NUMERIC(5,2) NOT NULL DEFAULT 20
);

CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON quote_items(quote_id, position);

-- ------------------------------------------------------------
--  Paramètres : informations de VOTRE entreprise (une seule ligne)
--  Utilisées pour l'en-tête et les mentions légales des devis.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  id                 INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name       VARCHAR(150),
  legal_form         VARCHAR(60),
  owner_name         VARCHAR(150),
  address            VARCHAR(255),
  postal_code        VARCHAR(10),
  city               VARCHAR(100),
  email              VARCHAR(255),
  phone              VARCHAR(30),
  website            VARCHAR(255),
  siret              VARCHAR(20),
  vat_number         VARCHAR(30),
  vat_exempt         BOOLEAN NOT NULL DEFAULT FALSE,
  iban               VARCHAR(40),
  bic                VARCHAR(20),
  default_vat_rate   NUMERIC(5,2) NOT NULL DEFAULT 20,
  quote_validity_days INTEGER NOT NULL DEFAULT 30,
  quote_prefix       VARCHAR(10) NOT NULL DEFAULT 'DEV',
  default_terms      TEXT,
  accent_color       VARCHAR(7) NOT NULL DEFAULT '#4f46e5',
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO settings (id, default_terms)
VALUES (1, 'Acompte de 30 % à la signature, solde à la livraison. Paiement à 30 jours par virement bancaire.')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
--  Authentification
-- ============================================================

-- Utilisateurs (pas d'inscription publique : créés par un administrateur)
CREATE TABLE IF NOT EXISTS users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email            VARCHAR(255) NOT NULL UNIQUE CHECK (email = LOWER(email)),
  name             VARCHAR(150) NOT NULL,
  password_hash    VARCHAR(255),             -- NULL tant que l'invitation n'est pas acceptée
  role             VARCHAR(20)  NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  failed_attempts  INTEGER NOT NULL DEFAULT 0,
  locked_until     TIMESTAMPTZ,
  last_login_at    TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sessions : seul le hash SHA-256 du jeton est stocké (le jeton brut ne vit que dans le cookie)
CREATE TABLE IF NOT EXISTS sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  user_agent  VARCHAR(255),
  ip          VARCHAR(64),
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Jetons à usage unique : mot de passe oublié ('reset') et invitation ('invite')
CREATE TABLE IF NOT EXISTS password_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  kind        VARCHAR(10) NOT NULL CHECK (kind IN ('reset', 'invite')),
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_password_tokens_user ON password_tokens(user_id);
