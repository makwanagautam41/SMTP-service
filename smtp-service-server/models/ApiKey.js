import mongoose from "mongoose";
import crypto from "crypto";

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

// Generate a random API key
apiKeySchema.statics.generateKey = function () {
  return crypto.randomBytes(32).toString("hex");
};

export default mongoose.models.ApiKey || mongoose.model("ApiKey", apiKeySchema);
