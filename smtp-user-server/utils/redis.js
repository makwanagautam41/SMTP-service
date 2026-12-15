import crypto from "crypto";
import mongoose from "mongoose";
import { createClient } from "redis";
import RedisConfig from "../models/RedisConfig.js";
import { decrypt } from "./encryption.util.js";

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
  if (memory.size > 10000) {
    for (const [entryKey, row] of memory) {
      if (row.expiresAt && row.expiresAt <= Date.now()) memory.delete(entryKey);
    }
  }
  memory.set(key, {
    value,
    expiresAt: ttlMs ? Date.now() + ttlMs : null,
  });
}

const CONNECT_TIMEOUT_MS = Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 1500);
const COMMAND_TIMEOUT_MS = Number(process.env.REDIS_COMMAND_TIMEOUT_MS || 1200);
const FAILURE_COOLDOWN_MS = Number(process.env.REDIS_FAILURE_COOLDOWN_MS || 30000);
const CONFIG_TTL_MS = Number(process.env.REDIS_CONFIG_TTL_MS || 60000);
const CONNECT_BUDGET_MS = Number(process.env.REDIS_CONNECT_BUDGET_MS || 6000);
const MAX_CONFIGS = 20;

let client = null;
let ready = false;
let connecting = null;
let refreshing = null;
let activeConfig = null;
let configs = [];
let configLoadedAt = 0;
let configSignature = "";
let lastError = "";
let failedAt = 0;

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function redisErrorMessage(error) {
  const message = String(error?.message || error || "Redis unavailable");
  if (/wrong version number/i.test(message)) {
    return "TLS handshake failed: the Redis endpoint did not speak TLS. Verify TLS is enabled and use the provider's TLS port. Keep rediss:// for hosted TLS Redis; use redis:// only for trusted private TCP endpoints.";
  }
  return message;
}

function parseRedisUrl(url) {
  const parsed = new URL(String(url));
  if (!["redis:", "rediss:"].includes(parsed.protocol)) {
    throw new Error("Redis URL must start with redis:// or rediss://");
  }
  if (!parsed.hostname) throw new Error("Redis URL is missing a host");
  return parsed.toString();
}

function envConfigs() {
  const values = [
    process.env.REDIS_URL,
    ...String(process.env.REDIS_URLS || "").split(/[\s,]+/),
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean);

  return [...new Set(values)].map((url, index) => ({
    id: `env:${index}`,
    name: `Environment connection ${index + 1}`,
    url,
    priority: 10000 + index,
    isPrimary: false,
    source: "environment",
  }));
}

async function loadDatabaseConfigs() {
  if (String(process.env.REDIS_CONFIG_DB_ENABLED || "true").toLowerCase() === "false") {
    return [];
  }
  if (mongoose.connection.readyState !== 1) return [];

  const docs = await RedisConfig.find({ enabled: true })
    .select("+urlEncrypted")
    .sort({ isPrimary: -1, priority: 1, createdAt: 1 })
    .limit(MAX_CONFIGS)
    .lean();

  const loaded = [];
  for (const doc of docs) {
    try {
      loaded.push({
        id: String(doc._id),
        name: doc.name,
        url: parseRedisUrl(decrypt(doc.urlEncrypted)),
        priority: Number(doc.priority) || 0,
        isPrimary: Boolean(doc.isPrimary),
        source: "database",
      });
    } catch (err) {
      console.warn(
        `[redis] Skipping database connection "${doc.name}": ${err.message}`,
      );
    }
  }
  return loaded;
}

function signatureOf(list) {
  return crypto
    .createHash("sha1")
    .update(list.map((item) => `${item.id}:${item.url}`).join("|"))
    .digest("hex");
}

async function disconnectClient() {
  const current = client;
  client = null;
  ready = false;
  activeConfig = null;
  if (!current) return;
  try {
    await withTimeout(current.quit(), 500, "Redis quit");
  } catch {
    try {
      current.destroy();
    } catch {
      // Already closed.
    }
  }
}

async function refreshConfigs(force = false) {
  if (!force && Date.now() - configLoadedAt < CONFIG_TTL_MS) {
    return configs;
  }
  if (refreshing) return refreshing;

  refreshing = (async () => {
    const databaseReady = mongoose.connection.readyState === 1;
    let databaseConfigs = [];
    try {
      databaseConfigs = await loadDatabaseConfigs();
    } catch (err) {
      console.warn(`[redis] Could not load database connections: ${err.message}`);
    }

    const next = [...databaseConfigs, ...envConfigs()]
      .sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.priority - b.priority;
      })
      .slice(0, MAX_CONFIGS);

    const nextSignature = signatureOf(next);
    if (nextSignature !== configSignature) {
      configSignature = nextSignature;
      await disconnectClient();
    }

    configs = next;
    // Do not cache an empty list before MongoDB is connected: the admin
    // console may have database connections waiting to be discovered.
    configLoadedAt = databaseReady ? Date.now() : 0;
    return configs;
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
}

function markUnavailable(err) {
  lastError = redisErrorMessage(err);
  failedAt = Date.now();
  ready = false;
  const current = client;
  client = null;
  activeConfig = null;
  if (current) {
    try {
      current.destroy();
    } catch {
      // Already closed.
    }
  }
}

