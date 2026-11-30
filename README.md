# Gestionnaire Clients

Logiciel interne de gestion clients avec suivi des interactions et relances.

## Stack

| Partie   | Techno                                  |
|----------|-----------------------------------------|
| Frontend | React 19 + Vite + Tailwind CSS v4 + React Router |
| Backend  | Node.js + Express 5, architecture MVC   |
| BDD      | PostgreSQL                              |

## Structure

```
client/                 # Frontend React
  src/
    components/         # Composants réutilisables
    layouts/            # Layout principal (sidebar)
    pages/              # Une page = une route
    services/           # Appels API (seul endroit qui parle au backend)
    hooks/              # Hooks React (useFetch…)

server/                 # Backend Express (MVC)
  src/
    config/             # Connexion PostgreSQL
    models/             # M : requêtes SQL
    controllers/        # C : logique + validation
    routes/             # Associe URL -> contrôleur
    middlewares/        # Gestion d'erreurs, (auth plus tard)
    app.js / server.js
  db/schema.sql         # Schéma de la base
```

Dans une API, la « vue » du MVC est la réponse JSON ; l'interface est entièrement gérée par le dossier `client/`.

## Démarrage

```bash
# 1. Base de données (Docker requis, ou un PostgreSQL local)
docker compose up -d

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

| Méthode | Route                              | Description            |
|---------|------------------------------------|------------------------|
| GET     | `/api/clients`                     | Liste des clients      |
| POST    | `/api/clients`                     | Créer un client        |
| GET     | `/api/clients/:id`                 | Détail d'un client     |
| PUT     | `/api/clients/:id`                 | Modifier un client     |
| DELETE  | `/api/clients/:id`                 | Supprimer un client    |
| GET     | `/api/clients/:id/interactions`    | Historique de suivi    |
| POST    | `/api/clients/:id/interactions`    | Ajouter une interaction|
