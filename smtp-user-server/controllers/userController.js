import User from "../models/User.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { sendEmail } from "../utils/email.util.js";
import { mergeDashboardPreferences } from "../utils/dashboardWidgets.js";
import { serverCache, sendWithEtag } from "../utils/cache.js";
import { writeSystemLog } from "../utils/systemLog.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import { recordLoginFailure } from "../middleware/security.js";

export * from "./credentialController.js";
export * from "./apiKeyController.js";
export * from "./templateController.js";
export * from "./dashboardController.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function validateStrongPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long";
  }
  if (password.length > 128) {
    return "Password cannot exceed 128 characters";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include uppercase, lowercase, and numeric characters";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must include at least one special character";
  }
  return null;
}

const formatUserResponse = (userDoc) => {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  delete obj.verificationToken;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  delete obj.pendingEmail;
  delete obj.pendingEmailOtpHash;
  delete obj.pendingEmailOtpExpires;
  delete obj.pendingEmailOtpAttempts;
  delete obj.pendingEmailOtpSentAt;
  obj.dashboardPreferences = mergeDashboardPreferences(obj.dashboardPreferences);
  return obj;
};

const getCookieOptions = (req) => {
  const isHttps =
    Boolean(req?.secure) ||
    Boolean(process.env.VERCEL) ||
    req?.headers?.["x-forwarded-proto"] === "https";
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
  };
};

// Helper: Send token in cookie and response (bearer fallback for the VPS API)
const sendTokenResponse = (user, res, req) => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not defined in .env");
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.cookie("token", token, {
      ...getCookieOptions(req),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res
      .status(200)
      .json({ success: true, token, user: formatUserResponse(user) });
  } catch (err) {
    console.error("JWT Token Error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to generate authentication token",
    });
  }
};

