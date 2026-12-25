// Summarizes a benchmark results directory produced by run-bench.sh.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('usage: node bench/scripts/summarize.mjs <results-dir>');
  process.exit(1);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function readJsonLines(file) {
  try {
    return fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

// Older sampler versions wrote pretty-printed, concatenated JSON objects.
function readConcatenatedJson(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const objects = [];
    let depth = 0;
    let start = -1;
    let inString = false;
    let escaped = false;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        if (depth === 0) start = i;
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0 && start !== -1) {
          objects.push(JSON.parse(raw.slice(start, i + 1)));
          start = -1;
        }
      }
    }
    return objects;
  } catch {
    return [];
  }
}

function readJsonSamples(file) {
  const lines = readJsonLines(file);
  return lines.length > 0 ? lines : readConcatenatedJson(file);
}

function pct(value) {
  return typeof value === 'number' ? `${(value * 100).toFixed(2)}%` : 'n/a';
}

function ms(value) {
  return typeof value === 'number' ? `${value.toFixed(1)}ms` : 'n/a';
}

function metric(summary, name) {
  return summary?.metrics?.[name]?.values;
}

function routeMetrics(summary) {
  const rows = [];
  const metrics = summary?.metrics || {};
  for (const [name, entry] of Object.entries(metrics)) {
    if (!name.startsWith('route_')) continue;
    if (name.endsWith('_ms')) {
      const route = name.slice('route_'.length, -3);
      rows.push({ route, kind: 'latency', values: entry.values });
    }
    if (name.endsWith('_ok')) {
      const route = name.slice('route_'.length, -3);
      rows.push({ route, kind: 'ok', values: entry.values });
    }
  }
  return rows;
}

function summarizeSummary(file) {
  const summary = readJson(file);
  if (!summary) return null;
  const iterations = metric(summary, 'iterations');
  const dropped = metric(summary, 'dropped_iterations');
  const failed = metric(summary, 'http_req_failed');
  const checks = metric(summary, 'checks');
  const duration = metric(summary, 'http_req_duration');
  const routes = {};
  for (const row of routeMetrics(summary)) {
    routes[row.route] ||= {};
    if (row.kind === 'latency') {
      routes[row.route].p95 = row.values?.['p(95)'];
      routes[row.route].avg = row.values?.avg;
      routes[row.route].max = row.values?.max;
    } else {
      routes[row.route].ok = row.values?.rate;
    }
  }
  return {
    iterations: iterations?.count,
    dropped_iterations: dropped?.count,
    http_req_failed: failed?.rate,
    checks: checks?.rate,
    p95: duration?.['p(95)'],
    p99: duration?.['p(99)'],
    routes,
  };
}

function parsePercent(value) {
  if (!value) return null;
  const match = /([\d.]+)/.exec(value);
  return match ? Number(match[1]) : null;
}

function parseMiB(value) {
  if (!value) return null;
  const match = /([\d.]+)\s*(MiB|GiB|KiB)/.exec(value);
  if (!match) return null;
  const n = Number(match[1]);
  if (match[2] === 'GiB') return n * 1024;
  if (match[2] === 'KiB') return n / 1024;
  return n;
}

function summarizeServer(dir) {
  const samples = readJsonSamples(path.join(dir, 'server-stats.jsonl'));
  const perContainer = {};
  for (const sample of samples) {
    for (const stat of sample.stats || []) {
      const name = stat.Name;
      if (!name) continue;
      perContainer[name] ||= { cpu: [], mem: [] };
      const cpu = parsePercent(stat.CPUPerc);
      const mem = parseMiB(stat.MemUsage);
      if (cpu !== null) perContainer[name].cpu.push(cpu);
      if (mem !== null) perContainer[name].mem.push(mem);
    }
  }
  const result = {};
  for (const [name, values] of Object.entries(perContainer)) {
    const avgCpu = values.cpu.length
      ? values.cpu.reduce((a, b) => a + b, 0) / values.cpu.length
      : null;
    const maxCpu = values.cpu.length ? Math.max(...values.cpu) : null;
    const maxMem = values.mem.length ? Math.max(...values.mem) : null;
    result[name] = { avgCpu, maxCpu, maxMem };
  }
  return result;
}

