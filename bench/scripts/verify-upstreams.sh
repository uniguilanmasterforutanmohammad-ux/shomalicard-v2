#!/usr/bin/env bash
# Sends a burst of requests through Nginx and proves that the API upstream is
# actually spread across the expected number of healthy replicas by reading the
# `up=` field of the benchmark Nginx access log.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

COMPOSE=(docker compose -f docker-compose.prod.yml -f docker-compose.bench.yml)
NGINX_PORT="${NGINX_PORT:-8092}"
EXPECTED="${1:-1}"
REQUESTS="${REQUESTS:-120}"
HOST_BASE_URL="http://localhost:${NGINX_PORT}"

NGINX_ID="$(${COMPOSE[@]} ps -q nginx | head -1)"
if [ -z "$NGINX_ID" ]; then
  echo "nginx container not found" >&2
  exit 1
fi

BEFORE="$(docker logs "$NGINX_ID" 2>&1 | wc -l)"
for _ in $(seq 1 "$REQUESTS"); do
  curl -s -o /dev/null "$HOST_BASE_URL/api/cities"
done
sleep 1
LINES="$(docker logs "$NGINX_ID" 2>&1 | tail -n +$((BEFORE + 1)))"

echo "upstream distribution (expected ${EXPECTED}):"
echo "$LINES" | grep -o 'up=[0-9.]*:4000' | sort | uniq -c | sort -rn

UNIQUE="$(echo "$LINES" | grep -o 'up=[0-9.]*:4000' | sort -u | wc -l | tr -d ' ')"
echo "expected=${EXPECTED} unique_upstreams=${UNIQUE}"
if [ "$UNIQUE" -ne "$EXPECTED" ]; then
  echo "ERROR: expected ${EXPECTED} upstream replicas, saw ${UNIQUE}" >&2
  exit 1
fi
