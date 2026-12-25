#!/usr/bin/env bash
# Background sampler: docker stats (CPU/RAM) for the benchmark project,
# PostgreSQL connection/activity counters and Redis stats.
set -euo pipefail

OUT_DIR="$1"
STOP_FILE="$2"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

COMPOSE=(docker compose -f docker-compose.prod.yml -f docker-compose.bench.yml)
POSTGRES_USER="${POSTGRES_USER:-shomalicard}"
POSTGRES_DB="${POSTGRES_DB:-shomalicard}"

mkdir -p "$OUT_DIR"

while [ ! -f "$STOP_FILE" ]; do
  TS="$(date +%s)"
  CONTAINERS="$(docker ps --filter 'name=shomalicard-v2' --format '{{.Names}}' | tr '\n' ' ')"
  if [ -n "${CONTAINERS// /}" ]; then
    # shellcheck disable=SC2086
    docker stats --no-stream --format '{{json .}}' $CONTAINERS 2>/dev/null \
      | jq -c -s --argjson ts "$TS" '{ts: $ts, stats: .}' \
      >> "$OUT_DIR/server-stats.jsonl" || true
  fi

  ${COMPOSE[@]} exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
    "SELECT json_build_object(
       'ts', extract(epoch from now()),
       'conn_total', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()),
       'conn_active', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state = 'active'),
       'conn_idle', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state = 'idle'),
       'conn_active_waiting', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state = 'active' AND wait_event IS NOT NULL AND wait_event_type <> 'Client'),
       'max_connections', current_setting('max_connections')::int,
       'xact_commit', (SELECT xact_commit FROM pg_stat_database WHERE datname = current_database()),
       'xact_rollback', (SELECT xact_rollback FROM pg_stat_database WHERE datname = current_database()),
       'blks_hit', (SELECT blks_hit FROM pg_stat_database WHERE datname = current_database()),
       'blks_read', (SELECT blks_read FROM pg_stat_database WHERE datname = current_database()),
       'deadlocks', (SELECT deadlocks FROM pg_stat_database WHERE datname = current_database())
     );" >> "$OUT_DIR/pg-stats.jsonl" 2>/dev/null || true

  ${COMPOSE[@]} exec -T redis redis-cli INFO stats 2>/dev/null \
    | tr -d '\r' | sed "s/^/${TS} /" >> "$OUT_DIR/redis-stats.txt" || true

  echo "$TS $(cat /proc/loadavg)" >> "$OUT_DIR/host-load.txt" || true

  sleep 3
done
