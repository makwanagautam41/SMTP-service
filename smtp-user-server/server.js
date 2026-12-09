import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { runDatabaseMigrations } from "./config/migrate.js";
import userRouter from "./routes/userRoutes.js";
import geminiRouter from "./routes/geminiRoutes.js";
import cookieParser from "cookie-parser";
import { authLimiter, apiLimiter, generalLimiter } from "./middleware/rateLimiter.js";

dotenv.config();
const app = express();

app.set("trust proxy", 1);
app.set("etag", "strong");

const configuredOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const STATIC_ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://smtplite.vercel.app",
  ...configuredOrigins,
]);

function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, "");
  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;
  if (/^https:\/\/smtplite(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized)) return true;
  return false;
}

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
  ],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

const PORT = process.env.PORT || 3000;

let initPromise = null;
async function ensureInitialized() {
  if (mongoose.connection.readyState === 1 && initPromise) {
    return initPromise;
  }
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB(process.env.MONGO_URI);
      await runDatabaseMigrations();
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

app.use("/api", async (req, res, next) => {
  if (req.method === "OPTIONS") return next();
  try {
    await ensureInitialized();
    return next();
  } catch (err) {
    console.error("Database initialization failed:", err);
    return res.status(503).json({
      success: false,
      message: "Service temporarily unavailable",
    });
  }
});

app.use("/api/users", generalLimiter);
app.use("/api/users/register", authLimiter);
app.use("/api/users/login", authLimiter);
app.use("/api/users/forgot-password", authLimiter);
app.use("/api/users/reset-password", authLimiter);
app.use("/api/users/create-api-key", apiLimiter);
app.use("/api/users/app/create-credentials", apiLimiter);
app.use("/api/users/create-email-template", apiLimiter);
app.use("/api/gemini", apiLimiter);

app.use("/api/users", userRouter);
app.use("/api/gemini", geminiRouter);

app.use((err, _req, res, _next) => {
  const status = err?.message?.includes("not allowed by CORS") ? 403 : err?.status || 500;
  res.status(status).json({
    success: false,
    message: err?.message || "Internal server error",
  });
});

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`User API server listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err);
      process.exit(1);
    });
}

export default app;
