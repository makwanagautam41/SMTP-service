import mongoose from "mongoose";

const appCredentialSchema = new mongoose.Schema(
  {
    appName: {
      type: String,
      required: true,
      trim: true,
    },
    appPassword: {
      type: String,
      required: true,
      select: false,
    },
    appUserEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

appCredentialSchema.index({ createdBy: 1, createdAt: -1 });

const AppCredential =
  mongoose.models.AppCredential ||
  mongoose.model("AppCredential", appCredentialSchema);

export default AppCredential;