function summarizePg(dir) {
  const samples = readJsonSamples(path.join(dir, 'pg-stats.jsonl'));
  if (samples.length === 0) return null;
  const max = (key) => Math.max(...samples.map((s) => s[key] ?? 0));
  const first = samples[0];
  const last = samples[samples.length - 1];
  return {
    samples: samples.length,
    max_conn_total: max('conn_total'),
    max_conn_active: max('conn_active'),
    max_conn_active_waiting: max('conn_active_waiting'),
    max_connections: last.max_connections,
    xact_commit_delta: (last.xact_commit ?? 0) - (first.xact_commit ?? 0),
    xact_rollback_delta: (last.xact_rollback ?? 0) - (first.xact_rollback ?? 0),
    deadlocks_delta: (last.deadlocks ?? 0) - (first.deadlocks ?? 0),
  };
}

function summarizeRedis(dir) {
  try {
    const raw = fs.readFileSync(path.join(dir, 'redis-stats.txt'), 'utf8');
    const values = {};
    for (const line of raw.split('\n')) {
      const match = /^\d+\s+([a-z_]+):([\d.]+)$/.exec(line.trim());
      if (!match) continue;
      const key = match[1];
      const value = Number(match[2]);
      if (!key || !Number.isFinite(value)) continue;
      if (!(key in values)) values[key] = value;
      else values[key] = Math.max(values[key], value);
    }
    return {
      instantaneous_ops_per_sec: values.instantaneous_ops_per_sec,
      total_commands_processed: values.total_commands_processed,
      keyspace_hits: values.keyspace_hits,
      keyspace_misses: values.keyspace_misses,
      rejected_connections: values.rejected_connections,
    };
  } catch {
    return null;
  }
}

function summarizeNginx(dir) {
  try {
    const lines = fs
      .readFileSync(path.join(dir, 'nginx-access.log'), 'utf8')
      .split('\n')
      .filter(Boolean);
    const statuses = {};
    const upstreams = {};
    let upstreamErrors = 0;
    let upstreamTimeSum = 0;
    let upstreamTimeCount = 0;
    for (const line of lines) {
      const statusMatch = /" (\d{3}) /.exec(line);
      if (statusMatch) {
        statuses[statusMatch[1]] = (statuses[statusMatch[1]] || 0) + 1;
      }
      const upMatch = /up=([^ ]+)/.exec(line);
      if (upMatch) {
        for (const addr of upMatch[1].split(',')) {
          upstreams[addr] = (upstreams[addr] || 0) + 1;
        }
      }
      const usMatch = /us=(\d+)/.exec(line);
      if (usMatch && Number(usMatch[1]) >= 500) upstreamErrors += 1;
      const urtMatch = /urt=([\d.]+)/.exec(line);
      if (urtMatch) {
        upstreamTimeSum += Number(urtMatch[1]);
        upstreamTimeCount += 1;
      }
    }
    return {
      requests: lines.length,
      statuses,
      upstreams,
      upstreamErrors,
      avgUpstreamSec:
        upstreamTimeCount > 0 ? upstreamTimeSum / upstreamTimeCount : null,
    };
  } catch {
    return null;
  }
}

function summarizeHostLoad(dir) {
  try {
    const lines = fs
      .readFileSync(path.join(dir, 'host-load.txt'), 'utf8')
      .split('\n')
      .filter(Boolean);
    const loads = lines
      .map((line) => Number(line.trim().split(' ')[1]))
      .filter((value) => Number.isFinite(value));
    if (loads.length === 0) return null;
    return {
      samples: loads.length,
      avgLoad1m: loads.reduce((a, b) => a + b, 0) / loads.length,
      maxLoad1m: Math.max(...loads),
    };
  } catch {
    return null;
  }
}

