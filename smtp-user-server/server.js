import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import compression from "compression";
import mongoose from "mongoose";
import os from "os";
import { connectDB } from "./config/db.js";
import { runDatabaseMigrations } from "./config/migrate.js";
import userRouter from "./routes/userRoutes.js";
import geminiRouter from "./routes/geminiRoutes.js";
import consoleRouter from "./routes/consoleRoutes.js";
import supportRouter from "./routes/supportRoutes.js";
import internalRouter from "./routes/internalRoutes.js";
import cookieParser from "cookie-parser";
import {
  apiIpLimiter,
  apiUaLimiter,
  authBurstLimiter,
  botLimiter,
  consoleApiLimiter,
  consoleAuthLimiter,
  contactLimiter,
  csrfGuard,
  inspectUserAgent,
  isOriginAllowed,
  blockBannedClients,
  requestId,
  sanitizeRequest,
  securityHeaders,
  userActionLimiter,
} from "./middleware/security.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { captureError, writeSystemLog } from "./utils/systemLog.js";
import { redisPing, redisStatus } from "./utils/redis.js";
import { internalSecretAuth } from "./middleware/internalSecretAuth.js";
import { startHealthMonitor } from "./utils/healthMonitor.js";
import Email from "./models/Email.js";
import AdminSession from "./models/AdminSession.js";

dotenv.config();
const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.set("etag", "strong");

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  methods: ["GET", "POST", "OPTIONS", "PUT", "DELETE", "PATCH"],
  allowedHeaders: [
    "Content-Type",
    "x-api-key",
    "Authorization",
    "X-Require-Auth",
    "If-None-Match",
    "x-console-token",
    "x-internal-secret",
    "x-request-id",
  ],
  exposedHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "X-Request-Id"],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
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
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(requestLogger);
app.use(blockBannedClients);
app.use(inspectUserAgent);
app.use(sanitizeRequest);
app.use(csrfGuard);

const PORT = process.env.PORT ? Number(process.env.PORT) : undefined;
if (!process.env.VERCEL && (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535)) {
  throw new Error("PORT must be set to a valid port in the user-server .env");
}

let initPromise = null;
async function ensureInitialized() {
  if (mongoose.connection.readyState === 1 && initPromise) {
    return initPromise;
  }
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB(process.env.MONGO_URI);
      if (process.env.VERCEL) {
        // Index/backfill work must never hold the first serverless request
        // hostage. It is idempotent and safe to run in the background.
        runDatabaseMigrations().catch((err) => {
          console.error("[migration] Background migration failed:", err.message);
        });
      } else {
        await runDatabaseMigrations();
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

app.get("/", (_req, res) => {
  res.json({ ok: true, service: "smtplite-user-server" });
});

app.get("/health", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const dbConnected = mongoose.connection.readyState === 1;
  const detailed = internalSecretAuth(req);

  if (!detailed) {
    return res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      service: "smtplite-user-server",
      timestamp: new Date().toISOString(),
    });
  }

  const [dbLatencyMs, redis, queueCounts, activeConsoleSessions] = await Promise.all([
    dbConnected
      ? (async () => {
          const started = Date.now();
          await mongoose.connection.db.admin().ping().catch(() => {});
          return Date.now() - started;
        })()
      : Promise.resolve(null),
    redisPing().catch(() => ({ ok: false, backend: "unavailable", latencyMs: null })),
    dbConnected
      ? Promise.all([
          Email.countDocuments({ status: "pending" }),
          Email.countDocuments({ status: "sending" }),
          Email.countDocuments({ status: "sent" }),
          Email.countDocuments({ status: "failed" }),
        ])
      : Promise.resolve([0, 0, 0, 0]),
    dbConnected
      ? AdminSession.countDocuments({
          revokedAt: null,
          expiresAt: { $gt: new Date() },
          absoluteExpiresAt: { $gt: new Date() },
        })
      : 0,
  ]);
  const [pending, sending, sent, failed] = queueCounts;
  const queue = { pending, sending, sent, failed };

  const mem = process.memoryUsage();
  return res.status(dbConnected ? 200 : 503).json({
    ok: dbConnected,
    service: "smtplite-user-server",
    environment: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbConnected ? "connected" : "disconnected",
    databaseLatencyMs: dbLatencyMs,
    redis: { ...redisStatus(), ping: redis },
    emailQueue: queue,
    console: { activeSessions: activeConsoleSessions },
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

app.use("/api", async (req, res, next) => {
  if (req.method === "OPTIONS") return next();
  try {
    await ensureInitialized();
    return next();
  } catch (err) {
    console.error("Database initialization failed:", err);
    writeSystemLog({
      level: "error",
      category: "error",
      message: `Database initialization failed: ${err.message}`,
      stack: err.stack || "",
      path: req.originalUrl,
      requestId: req.requestId,
    }).catch(() => {});
    return res.status(503).json({
      success: false,
      message: "Service temporarily unavailable",
    });
  }
});

// Network-abuse controls
app.use("/api/users", apiIpLimiter);
app.use("/api/users", apiUaLimiter);
app.use("/api/users", botLimiter);
app.use("/api/support", apiIpLimiter);
app.use("/api/support", apiUaLimiter);
app.use("/api/support", botLimiter);
app.use("/api/console", apiIpLimiter);
app.use("/api/console", apiUaLimiter);
app.use("/api/console", botLimiter);

// Sensitive endpoint controls
app.use("/api/users/register", authBurstLimiter);
app.use("/api/users/login", authBurstLimiter);
app.use("/api/users/forgot-password", authBurstLimiter);
app.use("/api/users/reset-password", authBurstLimiter);
app.use("/api/support/contact", contactLimiter);
app.use("/api/console/auth", consoleAuthLimiter);
app.use("/api/console", consoleApiLimiter);
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return userActionLimiter(req, res, next);
  }
  return next();
});

app.use("/api/users", userRouter);
app.use("/api/gemini", geminiRouter);
app.use("/api/support", supportRouter);
app.use("/api/console", consoleRouter);
app.use("/api/internal", internalRouter);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});

app.use((err, req, res, _next) => {
  const status = err?.message?.includes("not allowed by CORS") ? 403 : err?.status || 500;
  const message =
    status >= 500 ? "Internal server error" : err?.message || "Request failed";
  captureError(err, req, { status }).catch(() => {});
  res.status(status).json({ success: false, message });
});

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`User API server listening on port ${PORT}`);
        writeSystemLog({
          level: "info",
          category: "system",
          message: `User API server listening on port ${PORT}`,
        }).catch(() => {});
      });
      startHealthMonitor();
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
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
