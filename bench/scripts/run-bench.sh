#!/usr/bin/env bash
# Repeatable replica comparison benchmark.
#
# Assumptions (override with env vars):
#   API target load : 50 rps constant-arrival-rate (RATE)
#   API SLO         : p95 < 800 ms, error rate < 1%, 0 dropped iterations
#   Warm-up         : 20s at target rate before each measured run
#   Repeats         : 2 identical runs per replica count
#   Replica states  : 1, 2, 4 (set REPLICAS_LIST="1 2 4 8" to include 8)
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

COMPOSE=(docker compose -f docker-compose.prod.yml -f docker-compose.bench.yml)
NGINX_PORT="${NGINX_PORT:-8092}"
HOST_BASE_URL="http://localhost:${NGINX_PORT}"
K6_BASE_URL="${K6_BASE_URL:-http://nginx}"

REPLICAS_LIST="${REPLICAS_LIST:-1 2 4}"
RUNS="${RUNS:-2}"
RATE="${RATE:-50}"
DURATION="${DURATION:-60s}"
WARMUP_DURATION="${WARMUP_DURATION:-20s}"
NEXT_RATE="${NEXT_RATE:-20}"
NEXT_DURATION="${NEXT_DURATION:-60s}"
UPLOAD_RATE="${UPLOAD_RATE:-5}"
UPLOAD_DURATION="${UPLOAD_DURATION:-30s}"
P95_MS="${P95_MS:-800}"
MAX_ERROR_RATE="${MAX_ERROR_RATE:-0.01}"
MAX_DROPPED_ITERATIONS="${MAX_DROPPED_ITERATIONS:-0}"

STAMP="$(date +%Y%m%d-%H%M%S)"
RESULTS_REL="bench/results/run-${STAMP}"
mkdir -p "$RESULTS_REL"

log() { echo "[$(date +%H:%M:%S)] $*"; }

run_k6() {
  local script="$1"
  local summary_path="$2"
  shift 2
  local flags=()
  if [ "${K6_NO_THRESHOLDS:-0}" = "1" ]; then
    flags+=(--no-thresholds)
  fi
  local env_args=(
    -e BASE_URL="$K6_BASE_URL"
    -e P95_MS="$P95_MS"
    -e MAX_ERROR_RATE="$MAX_ERROR_RATE"
    -e MAX_DROPPED_ITERATIONS="$MAX_DROPPED_ITERATIONS"
    -e SUMMARY_PATH="$summary_path"
  )
  for kv in "$@"; do
    env_args+=(-e "$kv")
  done
  # A crossed threshold makes k6 exit non-zero; that is a result, not a
  # harness failure, so record the code and keep going.
  local rc=0
  ${COMPOSE[@]} --profile k6 run --rm "${env_args[@]}" k6 run "${flags[@]}" "/scripts/${script}" || rc=$?
  local host_summary="${summary_path/\/results\//bench/results/}"
  echo "$rc" > "${host_summary%.json}.exit" 2>/dev/null || true
  if [ "$rc" -ne 0 ]; then
    log "k6 exited ${rc} for ${script} (threshold crossed or run error)"
  fi
}

wait_for_health() {
  local expected="$1"
  for _ in $(seq 1 120); do
    local replicas health
    replicas="$(${COMPOSE[@]} ps -q api | wc -l | tr -d ' ')"
    health="$(curl -fsS "$HOST_BASE_URL/api/health" 2>/dev/null || true)"
    if [ "$replicas" = "$expected" ] && echo "$health" | grep -q '"status":"ok"'; then
      local all_ok=1
      for container_id in $(${COMPOSE[@]} ps -q api); do
        local ip replica_health
        ip="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$container_id")"
        replica_health="$(curl -fsS "http://${ip}:4000/api/health" 2>/dev/null || true)"
        if ! echo "$replica_health" | grep -q '"status":"ok"'; then
          all_ok=0
          break
        fi
      done
      if [ "$all_ok" = "1" ]; then
        return 0
      fi
    fi
    sleep 1
  done
  echo "API did not become healthy with ${expected} replicas" >&2
  return 1
}

log "starting infrastructure"
${COMPOSE[@]} up -d --remove-orphans postgres redis minio minio-init
log "ensuring benchmark MinIO object"
${COMPOSE[@]} --profile tools run --rm bench-minio-init
log "seeding benchmark data"
${COMPOSE[@]} --profile tools run --rm bench-tools /bench/seed/seed-bench.mjs

