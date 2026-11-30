-- Migration 003 : responsable de chaque contact (travail en équipe)
-- Une seule instruction : appliquée entièrement ou pas du tout.
-- Si l'utilisateur responsable est supprimé, le contact redevient « non attribué ».
ALTER TABLE contacts
  ADD COLUMN owner_id CHAR(36) NULL AFTER kind,
  ADD CONSTRAINT fk_contacts_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE SET NULL;
