-- ============================================================
--  Migration 008 : étiquettes des contacts, notifications push.
--  Uniquement des CREATE TABLE IF NOT EXISTS : relançable sans risque.
-- ============================================================

-- Étiquettes (tags) : « VIP », « Salon 2026 », « Relance prioritaire »…
CREATE TABLE IF NOT EXISTS tags (
  id          CHAR(36)    NOT NULL,
  name        VARCHAR(40) NOT NULL,
  color       VARCHAR(20) NOT NULL DEFAULT 'slate',
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY uq_tags_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_tags (
  contact_id  CHAR(36) NOT NULL,
  tag_id      CHAR(36) NOT NULL,

  PRIMARY KEY (contact_id, tag_id),
  KEY idx_contact_tags_tag (tag_id),
  CONSTRAINT fk_contact_tags_contact FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE,
  CONSTRAINT fk_contact_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Abonnements aux notifications push (un par appareil / navigateur).
-- L'adresse d'envoi (endpoint) est fournie par le navigateur ; on la retrouve par son empreinte.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id               CHAR(36)     NOT NULL,
  user_id          CHAR(36)     NOT NULL,
  endpoint_hash    CHAR(64)     NOT NULL,
  endpoint         TEXT         NOT NULL,
  p256dh           VARCHAR(200) NOT NULL,
  auth             VARCHAR(100) NOT NULL,
  device           VARCHAR(120) NULL,
  created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_success_at  DATETIME(3)  NULL,

  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint_hash),
  KEY idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Clés techniques générées par l'application (ex. clés VAPID des notifications push).
-- Jamais renvoyées par l'API (sauf la clé publique VAPID, publique par nature).
CREATE TABLE IF NOT EXISTS app_keys (
  name        VARCHAR(50) NOT NULL,
  value       TEXT        NOT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
