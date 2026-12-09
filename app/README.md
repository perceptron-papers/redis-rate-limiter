# Redis rate limiter on Floo

A small API with a fixed-window rate limiter in front of it, backed by
Floo managed Redis. Limit: 10 requests per 10 seconds per client id.
The window lives in Redis (`INCR rl:<client>`, `PEXPIRE` on first hit),
so every app instance enforces the same limit.

- `GET /api/work?client=<id>`: 200 while under the limit, 429 past it.
- `GET /bench?n=500`: sequential INCR round trips timed inside the app
  process; returns p50, p95, max, mean in milliseconds.
- `GET /`: reports mode (`redis` when REDIS_URL_CACHE is injected,
  `in-process-fallback` otherwise).

Redis is declared in floo.app.toml as `[managed.cache] type = "redis"`;
Floo provisions it on deploy and injects `REDIS_URL_CACHE`. The Redis
client is a minimal RESP implementation in redis-client.mjs, no
dependencies.

## Run it

```
floo deploy --hosted
curl https://<your-app>.getfloo.app/bench?n=500
```

Or test the limiter logic locally with no account and no Redis:

```
make verify
```

## What the Dec 8, 2026 run found

Redis was ready 0.7 seconds after its service record was created,
inside the first deploy (29.1 seconds end to end). INCR round trips
from inside the app: p50 2.21 ms, p95 2.44 ms over 500 sequential
calls. A 30-request concurrent burst against a 10-per-10-seconds
limit: exactly 10 allowed, 20 rejected. Full write-up: "Managed Redis
on Floo: a rate limiter, measured" on Perceptron Papers.
