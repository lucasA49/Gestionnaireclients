#!/usr/bin/env bash
# =====================================================================
#  Installation automatique du Gestionnaire Clients sur un VPS Ubuntu
#  (testé pour Ubuntu 22.04 / 24.04 — ex. Hostinger VPS « KVM 1 »)
#
#  Usage (en root) :
#     bash install-vps.sh crm.mondomaine.fr vous@email.fr
#
#  Prérequis : le domaine pointe déjà vers l'IP du VPS (enregistrement DNS A).
#  Le script peut être relancé sans risque : il ne recrée pas ce qui existe.
#  (Pour l'hébergement Node.js mutualisé Hostinger, voir plutôt deploy/DEPLOIEMENT.md.)
# =====================================================================
set -Eeuo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
REPO="${REPO:-https://github.com/lucasA49/Gestionnaireclients.git}"
BRANCH="${BRANCH:-main}"
APP_USER="crm"
APP_DIR="/home/${APP_USER}/app"
DB_NAME="gestion_clients"
DB_USER="gestion"

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✔\033[0m %s\n' "$*"; }
fail() { printf '\n\033[31m✖ %s\033[0m\n' "$*" >&2; exit 1; }
trap 'fail "Erreur ligne $LINENO. Corrigez le problème puis relancez le script (il reprendra là où il s’est arrêté)."' ERR

# ---------------------------------------------------------------------
[[ $EUID -eq 0 ]] || fail "À lancer en root : sudo bash install-vps.sh <domaine> <email>"
[[ -n "$DOMAIN" && -n "$EMAIL" ]] || fail "Usage : bash install-vps.sh crm.mondomaine.fr vous@email.fr"
[[ "$DOMAIN" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] || fail "Domaine invalide : $DOMAIN"
[[ "$EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] || fail "Email invalide : $EMAIL"
. /etc/os-release
[[ "${ID:-}" == "ubuntu" || "${ID:-}" == "debian" ]] || fail "Système non supporté (${PRETTY_NAME:-inconnu}) : utilisez Ubuntu 24.04"

bold "1/9 · Vérification du DNS"
apt-get update -qq && apt-get install -y -qq curl dnsutils >/dev/null
SERVER_IP=$(curl -4 -fsS https://api.ipify.org || true)
DOMAIN_IP=$(dig +short A "$DOMAIN" | tail -1)
if [[ -z "$DOMAIN_IP" || "$DOMAIN_IP" != "$SERVER_IP" ]]; then
  fail "$DOMAIN pointe vers « ${DOMAIN_IP:-rien} » au lieu de $SERVER_IP.
   Créez un enregistrement DNS de type A : $DOMAIN → $SERVER_IP (hPanel → Domaines → DNS),
   attendez quelques minutes puis relancez le script."
fi
ok "$DOMAIN → $SERVER_IP"

bold "2/9 · Mises à jour et paquets système"
export DEBIAN_FRONTEND=noninteractive
apt-get upgrade -y -qq >/dev/null
apt-get install -y -qq git nginx mariadb-server ufw certbot python3-certbot-nginx unattended-upgrades openssl >/dev/null
systemctl enable --now mariadb >/dev/null
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null # mises à jour de sécurité automatiques
ok "nginx, MariaDB, certbot, pare-feu, mises à jour automatiques"

bold "3/9 · Node.js 22"
if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
command -v pm2 >/dev/null || npm install -g pm2 --silent >/dev/null
ok "Node $(node -v), pm2 $(pm2 -v)"

bold "4/9 · Utilisateur système dédié (l'application ne tourne pas en root)"
id "$APP_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$APP_USER"
ok "utilisateur « $APP_USER »"

bold "5/9 · Base de données MariaDB"
ENV_FILE="$APP_DIR/server/.env"
if [[ -f "$ENV_FILE" ]] && grep -q '^DATABASE_URL=' "$ENV_FILE"; then
  DB_PASS=$(grep '^DATABASE_URL=' "$ENV_FILE" | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')
  ok "configuration existante conservée"
else
  DB_PASS=$(openssl rand -hex 24)
fi
# Utilisateur déclaré pour « localhost » (socket) et « 127.0.0.1 » (TCP) : MariaDB les distingue
mariadb <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost', '$DB_USER'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
ok "base « $DB_NAME » (mot de passe aléatoire, accessible uniquement en local)"

bold "6/9 · Récupération de l'application"
if [[ -d "$APP_DIR/.git" ]]; then
  sudo -u "$APP_USER" git -C "$APP_DIR" pull --ff-only -q
else
  sudo -u "$APP_USER" git clone -q --branch "$BRANCH" "$REPO" "$APP_DIR"
fi
if [[ ! -f "$ENV_FILE" ]]; then
  cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=3000
CLIENT_URL=https://$DOMAIN
DATABASE_URL=mysql://$DB_USER:$DB_PASS@127.0.0.1:3306/$DB_NAME
APP_TIMEZONE=Europe/Paris

# Envoi d'emails via Brevo (SMTP & API → onglet SMTP). SMTP_FROM : expéditeur validé dans Brevo.
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

BACKUP_HOUR=2
BACKUP_RETENTION_DAYS=14
EOF
fi
chown "$APP_USER:$APP_USER" "$ENV_FILE" && chmod 600 "$ENV_FILE"
ok "code dans $APP_DIR, configuration dans server/.env (lisible par $APP_USER uniquement)"

bold "7/9 · Installation, compilation, migrations"
sudo -u "$APP_USER" bash -lc "cd '$APP_DIR' && npm ci --silent && npm ci --silent --prefix server && npm ci --silent --prefix client && npm run -s build && npm run -s migrate"
ok "application prête"

bold "8/9 · Démarrage permanent (pm2)"
sudo -u "$APP_USER" bash -lc "cd '$APP_DIR' && (pm2 describe gestion-clients >/dev/null 2>&1 && pm2 reload ecosystem.config.cjs || pm2 start ecosystem.config.cjs) && pm2 save" >/dev/null
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null
for i in {1..15}; do curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:3000/api/health >/dev/null || fail "L'API ne répond pas : consultez « sudo -u $APP_USER pm2 logs gestion-clients »"
ok "API en ligne, redémarrage automatique au reboot"

bold "9/9 · nginx, HTTPS (Let's Encrypt) et pare-feu"
cat > /etc/nginx/sites-available/gestion-clients <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    server_tokens off;
    client_max_body_size 2m;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;
    add_header X-Robots-Tag "noindex, nofollow" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              \$host;
        proxy_set_header X-Real-IP         \$remote_addr;
        proxy_set_header X-Forwarded-For   \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
    }
}
EOF
ln -sf /etc/nginx/sites-available/gestion-clients /etc/nginx/sites-enabled/gestion-clients
rm -f /etc/nginx/sites-enabled/default
nginx -t -q && systemctl reload nginx
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect -q
ufw allow OpenSSH >/dev/null && ufw allow 'Nginx Full' >/dev/null && ufw --force enable >/dev/null
ok "https://$DOMAIN (certificat renouvelé automatiquement), ports ouverts : SSH, HTTP, HTTPS"

if curl -fsS "https://$DOMAIN/api/health" >/dev/null 2>&1; then
  ok "vérification finale : https://$DOMAIN/api/health répond"
else
  printf '  ⚠️  https://%s ne répond pas encore depuis le serveur (normal si le DNS se propage encore)\n' "$DOMAIN"
fi

bold "✅ Installation terminée"
cat <<EOF

  Il reste 2 étapes :

  1. Créer votre compte administrateur :
       sudo -u $APP_USER bash -lc 'cd $APP_DIR/server && npm run create-admin'

  2. (Emails) Renseigner SMTP_USER, SMTP_PASS et SMTP_FROM de Brevo :
       sudo -u $APP_USER nano $ENV_FILE
       sudo -u $APP_USER pm2 reload gestion-clients
     puis Paramètres → Envoi des emails → « Envoyer un test ».

  Ouvrez ensuite https://$DOMAIN

  Mises à jour futures :  sudo -u $APP_USER bash $APP_DIR/deploy/update.sh
  Journaux :              sudo -u $APP_USER pm2 logs gestion-clients
EOF
