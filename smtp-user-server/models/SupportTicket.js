import mongoose from "mongoose";

const ticketNoteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    authorEmail: { type: String, default: "" },
    authorRole: { type: String, default: "" },
    body: { type: String, required: true },
    internal: { type: Boolean, default: false },
    clientRequestId: { type: String, default: "", maxlength: 120 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ["general", "delivery", "account", "billing", "security", "bug", "urgent"],
      default: "general",
    },
    priority: {
      type: String,
      enum: ["low", "normal", "high", "urgent", "critical"],
      default: "normal",
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "waiting", "resolved", "closed"],
      default: "open",
      index: true,
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignedRole: { type: String, default: "" },
    relatedEmailId: { type: String, default: "" },
    relatedIncident: { type: mongoose.Schema.Types.ObjectId, ref: "Incident", default: null },
    notes: { type: [ticketNoteSchema], default: [] },
    resolution: { type: String, default: "" },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    clientRequestId: { type: String, default: undefined, maxlength: 120 },
  },
  { timestamps: true },
);

supportTicketSchema.index({ status: 1, priority: 1, createdAt: -1 });
supportTicketSchema.index(
  { clientRequestId: 1 },
  { unique: true, sparse: true, name: "clientRequestId_unique" },
);

export default mongoose.models.SupportTicket || mongoose.model("SupportTicket", supportTicketSchema);
