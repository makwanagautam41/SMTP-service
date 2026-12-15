import mongoose from "mongoose";

const systemLogSchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now, index: true },
    level: {
      type: String,
      enum: ["debug", "info", "warn", "error", "critical"],
      default: "info",
      index: true,
    },
    category: {
      type: String,
      default: "system",
      index: true,
    },
    message: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
    stack: { type: String, default: "" },
    requestId: { type: String, default: "", index: true },
    method: { type: String, default: "" },
    path: { type: String, default: "" },
    statusCode: { type: Number, default: null },
    durationMs: { type: Number, default: null },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    userId: { type: String, default: "", index: true },
    userEmail: { type: String, default: "" },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolvedByEmail: { type: String, default: "" },
    resolutionNote: { type: String, default: "" },
    service: { type: String, default: "smtp-user-server", index: true },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

systemLogSchema.index({ category: 1, timestamp: -1 });
systemLogSchema.index({ level: 1, timestamp: -1 });
systemLogSchema.index({ service: 1, timestamp: -1 });

export default mongoose.models.SystemLog || mongoose.model("SystemLog", systemLogSchema);
