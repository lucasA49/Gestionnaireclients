-- Migration 009 : lien d'abonnement agenda (Google Agenda, Apple Calendrier, Outlook) par utilisateur.
-- Seule l'empreinte SHA-256 du jeton secret est stockée ; le lien complet n'est montré qu'une fois.
ALTER TABLE users
  ADD COLUMN calendar_token_hash CHAR(64) NULL AFTER digest_enabled,
  ADD UNIQUE KEY uq_users_calendar_token (calendar_token_hash);
