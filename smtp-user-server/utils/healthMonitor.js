import { writeSystemLog } from "./systemLog.js";
import { redisPing } from "./redis.js";
import mongoose from "mongoose";

async function probeEmailService() {
  const base = String(process.env.SMTPLITE_API_URL || "").replace(/\/+$/, "");
  if (!base) return { service: "smtp-service-server", ok: false, message: "not_configured" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  const started = Date.now();
  try {
    const response = await fetch(`${base}/health`, {
      headers: process.env.INTERNAL_SERVER_SECRET
        ? { "x-internal-secret": process.env.INTERNAL_SERVER_SECRET }
        : {},
      signal: controller.signal,
      cache: "no-store",
    });
    const body = await response.json().catch(() => ({}));
    return {
      service: "smtp-service-server",
      ok: response.ok && Boolean(body?.ok),
      status: response.status,
      latencyMs: Date.now() - started,
      queue: body?.queue || null,
    };
  } catch (err) {
    return {
      service: "smtp-service-server",
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      message: err.name === "AbortError" ? "timeout" : err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runHealthCheck() {
  const [email, redis] = await Promise.all([
    probeEmailService().catch((err) => ({
      service: "smtp-service-server",
      ok: false,
      message: err.message,
    })),
    redisPing().catch(() => ({ ok: false, backend: "unavailable" })),
  ]);

  const dbOk = mongoose.connection.readyState === 1;
  const sample = {
    service: email.service,
    ok: email.ok,
    status: email.status || 0,
    latencyMs: email.latencyMs ?? null,
    queue: email.queue,
    databaseOk: dbOk,
    redisOk: redis.ok,
    redisBackend: redis.backend,
  };

  await writeSystemLog({
    level: email.ok && dbOk ? "info" : "warn",
    category: "health",
    message: email.ok ? "Email service health check passed" : "Email service health check failed",
    service: "smtp-user-server",
    meta: sample,
  });

  return sample;
}

export function startHealthMonitor() {
  if (process.env.VERCEL) return null;
  if (String(process.env.HEALTH_MONITOR_ENABLED || "true").toLowerCase() === "false") return null;
  const intervalMs = Number(process.env.HEALTH_MONITOR_INTERVAL_MS || 60000);
  const timer = setInterval(() => {
    runHealthCheck().catch(() => {});
  }, intervalMs);
  timer.unref?.();
  runHealthCheck().catch(() => {});
  return timer;
}
