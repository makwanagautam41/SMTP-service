import RedisConfig from "../models/RedisConfig.js";
import { decrypt, encrypt } from "../utils/encryption.util.js";
import {
  redisStatus,
  reloadRedisConfig,
  testRedisConnection,
} from "../utils/redis.js";
import { writeSystemLog } from "../utils/systemLog.js";

const MAX_CONFIGS = 20;

function parseRedisUrl(value) {
  const url = String(value || "").trim();
  if (!url) throw new Error("Redis URL is required");
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Enter a valid Redis URL");
  }
  if (!["redis:", "rediss:"].includes(parsed.protocol)) {
    throw new Error("Redis URL must start with redis:// or rediss://");
  }
  if (!parsed.hostname) throw new Error("Redis URL is missing a host");
  return parsed.toString();
}

function parseRedisConnection(input = {}) {
  const url = String(input.url || "").trim();
  if (url) return parseRedisUrl(url);

  const socket = input.socket ||
    (input.host !== undefined || input.port !== undefined
      ? { host: input.host, port: input.port }
      : null);
  if (!socket) return "";

  const host = String(socket.host || "").trim();
  const port = Number(socket.port);
  if (!host || /[\/?#@%\s]/.test(host)) {
    throw new Error("Enter a valid Redis socket host");
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Redis socket port must be between 1 and 65535");
  }

  const normalizedHost =
    host.includes(":") && !(host.startsWith("[") && host.endsWith("]"))
      ? `[${host}]`
      : host;
  const protocol = parseBoolean(input.tls ?? socket.tls, false)
    ? "rediss:"
    : "redis:";
  let parsed;
  try {
    parsed = new URL(`${protocol}//${normalizedHost}:${port}`);
  } catch {
    throw new Error("Enter a valid Redis socket host");
  }

  parsed.username = String(input.username || "").trim();
  parsed.password = String(input.password || "");
  return parseRedisUrl(parsed.toString());
}

function previewUrl(encrypted) {
  try {
    const parsed = new URL(decrypt(encrypted));
    const auth = parsed.username
      ? `${parsed.username}${parsed.password ? ":***" : ""}@`
      : "";
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    return `${parsed.protocol}//${auth}${parsed.hostname}${
      parsed.port ? `:${parsed.port}` : ""
    }${path}`;
  } catch {
    return "encrypted";
  }
}

function serializeConfig(doc) {
  return {
    id: String(doc._id),
    name: doc.name,
    urlPreview: doc.urlEncrypted ? previewUrl(doc.urlEncrypted) : "encrypted",
    enabled: Boolean(doc.enabled),
    isPrimary: Boolean(doc.isPrimary),
    priority: Number(doc.priority) || 0,
    notes: doc.notes || "",
    lastTestedAt: doc.lastTestedAt || null,
    lastTestStatus: doc.lastTestStatus || "",
    lastTestMessage: doc.lastTestMessage || "",
    lastTestLatencyMs: doc.lastTestLatencyMs ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function parseBoolean(value, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "boolean") return value;
  return String(value).toLowerCase() === "true";
}

function parsePriority(value, fallback = 100) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(Math.trunc(number), 0), 10000);
}

async function promotePrimary(id) {
  await RedisConfig.updateMany(
    { _id: { $ne: id }, isPrimary: true },
    { $set: { isPrimary: false } },
  );
}

