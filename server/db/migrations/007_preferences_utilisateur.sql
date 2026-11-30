-- Migration 007 : chaque utilisateur choisit s'il reçoit le récapitulatif quotidien
ALTER TABLE users ADD COLUMN digest_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER is_active;
