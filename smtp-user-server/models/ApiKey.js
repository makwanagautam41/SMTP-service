import mongoose from "mongoose";

const apiKeySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    appCredential: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AppCredential",
      default: null,
      index: true,
    },
    key: { type: String, required: true, unique: true },
    name: { type: String, trim: true },
    active: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

apiKeySchema.index({ user: 1, appCredential: 1 });

apiKeySchema.statics.generateKey = function () {
  const prefix = "lite";
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let randomPart = "";
  for (let i = 0; i < 35; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return prefix + randomPart;
};

export default mongoose.models.ApiKey || mongoose.model("ApiKey", apiKeySchema);
