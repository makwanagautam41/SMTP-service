import mongoose from "mongoose";

/**
 * Redis connections managed from the administrative console.
 *
 * The connection URL (including credentials) is encrypted with the app
 * encryption key before it is stored. Multiple enabled records are tried in
 * order of primary flag, priority, then creation time, so an administrator can
 * configure a failover chain without redeploying either API.
 */
const redisConfigSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      maxlength: 80,
    },
    urlEncrypted: {
      type: String,
      required: true,
      select: false,
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 100,
      min: 0,
      max: 10000,
      index: true,
    },
    notes: {
      type: String,
      default: "",
      maxlength: 500,
    },
    lastTestedAt: { type: Date, default: null },
    lastTestStatus: { type: String, default: "" },
    lastTestMessage: { type: String, default: "" },
    lastTestLatencyMs: { type: Number, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

redisConfigSchema.index({ enabled: 1, isPrimary: -1, priority: 1, createdAt: 1 });

export default mongoose.models.RedisConfig ||
  mongoose.model("RedisConfig", redisConfigSchema);
