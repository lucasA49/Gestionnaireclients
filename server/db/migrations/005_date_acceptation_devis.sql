-- Migration 005 : date d'acceptation des devis (chiffre d'affaires signé par mois, délai de signature)
ALTER TABLE quotes ADD COLUMN accepted_at DATETIME(3) NULL AFTER sent_at;

-- Devis déjà acceptés : meilleure estimation disponible = dernière modification
UPDATE quotes SET accepted_at = updated_at WHERE status = 'accepte' AND accepted_at IS NULL;
