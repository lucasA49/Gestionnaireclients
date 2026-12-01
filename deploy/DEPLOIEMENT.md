# Mise en production

L'application utilise **MySQL / MariaDB**. Deux façons de la mettre en ligne chez Hostinger :

| | Hébergement Node.js (recommandé) | VPS |
|---|---|---|
| Offre Hostinger | Business / Cloud (« Node.js Web App ») | VPS KVM |
| Base de données | MySQL de l'hébergement (MariaDB) | MariaDB installé par le script |
| Administration serveur | aucune | à votre charge (mises à jour, pare-feu…) |
| HTTPS | fourni par Hostinger | Let's Encrypt (installé par le script) |

---

## A. Hébergement Node.js Hostinger

### 1. Créer la base MySQL (hPanel → *Bases de données* → *Bases de données MySQL*)
Créez une base, un utilisateur et un **mot de passe fort**. Notez :
- le **nom de la base** et le **nom d'utilisateur** (préfixés, ex. `u123456789_gestion`) ;
- le **mot de passe** ;
- l'**hôte** : en général `localhost` (affiché sur la même page).

### 2. Créer l'application Node.js (hPanel → *Sites web* → *Ajouter* → *Node.js*)
Importez le dépôt GitHub `lucasA49/Gestionnaireclients`, branche `main`, puis :

