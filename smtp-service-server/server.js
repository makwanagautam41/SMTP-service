import dotenv from "dotenv";
import express from "express";
import { createRequire } from "module";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import emailRoutes from "./routes/emailRoutes.js";
import { getWorker } from "./workers/worker.js";
import "./models/User.js";
import AppCredential from "./models/AppCredential.js";
import { info } from "./utils/logger.js";
import cookieParser from "cookie-parser";
import emailEventsRoutes from "./routes/emailEventsRoutes.js";
import { emailSendLimiter, emailStatusLimiter, generalApiLimiter } from "./middleware/rateLimiter.js";

dotenv.config({ quiet: true });

const require = createRequire(import.meta.url);
const APP_VERSION = require("./package.json").version;

// Health details are only exposed when the server explicitly runs on a VPS.
const VPS_ENABLED =
  String(process.env.VPS ?? "").trim().toLowerCase() === "true";

const app = express();

app.set("trust proxy", 1);

// Allow all origins for CORS
app.use(
  cors({
    origin: "*", // allow all domains
    methods: ["GET", "POST", "OPTIONS", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "x-api-key", "Authorization", "Cache-Control"],
    optionsSuccessStatus: 204,
  })
);

app.use(express.json());
app.use(cookieParser());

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

app.get("/health", (_req, res) => {
  res.set("Cache-Control", "no-store");

  // Do not expose health details unless VPS=true is set in the environment.
  if (!VPS_ENABLED) {
    return res.status(404).json({ error: "Not found" });
  }

  const dbConnected = mongoose.connection.readyState === 1;

  return res.status(dbConnected ? 200 : 503).json({
    ok: dbConnected,
    service: "smtplite-service-server",
    version: APP_VERSION,
    environment: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.floor(process.uptime()),
    database: dbConnected ? "connected" : "disconnected",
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
    return res.status(503).json({ success: false, error: "Service temporarily unavailable" });
  }
});

// Apply rate limiting
app.use(`${API_PREFIX}/email`, generalApiLimiter);
app.use(`${API_PREFIX}/email/send`, emailSendLimiter);
app.use(`${API_PREFIX}/email/status`, emailStatusLimiter);
app.use(`${API_PREFIX}/email/events`, emailStatusLimiter);

// API routes
app.use(`${API_PREFIX}/email`, emailRoutes);
app.use(`${API_PREFIX}/email`, emailEventsRoutes);

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      getWorker();
      const pollMs = Number(process.env.WORKER_POLL_MS || 5000);
      setInterval(() => getWorker().tick().catch((err) => info(`Worker poll error: ${err.message}`)), pollMs);

      app.listen(PORT, () => {
        info(`Email API server listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      info(`Failed to start server: ${err.message}`);
      process.exit(1);
    });
}

export default app;
