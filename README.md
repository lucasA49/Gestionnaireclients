# Gestionnaire Clients

Logiciel interne de gestion clients avec suivi des interactions et relances.

## Stack

| Partie   | Techno                                  |
|----------|-----------------------------------------|
| Frontend | React 19 + Vite + Tailwind CSS v4 + React Router |
| Backend  | Node.js + Express 5, architecture MVC   |
| BDD      | MySQL / MariaDB (Hostinger)             |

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
  config/               # Connexion MySQL/MariaDB, sécurité, listes de valeurs autorisées
  models/               # M : requêtes SQL
  controllers/          # C : validation + logique
  routes/               # URL -> contrôleur
  services/             # Génération PDF (pdfkit), envoi email (nodemailer)
  middlewares/          # Gestion d'erreurs
server/db/migrations/   # Migrations SQL versionnées
server/test/            # Tests automatisés
```

## Démarrage (développement)

Prérequis : Node.js ≥ 22.9 et MySQL ≥ 8 ou MariaDB ≥ 10.6 (macOS : `brew install mysql && brew services start mysql`).

```bash
# 1. Bases de données (une fois)
mysql -uroot <<'SQL'
CREATE DATABASE gestion_clients      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE gestion_clients_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'gestion'@'localhost' IDENTIFIED BY 'gestion';
CREATE USER 'gestion'@'127.0.0.1' IDENTIFIED BY 'gestion';
GRANT ALL ON gestion_clients.*      TO 'gestion'@'localhost', 'gestion'@'127.0.0.1';
GRANT ALL ON gestion_clients_test.* TO 'gestion'@'localhost', 'gestion'@'127.0.0.1';
SQL

# 2. Installation (racine, server/ et client/)
npm run install:all
cp server/.env.example server/.env            # puis adapter si besoin

# 3. Tables + premier administrateur
npm run migrate
npm run create-admin --prefix server

# 4. Lancer l'API (:3000) et l'interface (:5173) ensemble
npm run dev
```

Le serveur Vite redirige `/api` vers le backend : pas de souci de CORS en développement.

## Base de données

| Commande (dossier `server/`) | Rôle |
|---|---|
| `npm run db:migrate` | Applique les migrations en attente (sauvegarde automatique avant) |
| `npm run db:status` | État des migrations |
| `npm run db:new-migration -- nom` | Crée `db/migrations/NNN_nom.sql` |
| `npm run db:backup` | Sauvegarde immédiate dans `server/backups/` |
| `npm run db:restore [-- fichier]` | Liste / restaure une sauvegarde (confirmation demandée) |

- **Ne modifiez jamais une migration déjà appliquée** : créez-en une nouvelle (une somme de contrôle détecte les modifications).
- L'API **refuse de démarrer** si des migrations sont en attente.
- Sauvegarde **automatique chaque nuit à 2 h**, conservée 14 jours, consultable dans *Paramètres → Sauvegardes*. Copiez-les régulièrement hors de la machine.

## Tests

```bash
npm test          # serveur (node:test, base gestion_clients_test) + interface (Vitest)
```

Couverts : authentification, invitations, mot de passe oublié, verrouillage, droits admin/utilisateur, CSRF, CORS, injection SQL, XSS, en-têtes de sécurité, limitation de débit, parcours prospect → client, devis (numérotation, TVA multi-taux, PDF), migrations, et **identité des calculs entre l'aperçu et le PDF**.
Les tests refusent de tourner sur une base dont le nom ne finit pas par `_test`. Ils sont lancés automatiquement par GitHub Actions à chaque push.

## Mise en production

Voir [`deploy/DEPLOIEMENT.md`](deploy/DEPLOIEMENT.md) : serveur Linux, pm2, nginx + HTTPS (Let's Encrypt), sauvegardes, mises à jour.
En production, l'API sert aussi l'interface compilée (`npm run build` puis `npm start`) : une seule adresse.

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

## Comptes & sécurité

- **Pas d'inscription publique** : le premier administrateur se crée avec `npm run create-admin`, puis les comptes sont créés depuis *Administration → Utilisateurs* (invitation par lien ou mot de passe défini par l'admin).
- **Rôles** : `admin` (tout + utilisateurs + paramètres) et `user` (prospects, clients, relances, devis).
- **Mot de passe oublié** : lien à usage unique valable 1 h. Sans SMTP configuré, le lien s'affiche dans la console du serveur.

| Menace | Protection |
|---|---|
| Vol de mot de passe | Hachage `scrypt` salé, politique de robustesse (10 car., 3 types) |
| Force brute | Limitation : 10 essais / 15 min par IP+email, verrouillage du compte 15 min après 5 échecs |
| Énumération de comptes | Messages et temps de réponse identiques (compte existant ou non) |
| Vol de session (XSS) | Cookie `httpOnly`, jeton aléatoire 256 bits, seul son hash SHA-256 est stocké |
| CSRF | Cookie `SameSite=Strict` + vérification de l'en-tête `Origin` |
| CORS | Liste blanche (`CLIENT_URL`), cookies uniquement pour les origines autorisées |
| Injection SQL | Requêtes 100 % paramétrées, noms de colonnes en liste blanche, UUID validés |
| XSS | Échappement React, CSP stricte en production, nettoyage des balises HTML / `javascript:` à l'entrée |
| Pollution de paramètres / prototype | Paramètres d'URL dédoublonnés, clés `__proto__` rejetées |
| En-têtes HTTP | Helmet (CSP, anti-clickjacking, nosniff, no-referrer, HSTS en production), `Cache-Control: no-store` |
| Fuite d'infos | Messages d'erreur génériques, jamais de hash renvoyé, jeton retiré de l'URL après ouverture |

En production : `NODE_ENV=production` (cookies `Secure`, HSTS) et service derrière HTTPS.

## Envoi des devis par email (optionnel)

Renseignez `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` dans `server/.env`.
Sans configuration, l'application propose de télécharger le PDF et d'ouvrir votre messagerie avec un message pré-rempli.
