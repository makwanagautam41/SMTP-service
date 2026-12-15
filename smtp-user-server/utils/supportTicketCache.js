import crypto from "crypto";
import { redisGet, redisSet } from "./redis.js";

const TICKET_CACHE_VERSION_KEY = "support:tickets:version";

export async function getSupportTicketCacheVersion() {
  try {
    return (await redisGet(TICKET_CACHE_VERSION_KEY)) || "0";
  } catch {
    return "0";
  }
}

export async function bumpSupportTicketCacheVersion() {
  try {
    await redisSet(
      TICKET_CACHE_VERSION_KEY,
      `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
      24 * 60 * 60 * 1000,
    );
  } catch {
    // The short HTTP cache remains bounded if Redis is unavailable.
  }
}
