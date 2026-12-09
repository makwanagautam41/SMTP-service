import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

const EmailTemplateSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    copiedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "EmailTemplate",
      default: null,
      index: true,
    },

    templateId: {
      type: String,
      default: uuidv4,
      unique: true,
      index: true,
      immutable: true,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
    },

    html: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      default: "custom",
      index: true,
    },
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "private",
      index: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

EmailTemplateSchema.index(
  { owner: 1, copiedFrom: 1 },
  {
    unique: true,
    partialFilterExpression: { copiedFrom: { $type: "objectId" } },
  }
);

export default mongoose.models.EmailTemplate ||
  mongoose.model("EmailTemplate", EmailTemplateSchema);
