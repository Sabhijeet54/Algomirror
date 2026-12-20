#!/usr/bin/env bash
# Run on your Mac. Copies the platform to the Oracle VM (the one Chesi runs on) and starts or updates it.
#
#   deploy/oracle/deploy.sh ubuntu@<vm-ip> ~/Downloads/ssh-key.key trade.sanchaytechnologies.com
set -euo pipefail

TARGET="${1:?Usage: $0 ubuntu@<vm-ip> <ssh-key-file> <domain>}"
KEY="${2:?Give the SSH private key file of the VM}"
DOMAIN="${3:?Give the domain, e.g. trade.sanchaytechnologies.com}"
EXTRA_DOMAINS="${4:-}"
SITE_ORIGINS="${5:-}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

chmod 600 "$KEY"
SSH=(ssh -i "$KEY" -o StrictHostKeyChecking=accept-new)

echo "→ Copying the platform to $TARGET"
rsync -az --delete -e "${SSH[*]}" \
  --exclude node_modules --exclude .git --exclude .env --exclude '.env.*' --exclude '.next' --exclude dist \
  --exclude 'Claude outputs' --exclude '*.tsbuildinfo' \
  "$ROOT/" "$TARGET:ctp/"

if [ -n "${SMTP_PASSWORD:-}" ]; then
  echo "→ Mail settings (sent over SSH stdin, merged into the VM's .env by setup.sh)"
  printf 'SMTP_HOST=%s\nSMTP_PORT=%s\nSMTP_USER=%s\nSMTP_PASSWORD=%s\nMAIL_FROM="%s"\nENQUIRY_NOTIFY_EMAIL=%s\n' \
    "${SMTP_HOST:?}" "${SMTP_PORT:-465}" "${SMTP_USER:?}" "$SMTP_PASSWORD" "${MAIL_FROM:?}" "${ENQUIRY_NOTIFY_EMAIL:-}" |
    "${SSH[@]}" "$TARGET" 'umask 077; cat > ctp-mail.env'
  # Second brand (Silverline): its own mailbox, when its password secret is set.
  if [ -n "${SILVERLINE_SMTP_PASSWORD:-}" ]; then
    printf 'SILVERLINE_SMTP_USER=%s\nSILVERLINE_SMTP_PASSWORD=%s\nSILVERLINE_ENQUIRY_NOTIFY_EMAIL=%s\n' \
      "${SILVERLINE_SMTP_USER:-info@silverlinesolution.in}" "$SILVERLINE_SMTP_PASSWORD" "${SILVERLINE_ENQUIRY_NOTIFY_EMAIL:-info@silverlinesolution.in}" |
      "${SSH[@]}" "$TARGET" 'umask 077; cat >> ctp-mail.env'
  fi
fi

if [ -n "${TELEGRAM_BOT_TOKEN:-}" ]; then
  echo "→ Telegram bot token (sent over SSH stdin, merged into the VM's .env by setup.sh)"
  printf 'TELEGRAM_BOT_TOKEN=%s\n' "$TELEGRAM_BOT_TOKEN" | "${SSH[@]}" "$TARGET" 'umask 077; cat > ctp-telegram.env'
fi

echo "→ Setting up / updating on the VM (the first build takes several minutes)"
"${SSH[@]}" "$TARGET" "sudo bash ctp/deploy/oracle/setup.sh $DOMAIN '$EXTRA_DOMAINS' '$SITE_ORIGINS'"
