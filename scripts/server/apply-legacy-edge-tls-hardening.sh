#!/usr/bin/env bash
# Restrict the public edge's TLS 1.2 cipher list for shomalicard.ir to AEAD-only
# suites (docs/security-hardening.md, SEC-21). Idempotent.
#
# Usage: ./apply-legacy-edge-tls-hardening.sh root@95.38.186.227
set -euo pipefail
SERVER="${1:?usage: $0 root@host}"

ssh "$SERVER" 'bash -s' <<'REMOTE'
set -euo pipefail
DIR=/var/www/shomalicard.ir/infra/nginx
FILE="$DIR/nginx.conf"
cp --update=none "$FILE" "$FILE.bak-sec-tls" 2>/dev/null || true
python3 - "$FILE" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
old = "    ssl_ciphers         HIGH:!aNULL:!MD5;\n"
new = ("    # SEC-21: AEAD-only TLS 1.2 suites (Mozilla intermediate / OWASP TLS\n"
       "    # cipher cheat sheet); \"HIGH:!aNULL:!MD5\" still offered CBC suites.\n"
       "    ssl_ciphers         ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-CHACHA20-POLY1305:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384;\n"
       "    ssl_ecdh_curve      X25519:secp256r1:secp384r1;\n")
if old in s:
    open(p, "w").write(s.replace(old, new, 1))
    print("patched")
elif "ECDHE-ECDSA-CHACHA20-POLY1305" in s:
    print("already patched")
else:
    raise SystemExit("unexpected ssl_ciphers shape - patch manually")
PY
docker exec shomalicard-nginx-1 nginx -t
docker exec shomalicard-nginx-1 nginx -s reload
REMOTE
