-- Schéma PostgreSQL du gestionnaire clients

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE client_status AS ENUM ('prospect', 'actif', 'inactif', 'perdu');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE interaction_type AS ENUM ('appel', 'email', 'rendez-vous', 'note');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS clients (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name  VARCHAR(100) NOT NULL,
  last_name   VARCHAR(100) NOT NULL,
  company     VARCHAR(150),
  email       VARCHAR(255) UNIQUE,
  phone       VARCHAR(30),
  status      client_status NOT NULL DEFAULT 'prospect',
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Suivi : historique des échanges + date de relance éventuelle
CREATE TABLE IF NOT EXISTS interactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  type          interaction_type NOT NULL,
  notes         TEXT,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  follow_up_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interactions_client ON interactions(client_id);
CREATE INDEX IF NOT EXISTS idx_interactions_follow_up ON interactions(follow_up_at) WHERE follow_up_at IS NOT NULL;