export async function getRedisConfigs(req, res) {
  try {
    const [items, status, count] = await Promise.all([
      RedisConfig.find()
        .select("+urlEncrypted")
        .sort({ isPrimary: -1, priority: 1, createdAt: 1 })
        .limit(MAX_CONFIGS)
        .lean(),
      Promise.resolve(redisStatus()),
      RedisConfig.countDocuments({}),
    ]);

    return res.json({
      success: true,
      items: items.map(serializeConfig),
      total: count,
      status,
      environmentFallback: Boolean(
        process.env.REDIS_URL || process.env.REDIS_URLS,
      ),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function createRedisConfig(req, res) {
  try {
    if ((await RedisConfig.countDocuments({})) >= MAX_CONFIGS) {
      return res.status(409).json({
        success: false,
        message: `A maximum of ${MAX_CONFIGS} Redis connections is supported`,
      });
    }

    const name = String(req.body?.name || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, message: "Name is required" });
    }
    let url;
    try {
      url = parseRedisConnection(req.body?.connection || req.body || {});
      if (!url) {
        return res.status(400).json({
          success: false,
          message: "Provide a Redis URL or socket host and port",
        });
      }
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    const isPrimary = parseBoolean(req.body?.isPrimary, false);
    const doc = await RedisConfig.create({
      name,
      urlEncrypted: encrypt(url),
      enabled: parseBoolean(req.body?.enabled, true),
      isPrimary,
      priority: parsePriority(req.body?.priority),
      notes: String(req.body?.notes || "").slice(0, 500),
      createdBy: req.consoleUser?._id || null,
      updatedBy: req.consoleUser?._id || null,
    });

    if (isPrimary) await promotePrimary(doc._id);
    await reloadRedisConfig().catch(() => {});
    await writeSystemLog({
      level: "info",
      category: "security",
      message: `Redis connection created: ${name}`,
      userId: String(req.consoleUser?._id || ""),
      userEmail: req.consoleUser?.email || "",
      requestId: req.requestId,
      meta: { redisConfigId: String(doc._id), primary: isPrimary },
    });

    return res.status(201).json({
      success: true,
      config: serializeConfig(doc.toObject()),
      status: redisStatus(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A Redis connection with this name already exists",
      });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function updateRedisConfig(req, res) {
  try {
    const existing = await RedisConfig.findById(req.params.id).select("+urlEncrypted");
    if (!existing) {
      return res.status(404).json({ success: false, message: "Redis connection not found" });
    }

    const update = {
      updatedBy: req.consoleUser?._id || null,
    };

    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        return res.status(400).json({ success: false, message: "Name is required" });
      }
      update.name = name;
    }
    const hasConnectionInput =
      req.body?.url !== undefined ||
      req.body?.connection !== undefined ||
      req.body?.socket !== undefined ||
      req.body?.host !== undefined ||
      req.body?.port !== undefined;
    if (hasConnectionInput) {
      try {
        const url = parseRedisConnection(req.body.connection || req.body);
        if (!url) {
          return res.status(400).json({
            success: false,
            message: "Provide a Redis URL or socket host and port",
          });
        }
        update.urlEncrypted = encrypt(url);
      } catch (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
    }
    if (req.body?.enabled !== undefined) {
      update.enabled = parseBoolean(req.body.enabled, existing.enabled);
    }
    if (req.body?.priority !== undefined) {
      update.priority = parsePriority(req.body.priority, existing.priority);
    }
    if (req.body?.notes !== undefined) {
      update.notes = String(req.body.notes || "").slice(0, 500);
    }
    if (req.body?.isPrimary !== undefined) {
      update.isPrimary = parseBoolean(req.body.isPrimary, existing.isPrimary);
    }

    const updated = await RedisConfig.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).select("+urlEncrypted");

    if (update.isPrimary) await promotePrimary(updated._id);
    await reloadRedisConfig().catch(() => {});
    await writeSystemLog({
      level: "info",
      category: "security",
      message: `Redis connection updated: ${updated.name}`,
      userId: String(req.consoleUser?._id || ""),
      userEmail: req.consoleUser?.email || "",
      requestId: req.requestId,
      meta: { redisConfigId: String(updated._id) },
    });

    return res.json({
      success: true,
      config: serializeConfig(updated.toObject()),
      status: redisStatus(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A Redis connection with this name already exists",
      });
    }
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function deleteRedisConfig(req, res) {
  try {
    const removed = await RedisConfig.findByIdAndDelete(req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: "Redis connection not found" });
    }
    await reloadRedisConfig().catch(() => {});
    await writeSystemLog({
      level: "warn",
      category: "security",
      message: `Redis connection removed: ${removed.name}`,
      userId: String(req.consoleUser?._id || ""),
      userEmail: req.consoleUser?.email || "",
      requestId: req.requestId,
      meta: { redisConfigId: String(removed._id) },
    });
    return res.json({ success: true, status: redisStatus() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

export async function testRedisConfig(req, res) {
  try {
    const doc = await RedisConfig.findById(req.params.id).select("+urlEncrypted");
    if (!doc) {
      return res.status(404).json({ success: false, message: "Redis connection not found" });
    }

    let url;
    try {
      url = decrypt(doc.urlEncrypted);
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: `Could not decrypt this connection: ${err.message}`,
      });
    }

    const result = await testRedisConnection(url);
    doc.lastTestedAt = new Date();
    doc.lastTestStatus = result.ok ? "ok" : "failed";
    doc.lastTestMessage = String(result.message || "").slice(0, 500);
    doc.lastTestLatencyMs = result.latencyMs;
    await doc.save();

    await writeSystemLog({
      level: result.ok ? "info" : "warn",
      category: "security",
      message: `Redis connection test ${result.ok ? "passed" : "failed"}: ${doc.name}`,
      userId: String(req.consoleUser?._id || ""),
      userEmail: req.consoleUser?.email || "",
      requestId: req.requestId,
      meta: { redisConfigId: String(doc._id), latencyMs: result.latencyMs },
    });

    return res.json({ success: true, result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

/**
 * Internal endpoint used by the email API. Credentials stay encrypted in the
 * response; the email API decrypts them with the same APP_ENCRYPTION_KEY.
 */
export async function getInternalRedisConfigs(_req, res) {
  try {
    const items = await RedisConfig.find({ enabled: true })
      .select("+urlEncrypted")
      .sort({ isPrimary: -1, priority: 1, createdAt: 1 })
      .limit(MAX_CONFIGS)
      .lean();

    const version = items.reduce(
      (latest, item) => Math.max(latest, new Date(item.updatedAt || 0).getTime()),
      0,
    );

    return res.json({
      success: true,
      version: String(version),
      configs: items.map((item) => ({
        id: String(item._id),
        name: item.name,
        urlEncrypted: item.urlEncrypted,
        priority: item.priority,
        isPrimary: Boolean(item.isPrimary),
        updatedAt: item.updatedAt,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}
