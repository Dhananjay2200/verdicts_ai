#!/usr/bin/env bash
set -euo pipefail

# Verdicts AI - Fast VPS Deployment Script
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

REQ_HASH="$(sha256sum "$ROOT_DIR/requirements.txt" | awk '{print $1}')"
REQ_STAMP="$ROOT_DIR/.deploy_req.sha256"
if [ -x "$ROOT_DIR/venv/bin/pip" ]; then
  PIP_BIN="$ROOT_DIR/venv/bin/pip"
elif [ -x "$ROOT_DIR/.venv/bin/pip" ]; then
  PIP_BIN="$ROOT_DIR/.venv/bin/pip"
else
  PIP_BIN="python3 -m pip"
fi

if [ ! -f "$REQ_STAMP" ] || [ "$(cat "$REQ_STAMP")" != "$REQ_HASH" ]; then
  echo "[*] requirements.txt changed — installing Python dependencies..."
  $PIP_BIN install -r "$ROOT_DIR/requirements.txt"
  echo "$REQ_HASH" > "$REQ_STAMP"
else
  echo "[*] Python dependencies unchanged — skipping pip install."
fi

echo "[*] Building React frontend bundle..."
cd "$ROOT_DIR/frontend"
LOCK_FILE="package.json"
if [ -f package-lock.json ]; then
  LOCK_FILE="package-lock.json"
fi
NPM_HASH="$(sha256sum "$LOCK_FILE" | awk '{print $1}')"
NPM_STAMP=".deploy_npm.sha256"

if [ ! -d node_modules ] || [ ! -f "$NPM_STAMP" ] || [ "$(cat "$NPM_STAMP")" != "$NPM_HASH" ]; then
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
  echo "$NPM_HASH" > "$NPM_STAMP"
else
  echo "[*] Frontend dependencies unchanged — skipping npm ci."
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