for REPLICAS in $REPLICAS_LIST; do
  log "=== replica state: ${REPLICAS} ==="
  # Compose `run` reconciles the project against the merged config, so the
  # replica count must be exported for every compose invocation in this state.
  export API_REPLICAS="$REPLICAS"
  API_REPLICAS="$REPLICAS" ${COMPOSE[@]} up -d --remove-orphans api web nginx
  wait_for_health "$REPLICAS"
  ${COMPOSE[@]} exec -T nginx nginx -s reload
  sleep 2
  for attempt in 1 2 3 4 5; do
    if bash bench/scripts/verify-upstreams.sh "$REPLICAS"; then
      break
    fi
    if [ "$attempt" = "5" ]; then
      echo "upstream verification failed after 5 attempts" >&2
      exit 1
    fi
    sleep 3
    ${COMPOSE[@]} exec -T nginx nginx -s reload >/dev/null
  done

  STATE_DIR="$RESULTS_REL/replicas-${REPLICAS}"
  mkdir -p "$STATE_DIR"
  printf '{"replicas":%s,"api_rate":%s,"api_duration":"%s","next_rate":%s,"next_duration":"%s","upload_rate":%s,"upload_duration":"%s","p95_ms":%s,"max_error_rate":%s}\n' \
    "$REPLICAS" "$RATE" "$DURATION" "$NEXT_RATE" "$NEXT_DURATION" "$UPLOAD_RATE" "$UPLOAD_DURATION" "$P95_MS" "$MAX_ERROR_RATE" \
    > "$STATE_DIR/meta.json"

  log "warm-up (${WARMUP_DURATION} @ ${RATE} rps)"
  ${COMPOSE[@]} exec -T redis redis-cli FLUSHALL >/dev/null
  K6_NO_THRESHOLDS=1 run_k6 api-load.js "/results/run-${STAMP}/replicas-${REPLICAS}/warmup-api.json" \
    RATE="$RATE" DURATION="$WARMUP_DURATION"

  for RUN in $(seq 1 "$RUNS"); do
    RUN_DIR="$STATE_DIR/run-${RUN}"
    mkdir -p "$RUN_DIR"
    log "measured API run ${RUN}/${RUNS} (${DURATION} @ ${RATE} rps)"
    ${COMPOSE[@]} --profile tools run --rm bench-tools /bench/seed/reset-bench.mjs >/dev/null
    ${COMPOSE[@]} exec -T redis redis-cli FLUSHALL >/dev/null

    NGINX_ID="$(${COMPOSE[@]} ps -q nginx | head -1)"
    BEFORE_LINES="$(docker logs "$NGINX_ID" 2>&1 | wc -l)"
    STOP_FILE="$RUN_DIR/.stop"
    rm -f "$STOP_FILE"
    bash bench/scripts/sample.sh "$RUN_DIR" "$STOP_FILE" &
    SAMPLER_PID=$!

    run_k6 api-load.js "/results/run-${STAMP}/replicas-${REPLICAS}/run-${RUN}/api-summary.json" \
      RATE="$RATE" DURATION="$DURATION"

    touch "$STOP_FILE"
    wait "$SAMPLER_PID" || true
    sleep 1
    docker logs "$NGINX_ID" 2>&1 | tail -n +$((BEFORE_LINES + 1)) > "$RUN_DIR/nginx-access.log"
  done

  log "Next.js/MinIO run (${NEXT_DURATION} @ ${NEXT_RATE} rps)"
  ${COMPOSE[@]} --profile tools run --rm bench-tools /bench/seed/reset-bench.mjs >/dev/null
  ${COMPOSE[@]} exec -T redis redis-cli FLUSHALL >/dev/null
  NEXT_DIR="$STATE_DIR/next-minio"
  mkdir -p "$NEXT_DIR"
  NEXT_STOP="$NEXT_DIR/.stop"
  rm -f "$NEXT_STOP"
  bash bench/scripts/sample.sh "$NEXT_DIR" "$NEXT_STOP" &
  NEXT_SAMPLER_PID=$!
  run_k6 next-minio-load.js "/results/run-${STAMP}/replicas-${REPLICAS}/next-minio-summary.json" \
    RATE="$NEXT_RATE" DURATION="$NEXT_DURATION"
  touch "$NEXT_STOP"
  wait "$NEXT_SAMPLER_PID" || true

  log "upload run (${UPLOAD_DURATION} @ ${UPLOAD_RATE} rps)"
  ${COMPOSE[@]} exec -T redis redis-cli FLUSHALL >/dev/null
  UPLOAD_DIR="$STATE_DIR/upload"
  mkdir -p "$UPLOAD_DIR"
  UPLOAD_STOP="$UPLOAD_DIR/.stop"
  rm -f "$UPLOAD_STOP"
  bash bench/scripts/sample.sh "$UPLOAD_DIR" "$UPLOAD_STOP" &
  UPLOAD_SAMPLER_PID=$!
  run_k6 upload-load.js "/results/run-${STAMP}/replicas-${REPLICAS}/upload-summary.json" \
    RATE="$UPLOAD_RATE" DURATION="$UPLOAD_DURATION"
  touch "$UPLOAD_STOP"
  wait "$UPLOAD_SAMPLER_PID" || true
done

log "benchmark complete: ${RESULTS_REL}"
node bench/scripts/summarize.mjs "$RESULTS_REL"
