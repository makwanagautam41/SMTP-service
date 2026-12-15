import mongoose from "mongoose";

const incidentNoteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    authorEmail: { type: String, default: "" },
    authorRole: { type: String, default: "" },
    body: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "high",
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "investigating", "mitigated", "resolved"],
      default: "open",
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdByEmail: { type: String, default: "" },
    createdByRole: { type: String, default: "" },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolvedByEmail: { type: String, default: "" },
    relatedTicket: { type: mongoose.Schema.Types.ObjectId, ref: "SupportTicket", default: null },
    notes: { type: [incidentNoteSchema], default: [] },
  },
  { timestamps: true },
);

export default mongoose.models.Incident || mongoose.model("Incident", incidentSchema);
