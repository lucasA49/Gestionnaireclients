# Mise en production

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
