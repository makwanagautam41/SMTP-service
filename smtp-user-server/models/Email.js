// models/Email.js
import mongoose from "mongoose";

const emailSchema = new mongoose.Schema({
  from: { type: String, required: true },
  to: { type: String, required: true }, // comma-separated or single
  subject: { type: String, default: "" },
  text: { type: String, default: "" },
  html: { type: String, default: "" },
  type: { type: String, default: "system-other" },

  // internal delivery data
  status: {
    type: String,
    enum: ["pending", "sending", "sent", "failed", "suppressed"],
    default: "pending",
  },
  attempts: { type: Number, default: 0 },
  lastError: { type: String, default: "" },
  nextAttemptAt: { type: Date, default: Date.now },
  isSystem: { type: Boolean, default: false },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  appCredential: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "AppCredential",
    default: null,
  },
  meta: { type: Object, default: {} }, // arbitrary metadata
  events: { type: [{ status: String, at: Date, error: String }], default: [] },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

emailSchema.index({ status: 1, nextAttemptAt: 1 }); // for efficient polling
emailSchema.index({ user: 1, createdAt: -1 });
emailSchema.index({ user: 1, status: 1, createdAt: -1 });
emailSchema.index({ from: 1, createdAt: -1 });
emailSchema.index({ isSystem: 1, createdAt: -1 });

emailSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

export default mongoose.models.Email || mongoose.model("Email", emailSchema);
