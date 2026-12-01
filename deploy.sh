#!/usr/bin/env bash
set -euo pipefail

# Verdicts AI - VPS Deployment Script
# Pulls are handled by CI (or run `git pull --ff-only origin main` manually before calling).
# Usage: bash deploy.sh [systemd-service-name]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_NAME="${1:-${VPS_SERVICE_NAME:-verdicts-ai}}"
PORT="${PORT:-8088}"

if [ -f "$ROOT_DIR/.env" ]; then
  ENV_PORT="$(grep -E '^PORT=' "$ROOT_DIR/.env" | tail -n 1 | cut -d '=' -f 2 | tr -d '\r"' || true)"
  if [ -n "$ENV_PORT" ]; then
    PORT="$ENV_PORT"
  fi
fi

echo "[*] Installing Python dependencies..."
if [ -x "$ROOT_DIR/venv/bin/pip" ]; then
  "$ROOT_DIR/venv/bin/pip" install -r "$ROOT_DIR/requirements.txt"
elif [ -x "$ROOT_DIR/.venv/bin/pip" ]; then
  "$ROOT_DIR/.venv/bin/pip" install -r "$ROOT_DIR/requirements.txt"
else
  python3 -m pip install -r "$ROOT_DIR/requirements.txt"
fi

echo "[*] Building React frontend bundle..."
cd "$ROOT_DIR/frontend"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
npm run build
cd "$ROOT_DIR"

echo "[*] Restarting systemd service: $SERVICE_NAME..."
if [ "$(id -u)" -eq 0 ]; then
  systemctl restart "$SERVICE_NAME"
  if command -v nginx >/dev/null 2>&1 && nginx -t >/dev/null 2>&1; then
    systemctl reload nginx || true
  fi
else
  sudo -n systemctl restart "$SERVICE_NAME"
  if command -v nginx >/dev/null 2>&1 && sudo -n nginx -t >/dev/null 2>&1; then
    sudo -n systemctl reload nginx || true
  fi
fi

echo "[*] Waiting for backend health check on http://127.0.0.1:${PORT}/api/v1/health/live..."
for i in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/v1/health/live" >/dev/null 2>&1; then
    STATUS_CODE="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/")"
    echo "[+] Deployment healthy! GET / returned HTTP $STATUS_CODE"
    exit 0
  fi
  sleep 1
done

echo "[-] Backend did not pass health check on port ${PORT}."
exit 1
