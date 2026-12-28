#!/usr/bin/env bash
# Deploy shomalicard-v2 to the shared server.
#
# Fast path: push images to a private registry running on the server, then pull
# only the changed layers (usually a few MB instead of a full ~200MB transfer).
# Fallback: stream a zstd-compressed `docker save` tarball.
#
# Usage:
#   scripts/deploy.sh                 # build + registry push/pull + up
#   scripts/deploy.sh --no-build      # reuse local images, just ship + up
#   scripts/deploy.sh --fallback      # force tarball transfer
#   scripts/deploy.sh --rollback      # switch back to :prev images
#   scripts/deploy.sh --gc            # prune dangling images + registry blobs
set -euo pipefail

cd "$(dirname "$0")/.."

SERVER="${SERVER:-root@95.38.186.227}"
REMOTE_DIR="${REMOTE_DIR:-/var/www/v2.shomalicard.ir}"
REGISTRY_HOST="${REGISTRY_HOST:-127.0.0.1:5000}"
REGISTRY_CONTAINER="${REGISTRY_CONTAINER:-shomalicard-v2-registry}"
API_IMAGE="shomalicard-v2-api"
WEB_IMAGE="shomalicard-v2-web"
COMPOSE="docker compose -f docker-compose.prod.yml"
BUILD=1
TRANSFER="registry"
ROLLBACK=0
GC=0
for arg in "$@"; do
  case "$arg" in
    --no-build) BUILD=0 ;;
    --fallback) TRANSFER="tar" ;;
    --rollback) ROLLBACK=1 ;;
    --gc) GC=1 ;;
    *) echo "unknown flag: $arg" >&2; exit 1 ;;
  esac
done

# `NEXT_PUBLIC_*` values are inlined into the Next.js bundle at build time, so
# they must be available as docker build args. Read them from the local .env
# when they are not already exported in the shell.
read_env_value() {
  [[ -f .env ]] || return 0
  { grep -E "^$1=" .env || true; } | tail -n1 | cut -d= -f2- \
    | sed -e 's/^"//' -e 's/"$//'
}
if [[ -z "${NEXT_PUBLIC_NESHAN_MAP_KEY:-}" ]]; then
  NEXT_PUBLIC_NESHAN_MAP_KEY="$(read_env_value NEXT_PUBLIC_NESHAN_MAP_KEY)"
  export NEXT_PUBLIC_NESHAN_MAP_KEY
fi

remote() { ssh "$SERVER" "$@"; }

if [[ "$GC" == "1" ]]; then
  echo "==> pruning dangling images"
  remote "docker image prune -f"
  echo "==> garbage-collecting registry"
  remote "docker inspect '$REGISTRY_CONTAINER' >/dev/null 2>&1 && { \
      docker stop '$REGISTRY_CONTAINER' >/dev/null; \
      docker run --rm --volumes-from '$REGISTRY_CONTAINER' registry:2 \
        garbage-collect --delete-untagged /etc/docker/registry/config.yml; \
      docker start '$REGISTRY_CONTAINER' >/dev/null; }" \
    || echo "registry GC skipped (container not running)"
  exit 0
fi

if [[ "$ROLLBACK" == "1" ]]; then
  echo "==> rolling back to :prev"
  remote "cd '$REMOTE_DIR' && \
    docker tag ${API_IMAGE}:prev ${API_IMAGE}:latest && \
    docker tag ${WEB_IMAGE}:prev ${WEB_IMAGE}:latest && \
    $COMPOSE up -d --no-build api web"
  exit 0
fi

if [[ "$BUILD" == "1" ]]; then
  echo "==> building images"
  DOCKER_BUILDKIT=1 docker build -t "${API_IMAGE}:latest" apps/api
  DOCKER_BUILDKIT=1 docker build \
    -t "${WEB_IMAGE}:latest" --build-arg API_URL=http://api:4000 \
    --build-arg NEXT_PUBLIC_SITE_URL=https://shomalicard.ir \
    --build-arg NEXT_PUBLIC_NESHAN_MAP_KEY="${NEXT_PUBLIC_NESHAN_MAP_KEY:-}" \
    apps/web
fi

echo "==> syncing compose and nginx config"
scp -q docker-compose.prod.yml "$SERVER:$REMOTE_DIR/docker-compose.prod.yml"
scp -q infra/nginx/nginx.conf infra/nginx/locations.inc infra/nginx/security.txt \
  "$SERVER:$REMOTE_DIR/infra/nginx/"

if [[ "$TRANSFER" == "registry" ]]; then
  echo "==> ensuring registry on server"
  if ! remote "docker image inspect registry:2 >/dev/null 2>&1"; then
    echo "    registry:2 missing on server; falling back to tarball transfer" >&2
    TRANSFER="tar"
  else
    remote "docker inspect '$REGISTRY_CONTAINER' >/dev/null 2>&1 || \
      docker run -d --restart unless-stopped --name '$REGISTRY_CONTAINER' \
        -e REGISTRY_STORAGE_DELETE_ENABLED=true \
        -p 127.0.0.1:5000:5000 registry:2 >/dev/null"
  fi
fi

# Save the currently running images as the rollback point *before* shipping.
echo "==> saving rollback point"
remote "for img in $API_IMAGE $WEB_IMAGE; do \
    docker image inspect \$img:latest >/dev/null 2>&1 && \
    docker tag \$img:latest \$img:prev || true; done"

if [[ "$TRANSFER" == "registry" ]]; then

  echo "==> opening tunnel to registry"
  ssh -o ExitOnForwardFailure=yes -N -L 5500:127.0.0.1:5000 "$SERVER" &
  TUNNEL_PID=$!
  trap 'kill $TUNNEL_PID 2>/dev/null || true' EXIT
  for _ in $(seq 1 20); do
    curl -sf http://127.0.0.1:5500/v2/ >/dev/null 2>&1 && break
    sleep 0.5
  done

  echo "==> pushing changed layers"
  for img in "$API_IMAGE" "$WEB_IMAGE"; do
    docker tag "${img}:latest" "127.0.0.1:5500/${img}:latest"
    docker push "127.0.0.1:5500/${img}:latest"
  done

  echo "==> pulling on server"
  remote "for img in $API_IMAGE $WEB_IMAGE; do \
      docker pull 127.0.0.1:5000/\$img:latest >/dev/null && \
      docker tag 127.0.0.1:5000/\$img:latest \$img:latest; done"
else
  echo "==> transferring compressed tarball"
  docker save "${API_IMAGE}:latest" "${WEB_IMAGE}:latest" \
    | zstd -3 -T0 \
    | remote "zstd -d -T0 | docker load"
fi

echo "==> restarting"
remote "cd '$REMOTE_DIR' && \
  $COMPOSE up -d --no-build api web nginx && \
  $COMPOSE exec -T nginx nginx -t && \
  $COMPOSE exec -T nginx nginx -s reload"

echo "==> waiting for health"
for _ in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 \
    https://shomalicard.ir/api/health || true)
  [[ "$code" == "200" ]] && { echo "healthy"; break; }
  sleep 3
done
curl -s https://shomalicard.ir/api/health; echo
