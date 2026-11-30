#!/usr/bin/env bash
# Met à jour l'application sur le VPS (à lancer avec l'utilisateur « crm ») :
#   sudo -u crm bash /home/crm/app/deploy/update.sh
# Une sauvegarde de la base est faite automatiquement avant toute migration.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
trap 'printf "\n\033[31m✖ Échec ligne %s : l’ancienne version continue de tourner.\033[0m\n" "$LINENO" >&2' ERR

echo "→ Récupération du code"
git pull --ff-only -q
echo "→ Dépendances"
npm ci --silent && npm ci --silent --prefix server && npm ci --silent --prefix client
echo "→ Compilation de l'interface"
npm run -s build
echo "→ Migrations de la base (avec sauvegarde)"
npm run -s migrate
echo "→ Redémarrage sans coupure"
pm2 reload gestion-clients --update-env >/dev/null
for i in {1..15}; do curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:3000/api/health >/dev/null
echo "✔ Mise à jour terminée ($(git log -1 --format='%h — %s'))"
