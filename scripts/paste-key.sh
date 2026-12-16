#!/usr/bin/env bash
# Usage: bash scripts/paste-key.sh ALPACA_KEY_ID
# Copy the key first (Cmd+C). This reads your clipboard, saves it into .env
# under the name you give, then empties the clipboard. Nothing is printed.
set -euo pipefail
cd "$(dirname "$0")/.."
name="${1:?Give the key name, e.g. ALPACA_KEY_ID}"
[ -f .env ] || cp .env.example .env
val=$(pbpaste | tr -d '[:space:]"'"'")
if [ -z "$val" ] || [ "${#val}" -lt 8 ] || [ "${#val}" -gt 400 ]; then
  echo "Clipboard doesn't hold a single key (length ${#val}). Copy the key again and retry."
  exit 1
fi
KEY="$name" VAL="$val" python3 - <<'PY'
import os, re
k, v = os.environ["KEY"], os.environ["VAL"]
s = open(".env").read()
line = f"{k}={v}"
if re.search(rf"^[ \t]*{k}=", s, re.M):
    s = re.sub(rf"^[ \t]*{k}=.*$", lambda m: line, s, count=1, flags=re.M)
else:
    s = s.rstrip("\n") + "\n" + line + "\n"
open(".env", "w").write(s)
PY
printf '' | pbcopy
echo "Saved $name (${#val} characters). Clipboard cleared."
