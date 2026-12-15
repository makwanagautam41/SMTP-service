import AppCredential from "../models/AppCredential.js";
import ApiKey from "../models/ApiKey.js";
import EmailTemplate from "../models/EmailTemplate.js";
import Email from "../models/Email.js";
import SupportTicket from "../models/SupportTicket.js";
import RedisConfig from "../models/RedisConfig.js";

/**
 * Idempotent startup schema/index migration:
 * 1. Drops legacy unique index `createdBy_1` on `appcredentials` so users can hold multiple credentials.
 * 2. Syncs non-destructive indexes across updated collections.
 * 3. Backfills legacy API keys missing `appCredential` when the user has a single credential.
 */
export async function runDatabaseMigrations() {
  try {
    const existingIndexes = await AppCredential.collection.indexes().catch(() => []);
    const legacyUniqueIdx = existingIndexes.find(
      (idx) => idx.name === "createdBy_1" && idx.unique === true
    );
    if (legacyUniqueIdx) {
      await AppCredential.collection.dropIndex("createdBy_1");
      console.log("[migration] Dropped legacy unique index appcredentials.createdBy_1");
    }

    await Promise.all([
      AppCredential.createIndexes().catch(() => {}),
      ApiKey.createIndexes().catch(() => {}),
      EmailTemplate.createIndexes().catch(() => {}),
      Email.createIndexes().catch(() => {}),
      SupportTicket.createIndexes().catch(() => {}),
      RedisConfig.createIndexes().catch(() => {}),
    ]);

    // Safe backfill for legacy API keys without appCredential binding
    const unboundKeys = await ApiKey.find({ appCredential: null }).select("_id user").lean();
    if (unboundKeys.length > 0) {
      for (const key of unboundKeys) {
        const creds = await AppCredential.find({ createdBy: key.user })
          .sort({ createdAt: 1 })
          .limit(2)
          .select("_id")
          .lean();
        if (creds.length === 1) {
          await ApiKey.updateOne(
            { _id: key._id, appCredential: null },
            { $set: { appCredential: creds[0]._id } }
          );
        }
      }
    }
  } catch (err) {
    console.error("[migration] Non-fatal migration notice:", err.message);
  }
}
