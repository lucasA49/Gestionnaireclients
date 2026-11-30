-- Migration 004 : auteur de chaque relance enregistrée
ALTER TABLE interactions
  ADD COLUMN user_id CHAR(36) NULL AFTER contact_id,
  ADD CONSTRAINT fk_interactions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL;
