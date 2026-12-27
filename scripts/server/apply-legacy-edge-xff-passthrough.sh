#!/usr/bin/env bash
# Patch the shared public-TLS edge (`shomalicard-nginx-1`) so that its
# `location /` forwards the CDN-provided X-Forwarded-For chain untouched
# (docs/security-hardening.md, SEC-11). Idempotent: running it twice is a no-op.
#
# Usage: ./apply-legacy-edge-xff-passthrough.sh root@95.38.186.227
set -euo pipefail
SERVER="${1:?usage: $0 root@host}"

ssh "$SERVER" 'bash -s' <<'REMOTE'
set -euo pipefail
DIR=/var/www/shomalicard.ir/infra/nginx
FILE="$DIR/locations.inc"
cp --update=none "$FILE" "$FILE.bak-sec-fix" 2>/dev/null || true
python3 - "$FILE" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
old = ("    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n"
       "    proxy_set_header X-Forwarded-Proto $forwarded_proto;\n"
       "    proxy_set_header Upgrade $http_upgrade;")
new = ("    # SEC-11: pass the CDN-provided chain through untouched. Appending\n"
       "    # $remote_addr here would inject the ArvanCloud edge node IP because\n"
       "    # this layer cannot resolve the real client IP.\n"
       "    proxy_set_header X-Forwarded-For $http_x_forwarded_for;\n"
       "    proxy_set_header X-Forwarded-Proto $forwarded_proto;\n"
       "    proxy_set_header Upgrade $http_upgrade;")
if old in s:
    open(p, "w").write(s.replace(old, new, 1))
    print("patched")
elif new.splitlines()[3] in s:
    print("already patched")
else:
    raise SystemExit("unexpected locations.inc shape - patch manually")
PY
docker exec shomalicard-nginx-1 nginx -t
docker exec shomalicard-nginx-1 nginx -s reload
REMOTE
