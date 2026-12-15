import { createClient } from "redis";

const memory = new Map();

function memoryGet(key) {
  const row = memory.get(key);
  if (!row) return null;
  if (row.expiresAt && row.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  return row.value;
}

function memorySet(key, value, ttlMs) {
  memory.set(key, {
    value,
    expiresAt: ttlMs ? Date.now() + ttlMs : null,
  });
}

let client = null;
let connecting = null;
let redisReady = false;

export async function getRedis() {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (client && redisReady) return client;
  if (connecting) return connecting;

  connecting = (async () => {
    try {
      client = createClient({
        url,
        socket: {
          connectTimeout: 3000,
          reconnectStrategy: (retries) => Math.min(retries * 200, 2000),
        },
      });
      client.on("error", (err) => {
        redisReady = false;
        console.error("[redis]", err.message);
      });
      client.on("ready", () => {
        redisReady = true;
      });
      await client.connect();
      redisReady = true;
      return client;
    } catch (err) {
      console.error("[redis] unavailable, using memory fallback:", err.message);
      redisReady = false;
      client = null;
      return null;
    } finally {
      connecting = null;
    }
  })();

  return connecting;
}

export async function redisIncr(key, windowMs) {
  const redis = await getRedis();
  if (redis) {
    const count = await redis.incr(key);
    if (count === 1) await redis.pExpire(key, windowMs);
    const ttl = await redis.pTTL(key);
    return { count, ttlMs: ttl > 0 ? ttl : windowMs, backend: "redis" };
  }

  const current = Number(memoryGet(key) || 0) + 1;
  const existing = memory.get(key);
  const ttlMs = existing?.expiresAt ? Math.max(existing.expiresAt - Date.now(), 0) : windowMs;
  memorySet(key, current, current === 1 ? windowMs : ttlMs || windowMs);
  return { count: current, ttlMs: current === 1 ? windowMs : ttlMs || windowMs, backend: "memory" };
}

export async function redisGet(key) {
  const redis = await getRedis();
  if (redis) return redis.get(key);
  const value = memoryGet(key);
  return value == null ? null : String(value);
}

export async function redisSet(key, value, ttlMs) {
  const redis = await getRedis();
  if (redis) {
    if (ttlMs) await redis.set(key, String(value), { PX: ttlMs });
    else await redis.set(key, String(value));
    return;
  }
  memorySet(key, String(value), ttlMs);
}

export async function redisDel(key) {
  const redis = await getRedis();
  if (redis) {
    await redis.del(key);
    return;
  }
  memory.delete(key);
}

export async function redisPing() {
  const started = Date.now();
  const redis = await getRedis();
  if (!redis) {
    return { ok: false, backend: process.env.REDIS_URL ? "unavailable" : "memory", latencyMs: Date.now() - started };
  }
  const pong = await redis.ping();
  return { ok: pong === "PONG", backend: "redis", latencyMs: Date.now() - started };
}

export function redisStatus() {
  return {
    configured: Boolean(process.env.REDIS_URL),
    ready: redisReady,
  };
}
