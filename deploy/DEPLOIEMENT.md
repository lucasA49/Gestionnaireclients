# Mise en production

## Installation rapide sur Hostinger (recommandé)

> ⚠️ Il faut un **VPS** (ex. offre « KVM 1 »). Les hébergements web mutualisés Hostinger
> ne proposent pas PostgreSQL et ne conviennent pas.

### 1. Commander et préparer le VPS (hPanel)
1. Commandez un VPS, système **Ubuntu 24.04** (sans panneau de contrôle).
2. Définissez un mot de passe root solide — ou mieux, ajoutez votre clé SSH.
3. Notez l'**adresse IP** du VPS.

### 2. Faire pointer un nom de domaine vers le VPS
Dans hPanel → *Domaines* → *DNS / Nameservers*, ajoutez un enregistrement :

| Type | Nom | Valeur | TTL |
|---|---|---|---|
| A | `crm` | *IP du VPS* | 3600 |

→ l'application sera sur `https://crm.mondomaine.fr`. Attendez quelques minutes la propagation.

### 3. Lancer l'installation automatique
Connectez-vous au VPS (hPanel → VPS → **Terminal du navigateur**, ou `ssh root@IP`) puis :

```bash
curl -fsSL https://raw.githubusercontent.com/lucasA49/Gestionnaireclients/main/deploy/install-vps.sh -o install-vps.sh
less install-vps.sh                                   # (conseillé) relire le script
bash install-vps.sh crm.mondomaine.fr vous@email.fr   # domaine + email pour le certificat HTTPS
```

Le script (≈ 5 min) installe Node.js, PostgreSQL, nginx ; crée un utilisateur système dédié,
une base avec un mot de passe aléatoire, compile l'application, active **HTTPS** (Let's Encrypt,
renouvelé automatiquement), le **pare-feu** et les **mises à jour de sécurité automatiques**.
Il peut être relancé sans risque.

### 4. Finaliser
```bash
sudo -u crm bash -lc 'cd /home/crm/app/server && npm run create-admin'   # votre compte admin
sudo -u crm nano /home/crm/app/server/.env                               # SMTP_USER, SMTP_PASS, SMTP_FROM (Brevo)
sudo -u crm pm2 reload gestion-clients --update-env
```
Puis ouvrez `https://crm.mondomaine.fr` → *Paramètres* : vos informations d'entreprise, et
*Envoi des emails → Envoyer un test*.

### Mettre à jour plus tard
```bash
sudo -u crm bash /home/crm/app/deploy/update.sh
```
(récupère le code, compile, sauvegarde la base, applique les migrations, redémarre sans coupure)

---

## Installation manuelle (autre hébergeur)

Guide pour un serveur Linux (Ubuntu / Debian) avec un nom de domaine, par ex. `crm.mondomaine.fr`.

## 1. Prérequis sur le serveur

```bash
# Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
# PostgreSQL, nginx, certbot
sudo apt install -y postgresql nginx certbot python3-certbot-nginx
sudo npm install -g pm2
```

## 2. Base de données (mot de passe fort obligatoire)

```bash
sudo -u postgres psql -c "CREATE ROLE gestion WITH LOGIN PASSWORD 'UN-MOT-DE-PASSE-LONG-ET-ALEATOIRE';"
sudo -u postgres createdb -O gestion gestion_clients
```

## 3. Application

```bash
git clone https://github.com/lucasA49/Gestionnaireclients.git && cd Gestionnaireclients
npm run install:all
cp server/.env.example server/.env && chmod 600 server/.env
nano server/.env      # NODE_ENV=production, CLIENT_URL=https://crm.mondomaine.fr, DATABASE_URL, SMTP_*
npm run build         # compile l'interface (servie par l'API)
npm run migrate       # crée / met à jour les tables
cd server && npm run create-admin && cd ..
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup   # redémarre seul au reboot
```

## 4. HTTPS

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/gestion-clients   # adapter le domaine
sudo ln -s /etc/nginx/sites-available/gestion-clients /etc/nginx/sites-enabled/
sudo certbot --nginx -d crm.mondomaine.fr
sudo nginx -t && sudo systemctl reload nginx
```

Fermez tout sauf SSH / HTTP / HTTPS : `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`.
PostgreSQL ne doit **pas** être exposé sur Internet (écoute sur `localhost` par défaut).

## 5. Mise à jour

```bash
git pull && npm run install:all && npm run build && npm run migrate && pm2 reload gestion-clients
```

`npm run migrate` fait une sauvegarde automatique avant d'appliquer une migration.

## 6. Sauvegardes

- Automatiques chaque nuit à 2 h dans `server/backups/` (conservées 14 jours — `BACKUP_HOUR`, `BACKUP_RETENTION_DAYS`).
- Manuelles : `npm run db:backup --prefix server` ou depuis *Paramètres → Sauvegardes*.
- **Copiez-les hors du serveur** (une sauvegarde sur le même disque ne protège pas d'une panne) :
  `rsync -a serveur:Gestionnaireclients/server/backups/ ~/sauvegardes-crm/` (tâche cron sur une autre machine).
- Restauration : `npm run db:restore --prefix server` (liste) puis `npm run db:restore --prefix server -- <fichier>`.

## 7. Supervision

- `pm2 logs gestion-clients`, `pm2 monit`
- `https://crm.mondomaine.fr/api/health` répond `{"status":"ok"}` si l'API et la base fonctionnent.

## Emails avec Brevo

1. Compte gratuit sur brevo.com (300 emails / jour).
2. *Expéditeurs, domaines et IP dédiées* : ajoutez votre adresse d'envoi. Pour une bonne délivrabilité
   (éviter les spams), **authentifiez votre domaine** : Brevo fournit des enregistrements DNS
   (DKIM, DMARC) à ajouter dans la zone DNS de votre domaine chez Hostinger.
3. *SMTP & API* → onglet *SMTP* : identifiant SMTP + « Générer une nouvelle clé SMTP ».
4. Dans `server/.env` : `SMTP_USER`, `SMTP_PASS` (la clé), `SMTP_FROM="Mon Entreprise <contact@mondomaine.fr>"`,
   puis redémarrez l'API et testez depuis *Paramètres → Envoi des emails*.
