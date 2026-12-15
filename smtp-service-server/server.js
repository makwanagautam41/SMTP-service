import dotenv from "dotenv";
import express from "express";
import { createRequire } from "module";
import cors from "cors";
import compression from "compression";
import mongoose from "mongoose";
import os from "os";
import { connectDB } from "./config/db.js";
import emailRoutes from "./routes/emailRoutes.js";
import internalArchiveRoutes from "./routes/internalArchiveRoutes.js";
import { getWorker } from "./workers/worker.js";
import "./models/User.js";
import AppCredential from "./models/AppCredential.js";
import Email from "./models/Email.js";
import { info } from "./utils/logger.js";
import cookieParser from "cookie-parser";
import emailEventsRoutes from "./routes/emailEventsRoutes.js";
import {
  securityHeaders,
  requestId,
  blockBannedClients,
  inspectUserAgent,
  apiIpLimiter,
  apiUaLimiter,
  apiKeyLimiter,
  botLimiter,
  statusLimiter,
} from "./middleware/security.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { redisPing, redisStatus } from "./utils/redis.js";
import { writeSystemLog } from "./utils/systemLog.js";
import { internalSecretAuth } from "./middleware/internalSecretAuth.js";

dotenv.config({ quiet: true });

const require = createRequire(import.meta.url);
const APP_VERSION = require("./package.json").version;

const VPS_ENABLED =
  String(process.env.VPS ?? "").trim().toLowerCase() === "true";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS", "PUT", "DELETE", "PATCH"],
    allowedHeaders: [
      "Content-Type",
      "x-api-key",
      "Authorization",
      "Cache-Control",
      "x-internal-secret",
      "x-request-id",
    ],
    optionsSuccessStatus: 204,
  }),
);

app.use(securityHeaders);
app.use(
  compression({
    threshold: 1024,
    level: Number(process.env.COMPRESSION_LEVEL || 6),
    filter(req, res) {
      if (req.headers["x-no-compression"]) return false;
      const type = String(res.getHeader("Content-Type") || "");
      if (type.includes("text/event-stream")) return false;
      return compression.filter(req, res);
    },
  }),
);
app.use(requestId);
app.use(express.json({ limit: "512kb" }));
app.use(cookieParser());
app.use(requestLogger);
app.use(blockBannedClients);
app.use(inspectUserAgent);

const PORT = process.env.PORT || 5000;
const API_PREFIX = process.env.API_PREFIX || "/api";

let initPromise = null;
async function ensureInitialized() {
  if (mongoose.connection.readyState === 1 && initPromise) {
    return initPromise;
  }
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB(process.env.MONGO_URI);
      try {
        const indexes = await AppCredential.collection.indexes().catch(() => []);
        if (indexes.some((i) => i.name === "createdBy_1" && i.unique)) {
          await AppCredential.collection.dropIndex("createdBy_1");
        }
      } catch {}
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

app.get("/", (_req, res) => {
  res.json({ ok: true, service: "smtplite-service-server" });
});

app.get("/health", async (req, res) => {
  res.set("Cache-Control", "no-store");

  if (!VPS_ENABLED) {
    return res.status(404).json({ error: "Not found" });
  }

  const detailed =
    internalSecretAuth(req) ||
    String(process.env.HEALTH_PUBLIC_DETAILS || "").toLowerCase() === "true";

  const dbConnected = mongoose.connection.readyState === 1;

  if (!detailed) {
    return res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      service: "smtplite-service-server",
      timestamp: new Date().toISOString(),
    });
  }

  const [dbLatencyMs, queueCounts, redis] = await Promise.all([
    dbConnected
      ? (async () => {
          const started = Date.now();
          await mongoose.connection.db.admin().ping().catch(() => {});
          return Date.now() - started;
        })()
      : Promise.resolve(null),
    dbConnected
      ? Promise.all([
          Email.countDocuments({ status: "pending" }),
          Email.countDocuments({ status: "sending" }),
          Email.countDocuments({ status: "sent" }),
          Email.countDocuments({ status: "failed" }),
        ])
      : Promise.resolve([0, 0, 0, 0]),
    redisPing().catch(() => ({ ok: false })),
  ]);
  const [pending, sending, sent, failed] = queueCounts;
  const queue = { pending, sending, sent, failed };
  const mem = process.memoryUsage();

  return res.status(dbConnected ? 200 : 503).json({
    ok: dbConnected,
    service: "smtplite-service-server",
    version: APP_VERSION,
    environment: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbConnected ? "connected" : "disconnected",
    databaseLatencyMs: dbLatencyMs,
    redis,
    redisStatus: redisStatus(),
    queue,
    worker: { id: globalThis.__emailWorker?.id || null, active: Boolean(globalThis.__emailWorker) },
    process: {
      pid: process.pid,
      rss: mem.rss,
      heapUsed: mem.heapUsed,
      heapTotal: mem.heapTotal,
      loadAverage: os.loadavg(),
      freeMemory: os.freemem(),
      totalMemory: os.totalmem(),
      cpuCount: os.cpus().length,
      platform: process.platform,
      nodeVersion: process.version,
    },
    timestamp: new Date().toISOString(),
  });
});

app.use(API_PREFIX, async (req, res, next) => {
  if (req.method === "OPTIONS") return next();
  try {
    await ensureInitialized();
    return next();
  } catch (err) {
    info(`Database init error: ${err.message}`);
    writeSystemLog({
      level: "error",
      category: "error",
      message: `Database init error: ${err.message}`,
      stack: err.stack || "",
    }).catch(() => {});
    return res.status(503).json({ success: false, error: "Service temporarily unavailable" });
  }
});

app.use(`${API_PREFIX}/email`, apiIpLimiter);
app.use(`${API_PREFIX}/email`, apiUaLimiter);
app.use(`${API_PREFIX}/email`, apiKeyLimiter);
app.use(`${API_PREFIX}/email`, botLimiter);
app.use(`${API_PREFIX}/email/status`, statusLimiter);
app.use(`${API_PREFIX}/email/events`, statusLimiter);

app.use(`${API_PREFIX}/internal/archive`, internalArchiveRoutes);
app.use(`${API_PREFIX}/email`, emailRoutes);
app.use(`${API_PREFIX}/email`, emailEventsRoutes);

app.use((err, req, res, _next) => {
  writeSystemLog({
    level: "error",
    category: "error",
    message: err?.message || "Unhandled server error",
    stack: err?.stack || "",
    path: req.originalUrl,
    method: req.method,
    requestId: req.requestId || "",
  }).catch(() => {});
  res.status(err?.status || 500).json({ error: "Internal server error" });
});

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      getWorker();
      const pollMs = Number(process.env.WORKER_POLL_MS || 5000);
      setInterval(() => getWorker().tick().catch((err) => info(`Worker poll error: ${err.message}`)), pollMs);

      app.listen(PORT, () => {
        info(`Email API server listening on port ${PORT}`);
        writeSystemLog({
          level: "info",
          category: "system",
          message: `Email API server listening on port ${PORT}`,
        }).catch(() => {});
      });
    })
    .catch((err) => {
      info(`Failed to start server: ${err.message}`);
      process.exit(1);
    });
}

process.on("unhandledRejection", (reason) => {
  writeSystemLog({
    level: "error",
    category: "error",
    message: `Unhandled rejection: ${reason?.message || reason}`,
    stack: reason?.stack || "",
  }).catch(() => {});
});

process.on("uncaughtException", (err) => {
  writeSystemLog({
    level: "critical",
    category: "error",
    message: err.message,
    stack: err.stack || "",
  }).catch(() => {});
});

export default app;