// REGISTER USER
export const registerUser = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = req.body?.password;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: "Please provide a valid email address" });
    }

    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const existing = await User.findOne({ email }).catch(() => null);
    if (existing) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const user = new User({
      name,
      email,
      password: hashedPassword,
      verificationToken: hashedToken,
    });
    await user.save();

    const verifyUrl = `${(
      process.env.CLIENT_URL || "http://localhost:5173"
    ).replace(/\/+$/, "")}/verify/${rawToken}`;

    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">Verify your email</div>
          <div style="padding:22px 20px;line-height:1.6">
            <h2 style="margin:0 0 8px;font-size:18px;color:#0a0a0a;">Hello ${name},</h2>
            <p>Thank you for registering with SMTPLite. Please confirm your email address to activate your account.</p>
            <p style="margin:18px 0">
              <a href="${verifyUrl}" style="background:#0a0a0a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block;font-weight:500">Confirm email</a>
            </p>
            <p style="font-size:13px;color:#525252">Or copy and paste this link: <span style="word-break:break-all">${verifyUrl}</span></p>
          </div>
        </div>
      </div>
    `;

    let sendResp;
    try {
      sendResp = await sendEmail(
        {
          to: email,
          subject: "Verify your SMTPLite account",
          html,
          type: "account-verification",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: true }
      );
    } catch (emailErr) {
      if (emailErr.response?.data?.code !== "EMAIL_DELIVERY_DISABLED") {
        throw emailErr;
      }
      return res.status(201).json({
        message:
          "Account created, but verification email delivery is disabled. Contact an administrator to activate the account.",
        code: "EMAIL_DELIVERY_DISABLED",
      });
    }

    const emailId = sendResp?.emailId || null;
    const status = sendResp?.status || "queued";

    if (!emailId) {
      return res
        .status(201)
        .json({ message: "User registered. Verification email queued." });
    }

    if (status === "sent") {
      return res.status(201).json({
        message: "User registered successfully. Verification email sent.",
        emailId,
      });
    }

    if (status === "failed") {
      return res.status(201).json({
        message: "User registered. Verification email failed to send.",
        emailId,
      });
    }

    return res.status(201).json({
      message: `User registered. Verification email status: ${status}.`,
      emailId,
    });
  } catch (err) {
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// VERIFY USER
export const verifyUser = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token) return res.status(400).json({ message: "Token is required" });

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({ verificationToken: hashedToken });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    if (user.isVerified) {
      return res.status(200).json({ message: "User is already verified" });
    }

    user.isVerified = true;
    user.verificationToken = null;
    await user.save();

    return res.json({ message: "Email verified successfully" });
  } catch (err) {
    console.error("Verification Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// LOGIN USER
export const loginUser = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = req.body?.password;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({ email })
      .select("+password")
      .catch(() => null);
    if (!user) {
      await recordLoginFailure(req).catch(() => {});
      writeSystemLog({
        level: "warn",
        category: "auth",
        message: "Login failed: unknown email",
        userEmail: email,
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
        requestId: req.requestId,
      }).catch(() => {});
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt
      .compare(password, user.password)
      .catch(() => false);
    if (!isMatch) {
      await recordLoginFailure(req).catch(() => {});
      writeSystemLog({
        level: "warn",
        category: "auth",
        message: "Login failed: invalid password",
        userId: String(user._id),
        userEmail: email,
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
        requestId: req.requestId,
      }).catch(() => {});
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (!user.isVerified) {
      return res
        .status(403)
        .json({ message: "Please verify your email first" });
    }

    user.lastLoginAt = new Date();
    user.lastLoginIp = req.ip;
    await user.save({ validateBeforeSave: false });

    writeSystemLog({
      level: "info",
      category: "auth",
      message: "Login succeeded",
      userId: String(user._id),
      userEmail: email,
      ip: req.ip,
      userAgent: req.headers["user-agent"] || "",
      requestId: req.requestId,
    }).catch(() => {});

    return sendTokenResponse(user, res, req);
  } catch (err) {
    console.error("Login Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// GET USER DETAILS
export const getUserDetails = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const user = await User.findById(req.user.id)
      .select("-password -verificationToken")
      .lean()
      .catch(() => null);

    if (!user) return res.status(404).json({ message: "User not found" });

    return sendWithEtag(req, res, formatUserResponse(user), {
      cacheControl: "no-store",
    });
  } catch (err) {
    console.error("Get User Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// UPDATE PROFILE (non-sensitive fields like name)
export const updateProfile = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    if (!name || name.length < 2) {
      return res.status(400).json({
        message: "Name must be at least 2 characters long",
      });
    }
    if (name.length > 80) {
      return res.status(400).json({
        message: "Name cannot exceed 80 characters",
      });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: "User not found" });
    }

    serverCache.invalidatePrefix("templates:");

    return res.json(formatUserResponse(updated));
  } catch (err) {
    console.error("Update Profile Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// REQUEST EMAIL CHANGE OTP
export const requestEmailChangeOtp = async (req, res) => {
  try {
    const newEmail = String(req.body?.newEmail || "").trim().toLowerCase();

    if (!EMAIL_PATTERN.test(newEmail)) {
      return res.status(400).json({ message: "Please provide a valid email address" });
    }

    if (newEmail === req.user.email.toLowerCase()) {
      return res.status(400).json({
        message: "New email address must differ from your current email",
      });
    }

    const existingUser = await User.findOne({ email: newEmail }).select("_id").lean();
    if (existingUser) {
      return res.status(409).json({
        message: "This email address is already registered to another account",
      });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingEmailOtpSentAt +pendingEmail +pendingEmailOtpHash"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.pendingEmailOtpSentAt) {
      const elapsed = Date.now() - new Date(user.pendingEmailOtpSentAt).getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${waitSec}s before requesting another verification code`,
        });
      }
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

    user.pendingEmail = newEmail;
    user.pendingEmailOtpHash = otpHash;
    user.pendingEmailOtpExpires = new Date(Date.now() + OTP_TTL_MS);
    user.pendingEmailOtpAttempts = 0;
    user.pendingEmailOtpSentAt = new Date();
    await user.save();

    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:560px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">Email Change Verification</div>
          <div style="padding:22px 20px;line-height:1.6">
            <p>Hello ${user.name},</p>
            <p>Use the verification code below to confirm changing your SMTPLite account email to <strong>${newEmail}</strong>:</p>
            <div style="margin:20px 0;padding:16px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;text-align:center;font-family:ui-monospace,monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:#0a0a0a;">
              ${otp}
            </div>
            <p style="font-size:13px;color:#525252">This code expires in 10 minutes. If you did not request this change, you can safely ignore this message.</p>
          </div>
        </div>
      </div>
    `;

    try {
      await sendEmail(
        {
          to: newEmail,
          subject: "Your SMTPLite email verification code",
          html,
          type: "email-change-otp",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: false }
      );
    } catch (emailErr) {
      console.error("Failed to dispatch OTP email:", emailErr.message);
      return res.status(502).json({
        message:
          emailErr.response?.data?.code === "EMAIL_DELIVERY_DISABLED"
            ? "Email delivery is disabled by an administrator."
            : "Unable to send verification email. Please try again shortly.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Verification code sent to ${newEmail}`,
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (err) {
    console.error("Request Email OTP Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// VERIFY EMAIL CHANGE OTP
export const verifyEmailChangeOtp = async (req, res) => {
  try {
    const otp = String(req.body?.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Enter a valid 6-digit verification code" });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingEmail +pendingEmailOtpHash +pendingEmailOtpExpires +pendingEmailOtpAttempts +pendingEmailOtpSentAt"
    );

    if (!user || !user.pendingEmail || !user.pendingEmailOtpHash) {
      return res.status(400).json({
        message: "No pending email verification found. Please request a new code.",
      });
    }

    if (!user.pendingEmailOtpExpires || user.pendingEmailOtpExpires.getTime() <= Date.now()) {
      user.pendingEmail = null;
      user.pendingEmailOtpHash = null;
      user.pendingEmailOtpExpires = null;
      user.pendingEmailOtpAttempts = 0;
      await user.save();
      return res.status(400).json({
        message: "Verification code has expired. Please request a new code.",
      });
    }

    if (user.pendingEmailOtpAttempts >= OTP_MAX_ATTEMPTS) {
      user.pendingEmail = null;
      user.pendingEmailOtpHash = null;
      user.pendingEmailOtpExpires = null;
      user.pendingEmailOtpAttempts = 0;
      await user.save();
      return res.status(429).json({
        message: "Too many invalid attempts. Please request a new verification code.",
      });
    }

    const incomingHash = crypto.createHash("sha256").update(otp).digest("hex");
    const isValid = crypto.timingSafeEqual(
      Buffer.from(incomingHash, "hex"),
      Buffer.from(user.pendingEmailOtpHash, "hex")
    );

    if (!isValid) {
      user.pendingEmailOtpAttempts += 1;
      await user.save();
      const remaining = Math.max(OTP_MAX_ATTEMPTS - user.pendingEmailOtpAttempts, 0);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Invalid verification code. ${remaining} attempt(s) remaining.`
            : "Maximum attempts reached. Please request a new code.",
      });
    }

    const conflict = await User.findOne({
      email: user.pendingEmail,
      _id: { $ne: user._id },
    })
      .select("_id")
      .lean();

    if (conflict) {
      return res.status(409).json({
        message: "Email address is already in use by another account",
      });
    }

    const oldEmail = user.email;
    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.pendingEmailOtpHash = null;
    user.pendingEmailOtpExpires = null;
    user.pendingEmailOtpAttempts = 0;
    user.pendingEmailOtpSentAt = null;
    await user.save();

    serverCache.invalidatePrefix("templates:");

    try {
      await sendEmail(
        {
          to: oldEmail,
          subject: "Your SMTPLite email address was changed",
          html: `<p>Hello ${escapeHtml(user.name)},</p><p>Your SMTPLite account email was updated from <strong>${escapeHtml(oldEmail)}</strong> to <strong>${escapeHtml(user.email)}</strong>.</p>`,
          type: "email-changed-notice",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: false }
      );
    } catch {
      // Best-effort security notification
    }

    return res.json({
      success: true,
      message: "Email address verified and updated",
      user: formatUserResponse(user),
    });
  } catch (err) {
    console.error("Verify Email OTP Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// LOGOUT USER
export const logoutUser = (req, res) => {
  res.clearCookie("token", getCookieOptions(req));
  res.clearCookie("console_token", { ...getCookieOptions(req), path: "/" });

  return res.status(200).json({ message: "Logged out successfully" });
};

// FORGOT PASSWORD
export const forgotPassword = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email }).catch(() => null);
    if (!user) {
      return res.status(200).json({
        message: "If an account exists, a password reset email will be sent.",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    const resetUrl = `${(
      process.env.CLIENT_URL || "http://localhost:5173"
    ).replace(/\/+$/, "")}/reset-password/${rawToken}`;

    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">Reset your password</div>
          <div style="padding:22px 20px;line-height:1.6">
            <h2 style="margin:0 0 8px;font-size:18px;color:#0a0a0a;">Hello ${user.name},</h2>
            <p>You requested to reset your SMTPLite password. Click below to choose a new password.</p>
            <p style="margin:18px 0">
              <a href="${resetUrl}" style="background:#0a0a0a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block;font-weight:500">Reset password</a>
            </p>
            <p style="font-size:13px;color:#525252">This link expires in 1 hour.</p>
          </div>
        </div>
      </div>
    `;

    let sendResp;
    try {
      sendResp = await sendEmail(
        {
          to: email,
          subject: "Reset your SMTPLite password",
          html,
          type: "password-reset",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: true }
      );
    } catch (emailErr) {
      if (emailErr.response?.data?.code !== "EMAIL_DELIVERY_DISABLED") {
        throw emailErr;
      }
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(200).json({
        message: "If an account exists, a password reset email will be sent.",
      });
    }

    const emailId = sendResp?.emailId || null;
    const status = sendResp?.status || "queued";

    if (!emailId) {
      return res
        .status(200)
        .json({ message: "If an account exists, a password reset email will be sent." });
    }

    if (status === "sent") {
      return res.status(200).json({
        message: "Password reset email sent successfully.",
        emailId,
      });
    }

    if (status === "suppressed") {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(200).json({
        message: "If an account exists, a password reset email will be sent.",
      });
    }

    return res.status(200).json({
      message: `Password reset email status: ${status}.`,
      emailId,
    });
  } catch (err) {
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// VERIFY RESET TOKEN
export const verifyResetToken = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token) return res.status(400).json({ message: "Token is required" });

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    return res.json({ message: "Token is valid", email: user.email });
  } catch (err) {
    console.error("Verify Reset Token Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

// RESET PASSWORD
export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!token) return res.status(400).json({ message: "Token is required" });
    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    }).select("+password");

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    user.password = hashedPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    return res.json({ message: "Password reset successfully" });
  } catch (err) {
    console.error("Reset Password Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};
