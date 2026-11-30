-- Migration 006 : réglages des alertes automatiques par email
ALTER TABLE settings
  ADD COLUMN alerts_enabled      TINYINT(1) NOT NULL DEFAULT 1,
  ADD COLUMN alert_hour          TINYINT    NOT NULL DEFAULT 8,
  ADD COLUMN contract_alert_days INT        NOT NULL DEFAULT 30,
  ADD COLUMN quote_reminder_days INT        NOT NULL DEFAULT 7,
  ADD COLUMN last_digest_on      DATE       NULL;
