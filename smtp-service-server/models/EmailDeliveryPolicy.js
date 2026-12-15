import mongoose from "mongoose";

const emailDeliveryPolicySchema = new mongoose.Schema(
  {
    key: { type: String, default: "global", unique: true },
    types: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export default mongoose.models.EmailDeliveryPolicy ||
  mongoose.model("EmailDeliveryPolicy", emailDeliveryPolicySchema);
