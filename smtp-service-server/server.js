import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import emailRoutes from "./routes/emailRoutes.js";
import { getWorker } from "./workers/worker.js";
import "./models/User.js";
import { info } from "./utils/logger.js";
import cookieParser from "cookie-parser";
import emailEventsRoutes from "./routes/emailEventsRoutes.js";
import { emailSendLimiter, emailStatusLimiter, generalApiLimiter } from "./middleware/rateLimiter.js";

dotenv.config();
const app = express();

// Allow all origins for CORS
app.use(
  cors({
    origin: "*", // allow all domains
    methods: ["GET", "POST", "OPTIONS", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "x-api-key", "Authorization"],
  }),
);

app.use(express.json());
app.use(cookieParser());

const PORT = process.env.PORT || 5000;
const API_PREFIX = process.env.API_PREFIX || "/api";

// Apply rate limiting
app.use(`${API_PREFIX}/email`, generalApiLimiter);
app.use(`${API_PREFIX}/email/send`, emailSendLimiter);
app.use(`${API_PREFIX}/email/status`, emailStatusLimiter);
app.use(`${API_PREFIX}/email/events`, emailStatusLimiter);

// API routes
app.use(`${API_PREFIX}/email`, emailRoutes);
app.use(`${API_PREFIX}/email`, emailEventsRoutes);

import AppCredential from "./models/AppCredential.js";

(async function bootstrap() {
  await connectDB(process.env.MONGO_URI);

  // Drop legacy single-credential unique index if still present
  try {
    const indexes = await AppCredential.collection.indexes().catch(() => []);
    if (indexes.some((i) => i.name === "createdBy_1" && i.unique)) {
      await AppCredential.collection.dropIndex("createdBy_1");
    }
  } catch {}

  // start worker
  getWorker();
  const pollMs = Number(process.env.WORKER_POLL_MS || 5000);
  setInterval(() => getWorker().tick().catch((err) => info(`Worker poll error: ${err.message}`)), pollMs);

  app.listen(PORT, () => {
    info(`Email API server listening on port ${PORT}`);
  });
})();
