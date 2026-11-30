# Gestionnaire Clients

Logiciel interne de gestion clients avec suivi des interactions et relances.

## Stack

| Partie   | Techno                                  |
|----------|-----------------------------------------|
| Frontend | React 19 + Vite + Tailwind CSS v4 + React Router |
| Backend  | Node.js + Express 5, architecture MVC   |
| BDD      | PostgreSQL                              |

## Fonctionnalités

- **Tableau de bord** : pipeline, clients actifs, revenu récurrent, devis en attente, relances du jour, contrats à renouveler.
- **Prospection** : vue liste ou pipeline kanban (glisser-déposer), type d'entreprise, source, température, valeur estimée.
- **Clients** : contrat (type, dates, montant, facturation, reconduction, préavis), alertes d'échéance. Un prospect gagné devient client en un clic.
- **Relances** : historique (canal, date, résultat, compte rendu) et agenda des prochaines relances (en retard / aujourd'hui / à venir).
- **Devis** : éditeur avec calcul en direct, prestations types, remise, multi-TVA ou franchise, PDF professionnel, envoi par email.
- **Paramètres** : informations de votre entreprise reprises sur les devis.

## Structure

```
client/src/
  components/ui/        # Design system (Button, Modal, Badge, Form…)
  features/contacts/    # Formulaires, badges, kanban prospects
  features/quotes/      # Calcul des totaux, envoi, prestations types
  pages/                # Une page = une route
  services/             # Seul endroit qui appelle l'API
  lib/                  # Constantes (listes de choix) et formatage

server/src/
  config/               # Connexion PostgreSQL, listes de valeurs autorisées
  models/               # M : requêtes SQL
  controllers/          # C : validation + logique
  routes/               # URL -> contrôleur
  services/             # Génération PDF (pdfkit), envoi email (nodemailer)
  middlewares/          # Gestion d'erreurs
server/db/schema.sql    # Schéma de la base (idempotent)
```

## Démarrage

```bash
# 1. Base de données : Postgres.app (https://postgresapp.com) doit être lancé
#    psql = /Applications/Postgres.app/Contents/Versions/latest/bin/psql
psql -d postgres -c "CREATE ROLE gestion WITH LOGIN PASSWORD 'gestion';"
createdb -O gestion gestion_clients

# 2. Backend
cd server
cp .env.example .env     # puis adapter si besoin
npm install
npm run db:init          # crée les tables
npm run dev              # http://localhost:3000/api/health

# 3. Frontend (autre terminal)
cd client
npm install
npm run dev              # http://localhost:5173
```

Le serveur Vite redirige `/api` vers le backend, donc pas de souci de CORS en dev.

## API

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/dashboard` | Indicateurs du tableau de bord |
| GET/POST | `/api/contacts` | Liste (`?kind=prospect\|client`) / création |
| GET/PUT/DELETE | `/api/contacts/:id` | Fiche complète (historique + devis) |
| POST | `/api/contacts/:id/convert` | Prospect -> client |
| POST | `/api/contacts/:id/interactions` | Enregistrer une relance (+ planifier la suivante) |
| GET | `/api/contacts/follow-ups` | Agenda des relances |
| GET/POST | `/api/quotes` | Devis |
| GET/PUT/DELETE | `/api/quotes/:id` | Détail avec lignes |
| PATCH | `/api/quotes/:id/status` | Changer le statut |
| GET | `/api/quotes/:id/pdf` | PDF (`?download=1`) |
| POST | `/api/quotes/:id/send` | Envoi par email (SMTP requis) |
| GET/PUT | `/api/settings` | Paramètres de l'entreprise |

## Envoi des devis par email (optionnel)

Renseignez `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` dans `server/.env`.
Sans configuration, l'application propose de télécharger le PDF et d'ouvrir votre messagerie avec un message pré-rempli.
