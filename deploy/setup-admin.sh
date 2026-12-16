#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
host=admin.verdicts.in
port=${1:-8088}
[[ "$port" =~ ^[0-9]{1,5}$ ]] || exit 1
curl -fsS --max-time 6 "http://127.0.0.1:$port/api/v1/health/live" |
  python3 -c 'import json,sys; sys.exit(json.load(sys.stdin).get("service") != "Verdicts AI")' ||
  { echo "Could not verify Verdicts AI on $port. Check the upstream port."; exit 1; }
sudo nginx -t
site="/etc/nginx/sites-available/$host"
link="/etc/nginx/sites-enabled/$host"
conf=$(sudo nginx -T 2>/dev/null)
if sudo test -e "$site" || sudo test -L "$link" || sudo test -e "$link" ||
   grep -Eq 'server_name[^;]*admin\.verdicts\.in([[:space:]]|;)' <<<"$conf"; then
  echo "An admin configuration already exists. Check it before installing another."
  exit 1
fi
sudo certbot certonly --nginx --cert-name "$host" -d "$host" --keep-until-expiring
sudo test -s "/etc/letsencrypt/live/$host/fullchain.pem"
sudo test -s "/etc/letsencrypt/live/$host/privkey.pem"
sed "s/127.0.0.1:8088/127.0.0.1:$port/" deploy/admin.verdicts.in.conf.example |
  sudo tee "$site" >/dev/null
sudo ln -s "$site" "$link"
if ! sudo nginx -t || ! sudo systemctl reload nginx; then
  sudo unlink "$link"
  echo "Admin configuration disabled. Inspect $site."
  exit 1
fi
curl -fsS --max-time 10 -o /dev/null -w 'Admin HTTP %{http_code}\n' "https://$host/"
