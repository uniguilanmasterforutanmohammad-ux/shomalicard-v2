# Load Testing & NestJS Replica Sizing

Repeatable load test for sizing the NestJS API (`apps/api`) behind Nginx. The
harness varies only the API replica count and keeps every other service,
resource, dataset and setting fixed.

## 1. Assessment of the request

The request is reasonable and well-scoped: replica sizing should be measured
against real routes, with a load generator that does not share process state
with the API, and with the database/cache/object-store paths measured
separately from Next.js SSR.

The main caveats are:

- **No production load target or SLO was provided.** The numbers below use
  explicit *assumptions*, not production requirements.
- **The load generator ran on the same host as the stack** (4 cores, shared
  with a desktop session and other agents). This is a real limitation and is
  called out wherever it affects a result.
- **Only 1, 2 and 4 replicas were tested.** 8 replicas were skipped because the
  host is a shared 4-core machine and 1 replica already passed the assumed
  target; see [Limitations](#7-limitations).

### Assumptions used for this run

| Parameter | Assumed value | Why |
| --- | --- | --- |
| API load | `50 rps` constant-arrival-rate | Plausible staging target; not a production SLO |
| API SLO | p95 `< 500 ms` per route and overall | Explicit assumption |
| Error budget | failed requests `< 1%`, checks `> 99%` | Explicit assumption |
| Dropped iterations | `0` | A dropped iteration is not a passing run |
| Warm-up | `15 s` at target rate before each state | JIT/connection warm-up |
| Repeats | `3` identical measured runs per state | Variance check |
| Replica states | `1`, `2`, `4` | Minimum passing count + headroom |

## 2. Request path and architecture findings

Verified from `docker-compose.prod.yml`, `infra/nginx/nginx.conf`,
`infra/nginx/locations.inc`, `apps/web/next.config.ts` and the API source.

### Nginx routing

| Path | Upstream | Notes |
| --- | --- | --- |
| `/api/` | `api_upstream` -> `api:4000` | **Direct to NestJS**, does not pass through Next.js |
| `/minio/` | `minio_upstream` -> `minio:9000` | Prefix stripped; public object download |
| `/_next/static/` | `web_upstream` -> `web:3000` | Next.js static assets |
| `/` | `web_upstream` -> `web:3000` | Next.js SSR pages |

- `apps/web/next.config.ts` rewrites `/api/:path*` to `${API_URL}/api/:path*`,
  so a request sent directly to Next.js would proxy to the API through Next.
  Through Nginx, `/api/` goes straight to NestJS and bypasses Next.js.
- Next.js SSR pages call the API server-side via `serverGet()` in
  `apps/web/src/lib/server-api.ts` (home, businesses list, business detail,
  feed, posts, business-cards). These are measured in the separate
  Next.js/MinIO test so SSR latency is not attributed to NestJS.
- The API global prefix is `api`; `GET /api/health` checks PostgreSQL
  (`SELECT 1`) and Redis (`PING`).

### Auth, CSRF and cookies

- `GET /api/auth/csrf` returns a token and sets the `sc_csrf` cookie.
- Non-safe methods require `x-csrf-token` matching the `sc_csrf` cookie plus an
  allowed `Origin`.
- Access token is the `sc_access` cookie (or Bearer); refresh token is
  `sc_refresh` scoped to `/api/auth`.
- The benchmark logs in a test user through the OTP flow:
  `POST /api/auth/otp/request` (`channel: "sms"`) then
  `POST /api/auth/otp/verify`. `OTP_DEV_MODE=true` is set **only** in the
  benchmark compose override and returns `data.devCode`.

### PostgreSQL, Redis and MinIO usage

- `apps/api/src/common/prisma/prisma.service.ts` constructs `PrismaPg` with
  only `connectionString`. The underlying `pg.Pool` therefore uses its default
  `max = 10` connections **per API replica**. Postgres
  `max_connections = 100`.
- Redis is used for session storage (refresh tokens, blocked users), OTP rate
  limits and delivery-webhook counters. There is **no public read cache**;
  the keyspace is mostly misses on read routes.
- MinIO is used for uploads and object serving. Uploads are **not presigned**:
  `POST /api/uploads` (`JwtAuthGuard`, multipart) converts the image to WebP
  with `sharp` and calls `StorageService.upload()` (`putObject`), returning
  `${MINIO_PUBLIC_URL}/${bucket}/${objectName}`. Public reads go through
  Nginx `/minio/`.

## 3. Benchmark harness

The benchmark is a separate Compose override; production files are untouched.

| File | Purpose |
| --- | --- |
| `docker-compose.bench.yml` | Bench-only override: `API_REPLICAS`, dynamic Nginx config, k6 profile, seed tools, MinIO sample object, API instrumentation |
| `infra/nginx/bench/default.conf` | Bench Nginx server; mirrors production routing, resolves `api` dynamically via Docker DNS, logs upstream address/timings |
| `infra/nginx/bench/locations.inc` | Same locations as production |
| `bench/k6/lib/config.js` | Shared k6 config: `constant-arrival-rate`, thresholds, summary writer |
| `bench/k6/api-load.js` | API test through Nginx to NestJS (reads + writes) |
| `bench/k6/next-minio-load.js` | Separate Next.js SSR and MinIO object test |
| `bench/k6/upload-load.js` | Multipart upload through the API to MinIO |
| `bench/instrument/event-loop.js` | Bench-only Node preload: event-loop delay, RSS, cgroup CPU throttling, pg pool wait and query time |
| `bench/seed/seed-bench.mjs` | Idempotent benchmark dataset (300 businesses, 300 posts, boosts, 2 users) |
| `bench/seed/reset-bench.mjs` | Resets click/view counters between comparable runs |
| `bench/scripts/run-bench.sh` | Full runner: scale, health check, upstream verification, warm-up, repeats, sampling, summary |
| `bench/scripts/sample.sh` | Samples `docker stats`, PostgreSQL activity, Redis stats and host load |
| `bench/scripts/verify-upstreams.sh` | Sends requests through Nginx and asserts every replica received traffic |
| `bench/scripts/summarize.mjs` | Aggregates k6, server, PostgreSQL, Redis, Nginx and instrumentation data |
| `bench/assets/sample.webp` | Benchmark-only MinIO object |

### Replica scaling without fixed ports

- Replicas are not published on fixed host ports; each replica exposes port
  `4000` only on the Compose network.
- The bench Nginx upstream uses `zone api_upstream 64k; server api:4000 resolve;`
  with `resolver 127.0.0.11 valid=5s;`. Scale changes are picked up after
  `nginx -s reload` without rebuilding.
- `run-bench.sh` exports `API_REPLICAS` for **every** Compose invocation in a
  state (a `docker compose run` reconciles the project and would otherwise
  scale the API back to 1).
- After each scale change the runner waits until every replica answers
  `/api/health`, reloads Nginx, then calls `verify-upstreams.sh` (up to 5
  attempts) and fails if the number of distinct upstream addresses does not
  match the replica count. Nginx access logs also record `up=` per request.

### k6 tests

All tests use `constant-arrival-rate` and configurable env vars:
`RATE`, `DURATION`, `BASE_URL`, `P95_MS`, `MAX_ERROR_RATE`,
`MAX_DROPPED_ITERATIONS`, `PRE_ALLOCATED_VUS`, `MAX_VUS`, `ORIGIN`,
`BENCH_PHONE`, `SUMMARY_PATH`.

`bench/k6/api-load.js` (through Nginx to NestJS):

| Route | Weight | Request | Real success check |
| --- | --- | --- | --- |
| `businesses_list` | 25 | `GET /api/businesses?page=1&pageSize=12` | `success`, non-empty `items` |
| `home_sections` | 15 | `GET /api/home-sections` | `success`, non-empty array |
| `feed_posts` | 15 | `GET /api/feed/posts?page=1&pageSize=10` | `success`, non-empty `items` |
| `business_detail` | 15 | `GET /api/businesses/:slug?view=business` | `success`, `data.id` |
| `categories` | 10 | `GET /api/categories` | `success`, non-empty array |
| `cities` | 10 | `GET /api/cities` | `success`, non-empty array |
| `stats` | 5 | `GET /api/stats` | `success`, numeric `data.businesses` |
| `business_mine` | 5 | `GET /api/businesses/mine` (auth) | `success`, non-empty array |
| `business_click` | 5 | `POST /api/businesses/:slug/click` (CSRF) | HTTP 200/201, `data.recorded === true` |

Slugs are taken from real list responses and house-ad items are filtered out.
The write route is `business_click`; data is reset before each measured run.

`bench/k6/next-minio-load.js` (separate from NestJS):

| Route | Weight | Request | Real success check |
| --- | --- | --- | --- |
| `next_home` | 30 | `GET /` | HTTP 200, HTML body |
| `next_directory` | 25 | `GET /businesses?page=1` | HTTP 200, HTML body |
| `next_business_page` | 25 | `GET /businesses/:slug` | HTTP 200, contains `application/ld+json` |
| `minio_object` | 20 | `GET /minio/shomalicard/bench/sample.webp` | HTTP 200, `image/webp`, size > 1 KB |

`bench/k6/upload-load.js` sends a real multipart image to
`POST /api/uploads?context=post` with auth/CSRF headers and validates
`success === true` and a non-empty `data.url`.

### State isolation between runs

Before every measured API run the runner runs `reset-bench.mjs` (deletes
`business_clicks`/`business_views` for benchmark businesses and resets
`viewCount`) and `redis-cli FLUSHALL`. The seed is idempotent. Next.js/MinIO
and upload runs also run after a reset. A warm-up at the target rate is
executed before the measured runs (thresholds disabled for warm-up only).

## 4. How to run

From the repo root, with the test/staging `.env` present:

```bash
# One-time: build the images the override reuses
docker compose -f docker-compose.prod.yml build api web

# Full replica comparison (1, 2, 4 replicas; 3 measured runs per state)
REPLICAS_LIST="1 2 4" RUNS=3 RATE=50 DURATION=30s WARMUP_DURATION=15s \
  NEXT_RATE=20 NEXT_DURATION=30s UPLOAD_RATE=5 UPLOAD_DURATION=20s \
  P95_MS=500 MAX_ERROR_RATE=0.01 MAX_DROPPED_ITERATIONS=0 \
  bash bench/scripts/run-bench.sh

# Higher-load capacity margin on the recommended replica count
REPLICAS_LIST="1" RUNS=2 RATE=75 DURATION=30s WARMUP_DURATION=15s \
  NEXT_RATE=5 NEXT_DURATION=5s UPLOAD_RATE=1 UPLOAD_DURATION=5s \
  P95_MS=500 MAX_ERROR_RATE=0.01 bash bench/scripts/run-bench.sh

# Summarize an existing results directory
node bench/scripts/summarize.mjs bench/results/run-<timestamp>

# Manually verify Nginx spreads traffic across healthy replicas
REPLICAS=2 bash bench/scripts/verify-upstreams.sh 2
```

Notes:

- `run-bench.sh` starts the stack with
  `docker compose -f docker-compose.prod.yml -f docker-compose.bench.yml`,
  seeds data, runs the tests, prints the summary and leaves the stack running.
- Raw results go to `bench/results/` (gitignored). Do not commit raw logs.
- **Never paste `docker compose ... config` output** — it renders `.env`
  secrets.
- The k6 container runs inside the Compose network with
  `BASE_URL=http://nginx`; the host port is only used by the health/upstream
  checks.

## 5. Results

All runs below are from 2026-12-25 on a 4-core / 11 GiB shared host
(Docker 29.9.2, Compose 5.6.1, Nginx 1.27.5, Postgres 17-alpine, Redis 7-alpine,
MinIO latest, `grafana/k6:latest`). k6 ran **on the same host**.

### 5.1 Replica comparison at 50 rps (assumed target)

Formal run: `bench/results/run-20261225-220955`, 3 measured runs per state,
30 s each, host load average 2.0–2.5.

| Replicas | Iterations / run | Actual rate | Dropped | Error rate | Checks | Overall p95 (3 runs) | PG max conn | API CPU avg (per replica) | PG CPU avg | Event-loop p95 max | Pool wait avg | Nginx upstream split |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1501 | 50.0/s | 0 | 0% | 100% | 44.9 / 48.7 / 49.9 ms | 11 / 100 | 51–57% | 37–40% | 22.9–27.6 ms | 0.1 ms | 1505 to the single replica |
| 2 | 1500–1501 | 50.0/s | 0 | 0% | 100% | 44.5 / 42.1 / 44.8 ms | 21 / 100 | 24–32% | 42–44% | 21.9–23.9 ms | 0.1 ms | 752 / 753 |
| 4 | 1500–1501 | 50.0/s | 0 | 0% | 100% | 47.2 / 48.0 / 52.0 ms | 41 / 100 | 10–19% | 44–46% | 21.9–23.6 ms | 0.1 ms | 376–377 per replica |

Per-route p95 (range across the 3 runs):

| Route | 1 replica | 2 replicas | 4 replicas |
| --- | --- | --- | --- |
| `businesses_list` | 58–71 ms | 52–56 ms | 57–66 ms |
| `home_sections` | 50–58 ms | 44–56 ms | 51–68 ms |
| `business_detail` | 27–32 ms | 25–27 ms | 28–33 ms |
| `feed_posts` | 14–16 ms | 14–15 ms | 15–19 ms |
| `categories` | 8.5–11 ms | 7.3–7.9 ms | 6.7–8.8 ms |
| `cities` | 8–10 ms | 5.4–6.1 ms | 5.2–7.4 ms |
| `stats` | 10–16 ms | 10–14 ms | 9.6–12.4 ms |
| `business_mine` | 14–18 ms | 14–17 ms | 13–17 ms |
| `business_click` | 14–18 ms | 12–13 ms | 13–15 ms |

Next.js/MinIO and upload (same states, same 50 rps API load):

| Replicas | Next/MinIO iterations | Dropped | Checks | Next/MinIO p95 | `next_home` | `next_directory` | `next_business_page` | `minio_object` | Upload p95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 600 | 0 | 100% | 131.7 ms | 164.2 ms | 125.3 ms | 98.3 ms | 3.5 ms | 33.0 ms |
| 2 | 601 | 0 | 100% | 133.9 ms | 156.2 ms | 130.9 ms | 102.0 ms | 3.4 ms | 32.0 ms |
| 4 | 600 | 0 | 100% | 151.4 ms | 168.7 ms | 149.1 ms | 132.2 ms | 3.9 ms | 35.4 ms |

Upload runs: 101 iterations each, 100% checks, 0 dropped.

Shared-service observations at 50 rps:

- **PostgreSQL**: active connections 1–3, no waiting connections, ~20–21k
  commits per 30 s run, 0 rollbacks, 0 deadlocks, `blks_read = 0`.
- **Redis**: 7–11 ops/s, ~29–50 hits and ~1.7k–3.3k misses per run (expected:
  no read cache), 0 rejected connections.
- **Nginx**: only 200/201 responses, 0 upstream errors, average upstream time
  17–19 ms.
- **CPU throttling**: `nr_throttled = 0` for every API container in every
  formal run. Production compose has a 512 MiB memory limit per API replica
  and no CPU limit.
- **Memory**: API replicas peaked at 109–129 MiB RSS (within 512 MiB).

### 5.2 Higher-load capacity margin

Run on 1 replica (the recommended minimum) and then 2/4 replicas at 100 rps.
Host load was much higher during these runs because other desktop/agent
processes were active.

| State | Run | Host load 1 m | Actual rate | Dropped | Overall p95 | Worst route p95 | Pool wait avg | API CPU avg | PG CPU avg | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 replica, 75 rps | run-1 | 3.6–4.0 | 75.0/s | 0 | 379 ms | `businesses_list` 605 ms | 6.0 ms | 65% | 55% | **Fail** (per-route p95) |
| 1 replica, 75 rps | run-2 | 3.4–4.4 | 71.7/s | 101 | 6927 ms | `businesses_list` 8042 ms | 242 ms | 85% | 66% | **Fail** |
| 1 replica, 100 rps | run-1 | 3.8–4.5 | 96.4/s | 110 | 6545 ms | `businesses_list` 7028 ms | 274 ms | 99% | 81% | **Fail** |
| 1 replica, 100 rps | run-2 | 6.1–7.3 | 87.8/s | 366 | 13260 ms | `businesses_list` 14948 ms | 524 ms | 91% | 68% | **Fail** |
| 2 replicas, 100 rps | run-1 | 4.9–5.8 | 100.0/s | 0 | 931 ms | `businesses_list` 1711 ms | 15–23 ms | 51–55% | 83% (max 134%) | **Fail** (p95) |
| 2 replicas, 100 rps | run-2 | 7.3–8.0 | 98.8/s | 37 | 5663 ms | `businesses_list` 6363 ms | 113–272 ms | 73–74% | 94% | **Fail** |
| 4 replicas, 100 rps | run-1 | 20.1–26.9 | 92.1/s | 238 | 9050 ms | `businesses_list` 13408 ms | 275–678 ms | 32–46% | 75% | **Fail** (contaminated) |
| 4 replicas, 100 rps | run-2 | 26.8–29.5 | 92.2/s | 233 | 12175 ms | `businesses_list` 13920 ms | 34–649 ms | 38–40% | 92% | **Fail** (contaminated) |

The 100 rps 4-replica runs are **not a valid capacity measurement**: host load
average reached 20–27 on a 4-core machine because of co-located processes
(Chrome, IDE, other agents). They are recorded only to show that host
contention dominates once the machine is oversubscribed.

### 5.3 Minimum passing replica and recommendation

- **Minimum passing count at the assumed 50 rps / p95 < 500 ms / error < 1% /
  0 dropped target: 1 replica.** It achieved p95 45–50 ms, 100% checks, 0
  errors and 0 dropped iterations across 3 runs.
- 2 and 4 replicas also pass at 50 rps but give no meaningful latency
  improvement; they only add database connections (21 and 41 vs 11).
- **Capacity margin for 1 replica on this host**: comfortable at 50 rps
  (p95 ~10x below the assumed SLO); at the knee at 75 rps
  (`businesses_list` p95 605 ms, run-2 degraded with 101 dropped); fails at
  100 rps (110–366 dropped, p95 6.5–13.3 s).
- **2 replicas** reach 100 rps only at ~0.9–1.7 s p95 on the quietest run, so
  they do not meet the assumed 500 ms SLO at 100 rps either.
- **Recommendation**: use **1 replica** for a ~50 rps target. If the real
  target is ~75–100 rps, use 2 replicas *and* address the PostgreSQL/pool
  bottleneck below; adding replicas alone did not hold 500 ms p95.

## 6. Bottleneck evidence

1. **50 rps is not limited by any single component.** API ~0.5 core, Postgres
   ~0.4 core, pool wait ~0.1 ms, event-loop p95 ~22–28 ms, Nginx ~1.5% CPU,
   Redis <3% CPU, MinIO <3% CPU.
2. **At 75–100 rps on 1 replica, API CPU and pg-pool acquisition wait climb
   together.** API CPU reaches 65–99%; pool wait grows from 0.1 ms at 50 rps
   to 6 ms (75 rps run-1), 242 ms (75 rps run-2) and 274–524 ms (100 rps).
   Dropped iterations appear exactly when pool wait and API CPU spike.
3. **PostgreSQL query time grows with load.** Average query time per pool
   query is ~1.4–1.6 ms at 50 rps, 4.7–8.9 ms at 75–100 rps on 1 replica, and
   6.1–6.5 ms at 100 rps with 2 replicas. Postgres CPU rises from 37–46% at
   50 rps to 83% avg (max 134%) at 100 rps with 2 replicas. Postgres
   `pg_stat_activity` shows only 1–15 active sessions and 0–1 waiting, so the
   database is not connection-starved at the server level; it is CPU-bound on
   query execution.
4. **Adding replicas shifts the bottleneck to PostgreSQL.** At 100 rps with 2
   replicas, API replicas are only ~51–55% CPU and pool wait is 15–23 ms, but
   Postgres is at 83% CPU and p95 is 931 ms. Each replica opens its own
   `pg.Pool` with `max = 10`, so more replicas mean more concurrent queries
   against the same Postgres instance.
5. **Nginx, Redis and MinIO are not the bottleneck.** Nginx CPU stays at
   1.5–2.6% with 0 upstream errors; Redis stays at 7–11 ops/s with 0 rejected
   connections; MinIO CPU stays under 3% during API load.
6. **Host contention amplifies everything.** k6 runs on the same 4-core host
   and the desktop session/other agents consume ~1–2 cores. During the formal
   50 rps run load average was 2.0–2.5; during 75–100 rps it was 3.4–8; during
   the 100 rps 4-replica run it was 20–27. CPU throttling was 0 throughout, so
   the API containers were not hitting cgroup CPU limits — they were competing
   for host CPU.

**Most likely bottleneck**: PostgreSQL CPU/query cost plus per-replica
`pg.Pool` acquisition wait under high concurrency (default `max = 10` per
replica), amplified by shared-host CPU contention.

**Data needed to confirm and fix**:

- Run k6 from a **separate host** to remove load-generator CPU from the API
  host.
- Enable `pg_stat_statements` and rank queries by `total_exec_time` for
  `businesses_list`, `home_sections` and `business_detail`; check indexes and
  query plans on production-sized data.
- Test pool sizing (`connection_limit`/`max`) and/or PgBouncer; measure whether
  pool wait drops without pushing Postgres CPU higher.
- Re-run 100 rps with 2 and 4 replicas on a dedicated host to separate replica
  scaling from host contention.

## 7. Limitations

- **k6 ran on the same host as the stack** (not a separate machine). The load
  generator itself consumes CPU and shares the 4 cores with the API, Postgres
  and the desktop session.
- **Shared-host noise**: Chrome, the IDE, `gnome-shell` and other agents were
  active. The 100 rps 4-replica run is invalid because host load reached
  20–27.
- **Assumed target/SLO**: 50 rps, p95 < 500 ms, error < 1% and 0 dropped
  iterations are assumptions, not production requirements. Re-run with the
  real target and SLO before sizing production.
- **8 replicas were not tested**: the host is a shared 4-core machine and
  1 replica already passes the assumed target. Test 8 on a dedicated host if
  the real target exceeds ~100 rps.
- **Synthetic dataset**: 300 businesses and 300 posts. Production data volume
  and index selectivity may change query cost.
- **Benchmark-only settings**: `OTP_DEV_MODE=true`, bench origins and the
  event-loop preload exist only in `docker-compose.bench.yml`; never use that
  override in production.
- **No production requests** were sent. Only test accounts, test data and the
  benchmark MinIO bucket/object were used. Secrets are never written to the
  repo or printed in results.

## 8. Files added or changed

Added:

- `docker-compose.bench.yml`
- `infra/nginx/bench/default.conf`
- `infra/nginx/bench/locations.inc`
- `bench/k6/lib/config.js`
- `bench/k6/api-load.js`
- `bench/k6/next-minio-load.js`
- `bench/k6/upload-load.js`
- `bench/instrument/event-loop.js`
- `bench/seed/seed-bench.mjs`
- `bench/seed/reset-bench.mjs`
- `bench/scripts/run-bench.sh`
- `bench/scripts/sample.sh`
- `bench/scripts/summarize.mjs`
- `bench/scripts/verify-upstreams.sh`
- `bench/assets/sample.webp`
- `docs/load-testing.md`

Changed:

- `.gitignore` (ignore `bench/results/`)