async function connectBest() {
  await refreshConfigs();
  if (!configs.length) {
    lastError = "No Redis connection configured";
    failedAt = Date.now();
    return null;
  }

  const deadline = Date.now() + CONNECT_BUDGET_MS;
  for (const config of configs) {
    if (Date.now() >= deadline) {
      lastError = "Redis connection attempts exceeded the time budget";
      break;
    }
    let candidate = null;
    try {
      candidate = createClient({
        url: config.url,
        disableOfflineQueue: true,
        socket: {
          connectTimeout: CONNECT_TIMEOUT_MS,
          reconnectStrategy: false,
        },
      });
      candidate.on("error", (err) => {
        if (activeConfig?.id === config.id) markUnavailable(err);
      });
      await withTimeout(
        candidate.connect(),
        CONNECT_TIMEOUT_MS + 500,
        `${config.name} connect`,
      );
      await withTimeout(candidate.ping(), COMMAND_TIMEOUT_MS, `${config.name} ping`);
      client = candidate;
      ready = true;
      activeConfig = config;
      lastError = "";
      failedAt = 0;
      return client;
    } catch (err) {
      lastError = `${config.name}: ${redisErrorMessage(err)}`;
      try {
        candidate?.destroy();
      } catch {
        // Already closed.
      }
    }
  }

  failedAt = Date.now();
  return null;
}

export async function getRedis() {
  if (client && ready) {
    if (Date.now() - configLoadedAt >= CONFIG_TTL_MS) {
      refreshConfigs().catch(() => {});
    }
    return client;
  }
  if (Date.now() - failedAt < FAILURE_COOLDOWN_MS) return null;
  if (connecting) return connecting;

  connecting = connectBest()
    .catch((err) => {
      markUnavailable(err);
      return null;
    })
    .finally(() => {
      connecting = null;
    });

  return connecting;
}

async function withRedis(command, fallback) {
  const redis = await getRedis().catch(() => null);
  if (!redis) return fallback();
  try {
    return await withTimeout(command(redis), COMMAND_TIMEOUT_MS, "Redis command");
  } catch (err) {
    markUnavailable(err);
    return fallback();
  }
}

export async function redisIncr(key, windowMs) {
  return withRedis(
    async (redis) => {
      const count = await redis.incr(key);
      if (count === 1) await redis.pExpire(key, windowMs);
      const ttl = await redis.pTTL(key);
      return { count, ttlMs: ttl > 0 ? ttl : windowMs, backend: "redis" };
    },
    () => {
      const current = Number(memoryGet(key) || 0) + 1;
      const existing = memory.get(key);
      const ttlMs = existing?.expiresAt
        ? Math.max(existing.expiresAt - Date.now(), 0)
        : windowMs;
      memorySet(key, current, current === 1 ? windowMs : ttlMs || windowMs);
      return {
        count: current,
        ttlMs: current === 1 ? windowMs : ttlMs || windowMs,
        backend: "memory",
      };
    },
  );
}

export async function redisGet(key) {
  return withRedis(
    (redis) => redis.get(key),
    () => {
      const value = memoryGet(key);
      return value == null ? null : String(value);
    },
  );
}

export async function redisSet(key, value, ttlMs) {
  return withRedis(
    async (redis) => {
      if (ttlMs) await redis.set(key, String(value), { PX: ttlMs });
      else await redis.set(key, String(value));
    },
    () => {
      memorySet(key, String(value), ttlMs);
    },
  );
}

export async function redisDel(key) {
  return withRedis(
    (redis) => redis.del(key),
    () => {
      memory.delete(key);
    },
  );
}

export async function redisPing() {
  const started = Date.now();
  const redis = await getRedis().catch(() => null);
  if (!redis) {
    return {
      ok: false,
      backend: configs.length ? "unavailable" : "memory",
      latencyMs: Date.now() - started,
      error: lastError || null,
    };
  }
  try {
    const pong = await withTimeout(redis.ping(), COMMAND_TIMEOUT_MS, "Redis ping");
    return {
      ok: pong === "PONG",
      backend: "redis",
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    markUnavailable(err);
    return {
      ok: false,
      backend: "unavailable",
      latencyMs: Date.now() - started,
      error: lastError,
    };
  }
}

export function redisStatus() {
  return {
    configured: Boolean(
      process.env.REDIS_URL || process.env.REDIS_URLS || configs.length,
    ),
    ready,
    backend: ready ? "redis" : configs.length ? "memory-fallback" : "memory",
    source: activeConfig?.source || "memory",
    activeConnection: activeConfig?.name || null,
    connectionCount: configs.length,
    lastError: lastError || null,
  };
}

/**
 * Drop the cached configuration and reconnect on the next request. Called by
 * the admin console after a connection is added, changed, or removed.
 */
export async function reloadRedisConfig() {
  await disconnectClient();
  configLoadedAt = 0;
  configSignature = "";
  failedAt = 0;
  lastError = "";
  await refreshConfigs(true);
}

export function invalidateRedisConfig() {
  configLoadedAt = 0;
  configSignature = "";
  failedAt = 0;
}

export async function testRedisConnection(url) {
  const started = Date.now();
  let candidate = null;
  try {
    candidate = createClient({
      url: parseRedisUrl(url),
      disableOfflineQueue: true,
      socket: {
        connectTimeout: CONNECT_TIMEOUT_MS,
        reconnectStrategy: false,
      },
    });
    candidate.on("error", () => {});
    await withTimeout(candidate.connect(), CONNECT_TIMEOUT_MS + 500, "Redis connect");
    const pong = await withTimeout(candidate.ping(), COMMAND_TIMEOUT_MS, "Redis ping");
    return {
      ok: pong === "PONG",
      latencyMs: Date.now() - started,
      message: pong === "PONG" ? "Connection successful" : "Unexpected Redis response",
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      message: redisErrorMessage(err),
    };
  } finally {
    try {
      await candidate?.quit();
    } catch {
      try {
        candidate?.destroy();
      } catch {
        // Already closed.
      }
    }
  }
}
