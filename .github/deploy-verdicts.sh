#!/usr/bin/env bash
set -euo pipefail

if [ -z "${VPS_HOST:-}" ]; then echo "[-] Missing GitHub Secret: VPS_HOST"; exit 1; fi
if [ -z "${VPS_USER:-}" ]; then echo "[-] Missing GitHub Secret: VPS_USER"; exit 1; fi
if [ -z "${VPS_SSH_KEY:-}" ]; then echo "[-] Missing GitHub Secret: VPS_SSH_KEY"; exit 1; fi

install -d -m 700 ~/.ssh
if printf '%s' "$VPS_SSH_KEY" | grep -q "BEGIN "; then
  printf '%s\n' "$VPS_SSH_KEY" | tr -d '\r' > ~/.ssh/deploy_key
else
  printf '%s' "$VPS_SSH_KEY" | tr -d '[:space:]' | base64 -d > ~/.ssh/deploy_key
fi
chmod 600 ~/.ssh/deploy_key
trap 'rm -f ~/.ssh/deploy_key' EXIT

ssh-keygen -y -f ~/.ssh/deploy_key >/dev/null || {
  echo "[-] VPS_SSH_KEY is invalid or truncated. Paste either the full PEM key or output of: base64 -w0 ~/.ssh/github_deploy"
  exit 1
}

ssh_opts=(-4 -i ~/.ssh/deploy_key -p "${VPS_PORT:-22}" \
  -o StrictHostKeyChecking=accept-new \
  -o IdentitiesOnly=yes \
  -o ConnectTimeout=15 \
  -o ConnectionAttempts=2 \
  -o BatchMode=yes \
  -o ServerAliveInterval=15 \
  -o ServerAliveCountMax=4 \
)
host="${VPS_USER}@${VPS_HOST}"
socket="$RUNNER_TEMP/verdicts-ssh"
echo "Opening SSH connection..."
if ! ssh "${ssh_opts[@]}" -M -S "$socket" -o ControlPersist=60 -fN "$host"; then
  if [[ "${ALLOW_RETRY:-}" == true ]]; then
    echo "::warning::SSH connection failed before deployment. Retrying on another runner."
    echo "retry=true" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  echo "::error::Unable to establish SSH from the second runner. Check VPS SSH availability and firewall logs."
  exit 1
fi
trap 'ssh -S "$socket" -O exit "$host" 2>/dev/null || true; rm -f ~/.ssh/deploy_key' EXIT
echo "Connected. Starting deployment."
ssh "${ssh_opts[@]}" -S "$socket" "$host" \
  "APP_DIR='${VPS_APP_DIR:-}' SERVICE_NAME='${VPS_SERVICE_NAME:-verdicts-ai}' bash -s" << 'REMOTE_SCRIPT'
set -euo pipefail

if [ -z "$APP_DIR" ]; then
  for candidate in "$HOME/verdicts_ai" "/var/www/verdicts_ai" "/opt/verdicts_ai" "/root/verdicts_ai"; do
    if [ -d "$candidate/.git" ]; then
      APP_DIR="$candidate"
      break
    fi
  done
fi

if [ -z "$APP_DIR" ] || [ ! -d "$APP_DIR" ]; then
  echo "[-] Could not locate verdicts_ai directory on VPS. Set the VPS_APP_DIR secret."
  exit 1
fi

echo "[*] Deploying in $APP_DIR (service: $SERVICE_NAME)..."
cd "$APP_DIR"
git fetch origin main
git checkout main
rm -f frontend/package-lock.json
git pull --ff-only origin main
bash deploy.sh "$SERVICE_NAME"
REMOTE_SCRIPT
