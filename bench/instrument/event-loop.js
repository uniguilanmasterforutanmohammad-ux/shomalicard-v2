// Benchmark-only preload. Loaded via NODE_OPTIONS=--require in the benchmark
// compose override; never part of the production image.
//
// It periodically writes event-loop delay, RSS and cgroup CPU throttling stats
// to a shared directory (one JSONL file per container hostname) and exposes the
// same snapshot over an internal HTTP port for ad-hoc checks.
const { monitorEventLoopDelay } = require("node:perf_hooks");
const fs = require("node:fs");
const os = require("node:os");
const { createRequire } = require("node:module");

const metricsDir = process.env.BENCH_METRICS_DIR;
const hostname = os.hostname();
const histogram = monitorEventLoopDelay({ resolution: 20 });
histogram.enable();

// Instrument the pg pool so the benchmark can separate pool acquisition wait
// from actual query execution time. Best-effort: disabled if pg is unavailable.
const pgStats = {
  queryCount: 0,
  queryMs: 0,
  poolWaitCount: 0,
  poolWaitMs: 0,
};
try {
  const appRequire = createRequire("/app/package.json");
  const pg = appRequire("pg");
  const poolProto = pg.Pool && pg.Pool.prototype;
  const clientProto = pg.Client && pg.Client.prototype;
  if (poolProto && typeof poolProto.connect === "function") {
    const originalConnect = poolProto.connect;
    poolProto.connect = function patchedConnect(...args) {
      const started = process.hrtime.bigint();
      const result = originalConnect.apply(this, args);
      if (result && typeof result.then === "function") {
        return result.then((client) => {
          pgStats.poolWaitCount += 1;
          pgStats.poolWaitMs += Number(process.hrtime.bigint() - started) / 1e6;
          return client;
        });
      }
      return result;
    };
  }
  if (clientProto && typeof clientProto.query === "function") {
    const originalQuery = clientProto.query;
    clientProto.query = function patchedQuery(...args) {
      const started = process.hrtime.bigint();
      const result = originalQuery.apply(this, args);
      if (result && typeof result.then === "function") {
        return result.finally(() => {
          pgStats.queryCount += 1;
          pgStats.queryMs += Number(process.hrtime.bigint() - started) / 1e6;
        });
      }
      return result;
    };
  }
} catch {
  // pg not present in this process; ignore.
}

function readCgroupCpuStat() {
  try {
    const raw = fs.readFileSync("/sys/fs/cgroup/cpu.stat", "utf8");
    const result = {};
    for (const line of raw.trim().split("\n")) {
      const [key, value] = line.split(" ");
      result[key] = Number(value);
    }
    return result;
  } catch {
    return null;
  }
}

function snapshot() {
  const memory = process.memoryUsage();
  const stats = {
    ts: Date.now(),
    hostname,
    eventLoopMeanMs: histogram.mean / 1e6,
    eventLoopP95Ms: histogram.percentile(95) / 1e6,
    eventLoopMaxMs: histogram.max / 1e6,
    rssMb: memory.rss / 1048576,
    heapUsedMb: memory.heapUsed / 1048576,
    cpuUsage: process.cpuUsage(),
    cgroupCpu: readCgroupCpuStat(),
    pg: {
      queryCount: pgStats.queryCount,
      queryMs: pgStats.queryMs,
      poolWaitCount: pgStats.poolWaitCount,
      poolWaitMs: pgStats.poolWaitMs,
    },
    uptimeSec: process.uptime(),
  };
  histogram.reset();
  pgStats.queryCount = 0;
  pgStats.queryMs = 0;
  pgStats.poolWaitCount = 0;
  pgStats.poolWaitMs = 0;
  return stats;
}

if (metricsDir) {
  try {
    fs.mkdirSync(metricsDir, { recursive: true });
  } catch {
    // ignore
  }
  const timer = setInterval(() => {
    try {
      fs.appendFileSync(
        `${metricsDir}/${hostname}.jsonl`,
        `${JSON.stringify(snapshot())}\n`,
      );
    } catch {
      // ignore
    }
  }, 2000);
  timer.unref();
}

