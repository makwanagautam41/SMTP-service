import mongoose from "mongoose";

const archiveConnectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80, unique: true },
    urlEncrypted: { type: String, required: true, select: false },
    enabled: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    lastTestedAt: { type: Date, default: null },
    lastTestStatus: { type: String, enum: ["ok", "failed", ""], default: "" },
    lastTestMessage: { type: String, default: "" },
    lastTestLatencyMs: { type: Number, default: null },
    archivedRecordsCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.models.ArchiveConnection ||
  mongoose.model("ArchiveConnection", archiveConnectionSchema);