function summarizeInstrumentation(runDir, metricsDir) {
  const pgSamples = readJsonSamples(path.join(runDir, 'pg-stats.jsonl'));
  if (pgSamples.length === 0) return null;
  const startMs = (pgSamples[0].ts - 2) * 1000;
  const endMs = (pgSamples[pgSamples.length - 1].ts + 5) * 1000;

  const containerNames = {};
  for (const sample of readJsonSamples(path.join(runDir, 'server-stats.jsonl'))) {
    for (const stat of sample.stats || []) {
      if (stat.ID && stat.Name) containerNames[stat.ID] = stat.Name;
    }
  }

  let files = [];
  try {
    files = fs
      .readdirSync(metricsDir)
      .filter((name) => name.endsWith('.jsonl'))
      .map((name) => path.join(metricsDir, name));
  } catch {
    return null;
  }

  const perContainer = {};
  for (const file of files) {
    const hostname = path.basename(file, '.jsonl');
    const name = containerNames[hostname];
    if (!name) continue;
    for (const entry of readJsonLines(file)) {
      if (entry.ts < startMs || entry.ts > endMs) continue;
      const acc = (perContainer[name] ||= {
        samples: 0,
        eventLoopP95MaxMs: 0,
        eventLoopP95SumMs: 0,
        eventLoopMaxMs: 0,
        rssMbMax: 0,
        nrThrottledMax: 0,
        throttledUsecMax: 0,
        queryCount: 0,
        queryMs: 0,
        poolWaitCount: 0,
        poolWaitMs: 0,
      });
      acc.samples += 1;
      acc.eventLoopP95MaxMs = Math.max(acc.eventLoopP95MaxMs, entry.eventLoopP95Ms ?? 0);
      acc.eventLoopP95SumMs += entry.eventLoopP95Ms ?? 0;
      acc.eventLoopMaxMs = Math.max(acc.eventLoopMaxMs, entry.eventLoopMaxMs ?? 0);
      acc.rssMbMax = Math.max(acc.rssMbMax, entry.rssMb ?? 0);
      acc.nrThrottledMax = Math.max(acc.nrThrottledMax, entry.cgroupCpu?.nr_throttled ?? 0);
      acc.throttledUsecMax = Math.max(acc.throttledUsecMax, entry.cgroupCpu?.throttled_usec ?? 0);
      acc.queryCount += entry.pg?.queryCount ?? 0;
      acc.queryMs += entry.pg?.queryMs ?? 0;
      acc.poolWaitCount += entry.pg?.poolWaitCount ?? 0;
      acc.poolWaitMs += entry.pg?.poolWaitMs ?? 0;
    }
  }

  const result = {};
  for (const [name, acc] of Object.entries(perContainer)) {
    result[name] = {
      samples: acc.samples,
      eventLoopP95MaxMs: acc.eventLoopP95MaxMs,
      eventLoopP95AvgMs: acc.samples ? acc.eventLoopP95SumMs / acc.samples : null,
      eventLoopMaxMs: acc.eventLoopMaxMs,
      rssMbMax: acc.rssMbMax,
      nrThrottledMax: acc.nrThrottledMax,
      throttledUsecMax: acc.throttledUsecMax,
      queryCount: acc.queryCount,
      queryMs: acc.queryMs,
      queryAvgMs: acc.queryCount ? acc.queryMs / acc.queryCount : null,
      poolWaitCount: acc.poolWaitCount,
      poolWaitMs: acc.poolWaitMs,
      poolWaitAvgMs: acc.poolWaitCount ? acc.poolWaitMs / acc.poolWaitCount : null,
    };
  }
  return result;
}

const states = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith('replicas-'))
  .map((entry) => entry.name)
  .sort();

const report = {};
const metricsDir = path.resolve(root, '..', 'metrics');
for (const state of states) {
  const stateDir = path.join(root, state);
  const meta = readJson(path.join(stateDir, 'meta.json'));
  const runs = fs
    .readdirSync(stateDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('run-'))
    .map((entry) => entry.name)
    .sort();

  const apiRuns = [];
  for (const run of runs) {
    const runDir = path.join(stateDir, run);
    const summary = summarizeSummary(path.join(runDir, 'api-summary.json'));
    if (!summary) continue;
    apiRuns.push({
      run,
      summary,
      server: summarizeServer(runDir),
      pg: summarizePg(runDir),
      redis: summarizeRedis(runDir),
      nginx: summarizeNginx(runDir),
      host: summarizeHostLoad(runDir),
      instrumentation: summarizeInstrumentation(runDir, metricsDir),
    });
  }

  report[state] = {
    meta,
    apiRuns,
    nextMinio: summarizeSummary(path.join(stateDir, 'next-minio-summary.json')),
    upload: summarizeSummary(path.join(stateDir, 'upload-summary.json')),
    nextMinioServer: summarizeServer(path.join(stateDir, 'next-minio')),
    uploadServer: summarizeServer(path.join(stateDir, 'upload')),
  };
}

