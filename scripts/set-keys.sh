#!/usr/bin/env bash
# Asks for each empty key in .env, one at a time. What you paste is hidden and
# written straight into .env. Press Enter on an empty prompt to skip a key.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env

KEYS=(ALPACA_KEY_ID ALPACA_SECRET_KEY GEMINI_API_KEY ANTHROPIC_API_KEY DATABASE_URL RESEND_API_KEY
      SYSTEM_EMAIL RESEND_WEBHOOK_SECRET INBOUND_ADDRESS OWNER_ALERT_EMAIL)

for k in "${KEYS[@]}"; do
  cur=$(grep -E "^${k}=" .env | head -1 | cut -d= -f2- | tr -d '[:space:]' || true)
  if [ -n "$cur" ] && [ "${1:-}" != "--all" ]; then echo "  ok    $k (already set)"; continue; fi
  printf "Paste %s, then press Enter (hidden; Enter alone skips): " "$k"
  IFS= read -rs val; echo
  val=$(printf '%s' "$val" | tr -d '[:space:]"'"'")
  [ -z "$val" ] && { echo "  skip  $k"; continue; }
  KEY="$k" VAL="$val" python3 - <<'PY'
import os, re
k, v = os.environ["KEY"], os.environ["VAL"]
p = ".env"; s = open(p).read()
line = f"{k}={v}"
s = re.sub(rf"^{k}=.*$", lambda m: line, s, count=1, flags=re.M) if re.search(rf"^{k}=", s, re.M) else s.rstrip("\n") + "\n" + line + "\n"
open(p, "w").write(s)
PY
  echo "  saved $k"
done
echo "Done. Next: bash scripts/push-env.sh && npm run smoke-test"