| Réglage | Valeur |
|---|---|
| Version de Node.js | **22** |
| Commande d'installation | `npm install` |
| Commande de build | `npm run build` (installe les dépendances de `server/` et `client/`, puis compile l'interface) |
| Commande de démarrage | `npm start` (si le champ existe) |
| Fichier d'entrée | `server/src/server.js` (si on vous demande un fichier) |

### 3. Variables d'environnement (dans les réglages de l'application)

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `CLIENT_URL` | `https://votre-domaine.fr` (l'adresse exacte du site, en https) |
| `DB_HOST` | l'hôte noté à l'étape 1 (souvent `localhost`) |
| `DB_PORT` | `3306` |
| `DB_USER` | l'utilisateur MySQL |
| `DB_PASSWORD` | le mot de passe, **collé tel quel** (pas besoin d'encoder les symboles) |
| `DB_NAME` | le nom de la base |
| `AUTO_MIGRATE` | `true` (crée / met à jour les tables au démarrage, avec sauvegarde avant) |
| `APP_TIMEZONE` | `Europe/Paris` |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | votre identifiant SMTP Brevo |
| `SMTP_PASS` | votre clé SMTP Brevo |
| `SMTP_FROM` | `Mon Entreprise <contact@votre-domaine.fr>` (expéditeur validé dans Brevo) |

> Les secrets (mots de passe, clé SMTP) se saisissent **uniquement** dans hPanel — jamais dans le code ni sur GitHub.

### 4. Déployer
Lancez le déploiement. Au démarrage, l'application vérifie sa configuration, crée les tables
(`AUTO_MIGRATE`) puis répond sur `https://votre-domaine.fr/api/health` → `{"status":"ok"}`.
En cas d'erreur, le message exact apparaît dans les **journaux** de l'application (hPanel).

### 5. Créer votre compte administrateur
Il n'y a pas d'inscription publique. Deux possibilités :

- **Par SSH** (hPanel → *Avancé* → *Accès SSH*) : dans le dossier de l'application,
  ```bash
  cd server && npm run create-admin
  ```
  (les variables DB_* doivent être disponibles dans ce terminal : `export DB_HOST=… DB_USER=…` ou un fichier `server/.env`)
- **Depuis votre ordinateur** : hPanel → *Bases de données* → *MySQL distant* → autorisez votre IP, puis
  ```bash
  cd server
  DB_HOST=<hôte distant indiqué par Hostinger> DB_USER=… DB_PASSWORD=… DB_NAME=… npm run create-admin
  ```
  Ajoutez `DATABASE_SSL=true` si le serveur accepte les connexions chiffrées (recommandé hors réseau local).
  Retirez ensuite votre IP des accès distants.

### 6. Finaliser
- *Paramètres* : informations de l'entreprise (SIRET, adresse, IBAN…) pour les devis.
- *Paramètres → Envoi des emails → Envoyer un test*.
- Brevo : si le **blocage des IP** est actif, l'IP d'envoi d'un hébergement mutualisé est partagée et peut changer :
  désactivez ce blocage (Brevo → *Sécurité* → *IP autorisées*) et gardez la clé SMTP strictement confidentielle.

### Sauvegardes et protection des données
- **La base n'est jamais remise à zéro par un déploiement** : elle est indépendante des fichiers de l'application,
  et les migrations ne font qu'ajouter (une migration qui supprimerait des données est bloquée).
- **Sauvegarde automatique** à chaque démarrage (donc à chaque déploiement) et chaque nuit à 2 h, conservées 14 jours,
  dans `~/gestion-clients-backups` (dossier personnel du compte Hostinger, **hors** de l'application : elles
  survivent aux redéploiements). Les sauvegardes manuelles ne sont jamais supprimées automatiquement.
- **Copie hors de Hostinger** : téléchargez-en une régulièrement (*Paramètres → Sauvegardes → ⬇*).
- Hostinger sauvegarde aussi vos bases MySQL (hPanel → *Fichiers* → *Sauvegardes*).
- Une sauvegarde `.sql.gz` se restaure avec `npm run db:restore` ou via **phpMyAdmin** (*Importer*).
- ⚠️ Ne supprimez jamais la base dans hPanel et ne lancez pas « Vider » dans phpMyAdmin : c'est la seule action qui efface tout.
- **Documents clients** (onglet *Documents* des fiches) : stockés sur le disque dans `~/gestion-clients-fichiers`,
  hors de l'application (ils survivent aux redéploiements). Ils ne sont **pas** dans les sauvegardes `.sql.gz` de la base :
  ils sont archivés à part (`documents-….tar.gz`, dans le même dossier que les sauvegardes) chaque nuit **s'ils ont changé**
  (les 3 dernières archives automatiques sont gardées) et à chaque « Sauvegarder maintenant ». Archive téléchargeable depuis
  *Paramètres → Sauvegardes* ; restauration : `npm run files:restore -- <archive>` (ne remplace jamais un fichier existant).
  Formats acceptés :
  PDF, images, Word, Excel, ODT/ODS, ZIP, TXT/CSV — 10 Mo maximum (`MAX_UPLOAD_MB`). Le contenu réel de chaque fichier
  est vérifié, il est rangé sous un nom aléatoire et n'est servi qu'aux utilisateurs connectés.

### Alertes automatiques
Chaque matin (8 h par défaut, *Paramètres → Alertes automatiques*), chaque utilisateur reçoit ses relances du jour et
en retard, les contrats qui arrivent à échéance et les devis restés sans réponse. Chacun choisit dans
*Mon compte → Notifications* comment le recevoir : **notification sur le téléphone**, **email** (nécessite Brevo),
**les deux** ou **aucun**. *Recevoir un aperçu maintenant* l'envoie immédiatement pour vérifier.

### Notifications push et agenda
- **Notifications** (*Mon compte → Notifications sur cet appareil*) : une notification à l'heure de chaque relance.
  Sur iPhone, il faut d'abord installer l'application sur l'écran d'accueil (iOS 16.4 ou plus récent).
  Aucune configuration : les clés de chiffrement (VAPID) sont créées automatiquement au premier usage.
- **Agenda** (*Mon compte → Agenda*) : un lien personnel à ajouter dans Google Agenda, Apple Calendrier ou Outlook.
  Il contient vos relances et les fins de contrat. Le lien est secret (montré une seule fois) et peut être régénéré ou
  désactivé à tout moment. Google Agenda l'actualise toutes les quelques heures.

### Application installable (PWA)
Une fois le site en ligne en **https**, l'application s'installe sur téléphone et ordinateur :
- iPhone : Safari → *Partager* → *Sur l'écran d'accueil* ;
- Android / Chrome / Edge : *Installer l'application* (menu du compte, en bas de la barre latérale).
Aucune donnée n'est conservée hors connexion sur l'appareil : seuls les fichiers de l'interface sont mis en cache.

### Mettre à jour
Poussez sur GitHub puis relancez le déploiement dans hPanel : `AUTO_MIGRATE` applique les nouvelles migrations
(après une sauvegarde automatique).

---

## B. VPS Hostinger (alternative)

### 1. Commander et préparer le VPS (hPanel)
1. VPS sous **Ubuntu 24.04** (sans panneau de contrôle) ; mot de passe root solide ou clé SSH.
2. Notez l'**adresse IP**, et créez un enregistrement DNS **A** `crm` → *IP du VPS*.

### 2. Installation automatique
Depuis le terminal du VPS (hPanel → VPS → *Terminal du navigateur*, ou `ssh root@IP`) :

```bash
curl -fsSL https://raw.githubusercontent.com/lucasA49/Gestionnaireclients/main/deploy/install-vps.sh -o install-vps.sh
less install-vps.sh                                   # (conseillé) relire le script
bash install-vps.sh crm.mondomaine.fr vous@email.fr   # domaine + email pour le certificat HTTPS
```

Le script installe Node.js 22, MariaDB et nginx ; crée un utilisateur système dédié, une base avec un
mot de passe aléatoire ; compile l'application ; active HTTPS (Let's Encrypt), le pare-feu et les mises à
jour de sécurité automatiques. Il peut être relancé sans risque.

### 3. Finaliser
```bash
sudo -u crm bash -lc 'cd /home/crm/app/server && npm run create-admin'   # votre compte admin
sudo -u crm nano /home/crm/app/server/.env                               # SMTP_USER, SMTP_PASS, SMTP_FROM
sudo -u crm pm2 reload gestion-clients --update-env
```
Sur un VPS, l'IP est fixe : autorisez-la dans Brevo (*Sécurité → IP autorisées*).

### Mettre à jour
```bash
sudo -u crm bash /home/crm/app/deploy/update.sh
```

### Sauvegardes sur le VPS
Automatiques chaque nuit dans `/home/crm/app/server/backups/` (14 jours). Copiez-les hors du serveur :
`rsync -a vps:/home/crm/app/server/backups/ ~/sauvegardes-crm/`.

---

## Emails avec Brevo

1. Compte gratuit sur brevo.com (300 emails / jour).
2. *Expéditeurs, domaines et IP dédiées* : ajoutez votre adresse d'envoi. Pour éviter les spams,
   **authentifiez votre domaine** (Brevo fournit des enregistrements DNS DKIM / DMARC à ajouter chez Hostinger).
3. *SMTP & API* → onglet *SMTP* : identifiant + « Générer une nouvelle clé SMTP ».
4. Renseignez `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, redémarrez, puis testez depuis *Paramètres*.

## Supervision
`https://votre-domaine.fr/api/health` répond `{"status":"ok"}` quand l'application et la base fonctionnent
(`503` si la base est injoignable).
