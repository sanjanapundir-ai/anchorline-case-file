#!/usr/bin/env bash
# Push every key in your local .env to Vercel (Production) without printing any value.
#   bash scripts/push-env.sh            (uses ./.env)
#   bash scripts/push-env.sh path/.env
# Values are piped through stdin, so they never appear in the terminal, the shell history,
# or the process list. Then redeploy:  vercel deploy --prod
set -euo pipefail
ENV_FILE="${1:-.env}"
[ -f "$ENV_FILE" ] || { echo "No $ENV_FILE found. Copy .env.example to .env and fill it in first."; exit 1; }
command -v vercel >/dev/null || { echo "Vercel CLI not found (npm i -g vercel)."; exit 1; }

# Paper only (brief + section 11): refuse anything else.
base=$(grep -E '^ALPACA_BASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"'"'" | sed 's:/*$::' || true)
if [ -n "$base" ] && [ "$base" != "https://paper-api.alpaca.markets" ]; then
  echo "Refusing: ALPACA_BASE_URL is not the Alpaca paper address."; exit 1
fi

pushed=0; skipped=0
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in ''|\#*) continue ;; esac
  key="${line%%=*}"; val="${line#*=}"
  key="$(echo "$key" | tr -d ' ')"
  [[ "$key" =~ ^[A-Z_][A-Z0-9_]*$ ]] || continue
  # strip matching surrounding quotes
  if [[ "$val" =~ ^\"(.*)\"$ ]] || [[ "$val" =~ ^\'(.*)\'$ ]]; then val="${BASH_REMATCH[1]}"; fi
  if [ -z "$val" ]; then echo "  skip  $key (empty)"; skipped=$((skipped+1)); continue; fi
  if [[ "$key" =~ (KEY|SECRET|TOKEN|DATABASE_URL|PASSWORD) ]]; then mode="--sensitive"; else mode="--no-sensitive"; fi
  if printf '%s' "$val" | vercel env add "$key" production --force $mode >/dev/null 2>&1; then
    echo "  set   $key"; pushed=$((pushed+1))
  else
    echo "  FAIL  $key (run: vercel env add $key production --force)"; 
  fi
done < "$ENV_FILE"
echo "Done: $pushed set, $skipped empty. Now run: vercel deploy --prod"
