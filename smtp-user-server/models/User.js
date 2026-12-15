import mongoose from "mongoose";

const widgetPreferenceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },
    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
      select: false,
    },
    pendingEmailOtpHash: {
      type: String,
      default: null,
      select: false,
    },
    pendingEmailOtpExpires: {
      type: Date,
      default: null,
      select: false,
    },
    pendingEmailOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    pendingEmailOtpSentAt: {
      type: Date,
      default: null,
      select: false,
    },
    dashboardPreferences: {
      layout: {
        type: String,
        enum: ["grid", "compact"],
        default: "grid",
      },
      widgets: {
        type: [widgetPreferenceSchema],
        default: [],
      },
    },
    profilePic: {
      type: String,
      default: function () {
        return `https://api.dicebear.com/7.x/identicon/svg?seed=${this._id}`;
      },
    },
    role: {
      type: String,
      enum: ["user", "employee", "admin", "administrative"],
      default: "user",
      index: true,
    },
    adminAccess: {
      type: Boolean,
      default: false,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      default: "",
    },
    consoleOtpHash: {
      type: String,
      default: null,
      select: false,
    },
    consoleOtpExpires: {
      type: Date,
      default: null,
      select: false,
    },
    consoleOtpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    consoleOtpSentAt: {
      type: Date,
      default: null,
      select: false,
    },
    consoleTotpEnabled: {
      type: Boolean,
      default: false,
    },
    consoleTotpSecret: {
      type: String,
      default: null,
      select: false,
    },
    consoleTotpSetupSecret: {
      type: String,
      default: null,
      select: false,
    },
    consoleTotpSetupExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    consoleTotpLastCounter: {
      type: Number,
      default: -1,
      select: false,
    },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
