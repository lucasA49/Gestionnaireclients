-- Migration 010 : récapitulatif quotidien aussi en notification sur le téléphone.
-- Chaque utilisateur choisit : email (digest_enabled), notification (digest_push), les deux, ou aucun.
ALTER TABLE users ADD COLUMN digest_push TINYINT(1) NOT NULL DEFAULT 0 AFTER digest_enabled;