console.log(JSON.stringify(report, null, 2));

console.log('\n=== Human summary ===');
for (const [state, data] of Object.entries(report)) {
  console.log(`\n## ${state} (target ${data.meta?.api_rate} rps, p95<${data.meta?.p95_ms}ms)`);
  for (const run of data.apiRuns) {
    const s = run.summary;
    const durationSec = Number(String(data.meta?.api_duration || '0s').replace('s', '')) || null;
    const actualRate = durationSec ? (s.iterations / durationSec).toFixed(1) : 'n/a';
    console.log(
      `  ${run.run}: iterations=${s.iterations} actual_rate=${actualRate}/s dropped=${s.dropped_iterations} failed=${pct(s.http_req_failed)} checks=${pct(s.checks)} p95=${ms(s.p95)}`,
    );
    for (const [route, values] of Object.entries(s.routes)) {
      console.log(
        `    ${route}: p95=${ms(values.p95)} ok=${pct(values.ok)}`,
      );
    }
    if (run.pg) {
      console.log(
        `    pg: max_conn=${run.pg.max_conn_total}/${run.pg.max_connections} active=${run.pg.max_conn_active} waiting=${run.pg.max_conn_active_waiting} commits=${run.pg.xact_commit_delta} rollbacks=${run.pg.xact_rollback_delta}`,
      );
    }
    if (run.nginx) {
      console.log(
        `    nginx: reqs=${run.nginx.requests} statuses=${JSON.stringify(run.nginx.statuses)} upstreams=${JSON.stringify(run.nginx.upstreams)} avg_upstream=${ms((run.nginx.avgUpstreamSec || 0) * 1000)}`,
      );
    }
    if (run.redis) {
      console.log(
        `    redis: ops/s=${run.redis.instantaneous_ops_per_sec} hits=${run.redis.keyspace_hits} misses=${run.redis.keyspace_misses} rejected=${run.redis.rejected_connections}`,
      );
    }
    if (run.host) {
      console.log(
        `    host: avg_load1m=${run.host.avgLoad1m.toFixed(2)} max_load1m=${run.host.maxLoad1m.toFixed(2)}`,
      );
    }
    for (const [name, v] of Object.entries(run.instrumentation || {})) {
      if (!name.includes('api')) continue;
      console.log(
        `    ${name}: eventloop_p95_max=${ms(v.eventLoopP95MaxMs)} eventloop_max=${ms(v.eventLoopMaxMs)} throttled=${v.nrThrottledMax} query_ms=${v.queryMs.toFixed(0)} query_avg=${ms(v.queryAvgMs)} pool_wait_ms=${v.poolWaitMs.toFixed(0)} pool_wait_avg=${ms(v.poolWaitAvgMs)} pool_wait_count=${v.poolWaitCount}`,
      );
    }
    const services = Object.entries(run.server || {})
      .filter(([name]) => name.includes('api') || name.includes('postgres') || name.includes('web') || name.includes('minio') || name.includes('nginx') || name.includes('redis'))
      .map(([name, v]) => `${name}: cpu_avg=${v.avgCpu?.toFixed(1)}% cpu_max=${v.maxCpu?.toFixed(1)}% mem_max=${v.maxMem?.toFixed(0)}MiB`);
    for (const line of services) console.log(`    ${line}`);
  }
  if (data.nextMinio) {
    console.log(
      `  next/minio: iterations=${data.nextMinio.iterations} dropped=${data.nextMinio.dropped_iterations} failed=${pct(data.nextMinio.http_req_failed)} p95=${ms(data.nextMinio.p95)}`,
    );
    for (const [route, values] of Object.entries(data.nextMinio.routes)) {
      console.log(`    ${route}: p95=${ms(values.p95)} ok=${pct(values.ok)}`);
    }
  }
  if (data.upload) {
    console.log(
      `  upload: iterations=${data.upload.iterations} dropped=${data.upload.dropped_iterations} failed=${pct(data.upload.http_req_failed)} p95=${ms(data.upload.p95)} ok=${pct(data.upload.routes?.upload?.ok)}`,
    );
  }
}
