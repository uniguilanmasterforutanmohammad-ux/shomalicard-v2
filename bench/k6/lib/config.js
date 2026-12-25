export function envNumber(name, fallback) {
  const raw = __ENV[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export const BASE_URL = __ENV.BASE_URL || 'http://nginx';
export const RATE = envNumber('RATE', 50);
export const DURATION = __ENV.DURATION || '60s';
export const PRE_ALLOCATED_VUS = envNumber(
  'PRE_ALLOCATED_VUS',
  Math.max(10, Math.ceil(RATE * 2)),
);
export const MAX_VUS = envNumber('MAX_VUS', Math.max(50, Math.ceil(RATE * 10)));
export const P95_MS = envNumber('P95_MS', 800);
export const MAX_ERROR_RATE = envNumber('MAX_ERROR_RATE', 0.01);
export const MAX_DROPPED_ITERATIONS = envNumber('MAX_DROPPED_ITERATIONS', 0);
export const ORIGIN = __ENV.ORIGIN || 'http://localhost:8092';
export const CSRF_TOKEN = 'a'.repeat(64);
export const BENCH_PHONE = __ENV.BENCH_PHONE || '09120000001';

export function constantArrivalScenario(exec) {
  return {
    executor: 'constant-arrival-rate',
    exec,
    rate: RATE,
    timeUnit: '1s',
    duration: DURATION,
    preAllocatedVUs: PRE_ALLOCATED_VUS,
    maxVUs: MAX_VUS,
    gracefulStop: '10s',
  };
}

export function globalThresholds() {
  return {
    checks: [`rate>${1 - MAX_ERROR_RATE}`],
    http_req_failed: [`rate<${MAX_ERROR_RATE}`],
    dropped_iterations: [`count<=${MAX_DROPPED_ITERATIONS}`],
  };
}

export function writeSummary(data) {
  const metrics = data.metrics;
  const compact = {
    iterations: metrics.iterations?.values?.count,
    dropped_iterations: metrics.dropped_iterations?.values?.count,
    http_req_failed: metrics.http_req_failed?.values?.rate,
    checks: metrics.checks?.values?.rate,
    http_req_duration_p95_ms: metrics.http_req_duration?.values?.['p(95)'],
    http_req_duration_p99_ms: metrics.http_req_duration?.values?.['p(99)'],
    vus_max: metrics.vus_max?.values?.value ?? metrics.vus_max?.values?.max,
  };
  console.log(`BENCH_SUMMARY ${JSON.stringify(compact)}`);
  const out = {};
  if (__ENV.SUMMARY_PATH) {
    out[__ENV.SUMMARY_PATH] = JSON.stringify(data, null, 2);
  }
  return out;
}
