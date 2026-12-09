import crypto from "crypto";

/**
 * Lightweight bounded in-memory TTL cache for server-side query responses
 * (dashboard aggregations, public templates, etc.) with prefix invalidation.
 */
class MemoryCache {
  constructor(maxEntries = 500) {
    this.store = new Map();
    this.maxEntries = maxEntries;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  set(key, value, ttlMs = 15000) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    const etag = `"${crypto
      .createHash("sha1")
      .update(JSON.stringify(value))
      .digest("hex")}"`;
    const entry = {
      value,
      etag,
      expiresAt: Date.now() + ttlMs,
    };
    this.store.set(key, entry);
    return entry;
  }

  invalidatePrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear() {
    this.store.clear();
  }
}

export const serverCache = new MemoryCache();

export function sendWithEtag(
  req,
  res,
  payload,
  { cacheControl = "private, no-cache, must-revalidate", etag, varyCookie = true } = {}
) {
  if (varyCookie) {
    res.set("Vary", "Cookie");
  }
  res.set("Cache-Control", cacheControl);

  if (cacheControl.includes("no-store")) {
    return res.json(payload);
  }

  const computedEtag =
    etag ||
    `"${crypto
      .createHash("sha1")
      .update(JSON.stringify(payload))
      .digest("hex")}"`;

  res.set("ETag", computedEtag);

  if (req.headers["if-none-match"] === computedEtag) {
    return res.status(304).end();
  }

  return res.json(payload);
}
