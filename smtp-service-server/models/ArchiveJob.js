import mongoose from "mongoose";

const archiveJobSchema = new mongoose.Schema(
  {
    connection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ArchiveConnection",
      required: true,
    },
    activeJobKey: { type: String, select: false },
    workerToken: { type: String, select: false },
    workerLeaseUntil: { type: Date, select: false },
    state: {
      type: String,
      enum: ["queued", "running", "completed", "failed"],
      default: "queued",
      index: true,
    },
    datasets: { type: [String], required: true },
    cutoffAt: { type: Date, required: true },
    startedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    startedByEmail: { type: String, default: "" },
    candidateCount: { type: Number, default: 0 },
    processedCount: { type: Number, default: 0 },
    copiedCount: { type: Number, default: 0 },
    deletedCount: { type: Number, default: 0 },
    changedCount: { type: Number, default: 0 },
    currentDataset: { type: String, default: "" },
    message: { type: String, default: "" },
    lastError: { type: String, default: "" },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

archiveJobSchema.index({ activeJobKey: 1 }, { unique: true, sparse: true });

export default mongoose.models.ArchiveJob ||
  mongoose.model("ArchiveJob", archiveJobSchema);
