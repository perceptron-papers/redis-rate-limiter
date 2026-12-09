import { createServer } from "node:http";
import { Redis } from "./redis-client.mjs";

// Rate limiter in front of a small API, backed by Floo managed Redis
// (REDIS_URL_CACHE, injected by the [managed.cache] block in floo.app.toml).
// Limit: LIMIT requests per WINDOW_MS per client id, fixed window in Redis.
// With no Redis URL (local `make verify`), an in-process Map stands in so the
// limiter logic is testable with no account; / reports which mode is live.
const LIMIT = Number(process.env.RATE_LIMIT || 10);
const WINDOW_MS = Number(process.env.RATE_WINDOW_MS || 10000);
const url = process.env.REDIS_URL_CACHE || process.env.REDIS_URL || "";
const redis = url ? new Redis(url) : null;
const mode = redis ? "redis" : "in-process-fallback";
const local = new Map();

async function hit(client) {
  const key = `rl:${client}`;
  if (redis) {
    const count = Number(await redis.call("INCR", key));
    if (count === 1) await redis.call("PEXPIRE", key, WINDOW_MS);
    return count;
  }
  const now = Date.now();
  const e = local.get(key);
  if (!e || now > e.reset) { local.set(key, { count: 1, reset: now + WINDOW_MS }); return 1; }
  e.count += 1; return e.count;
}

function pct(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]; }

const server = createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    if (u.pathname === "/") return send(200, { app: "perceptron-redis-ratelimit", mode, limit: LIMIT, window_ms: WINDOW_MS });
    if (u.pathname === "/api/work") {
      const client = req.headers["x-client-id"] || u.searchParams.get("client") || "anon";
      const count = await hit(client);
      if (count > LIMIT) return send(429, { allowed: false, client, count, limit: LIMIT });
      return send(200, { allowed: true, client, count, limit: LIMIT });
    }
    if (u.pathname === "/bench") {
      // Sequential INCR round trips from inside the app process; each timing
      // is one full Redis command round trip as the app experiences it.
      const n = Math.min(1000, Math.max(10, Number(u.searchParams.get("n") || 200)));
      const times = [];
      if (redis) {
        await redis.call("DEL", "bench:counter");
        for (let i = 0; i < n; i++) { const t0 = performance.now(); await redis.call("INCR", "bench:counter"); times.push(performance.now() - t0); }
      } else {
        for (let i = 0; i < n; i++) { const t0 = performance.now(); await hit("__bench__"); times.push(performance.now() - t0); }
      }
      times.sort((a, b) => a - b);
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      return send(200, { mode, n, unit: "ms per INCR round trip, sequential, measured inside the app process", p50: +pct(times, 50).toFixed(3), p95: +pct(times, 95).toFixed(3), max: +times[times.length - 1].toFixed(3), mean: +mean.toFixed(3) });
    }
    return send(404, { error: "not found" });
  } catch (e) {
    return send(500, { error: String(e && e.message || e) });
  }
});
const port = Number(process.env.PORT || 3000);
server.listen(port, () => console.log(`listening on ${port} mode=${mode}`));
