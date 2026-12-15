import AppCredential from "../models/AppCredential.js";
import ApiKey from "../models/ApiKey.js";
import { encrypt, decrypt } from "../utils/encryption.util.js";
import { sendEmail } from "../utils/email.util.js";
import { serverCache, sendWithEtag } from "../utils/cache.js";

const APP_PASSWORD_PATTERN = /^[a-z]{4}\s[a-z]{4}\s[a-z]{4}\s[a-z]{4}$/;
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

function normalizeAppPassword(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export const createAppCredentials = async (req, res) => {
  try {
    const appName = String(req.body?.appName || "").trim();
    const appUserEmail = String(req.body?.appUserEmail || "").trim().toLowerCase();
    const appPassword = normalizeAppPassword(req.body?.appPassword);

    if (!appName || !appPassword || !appUserEmail) {
      return res.status(400).json({
        message: "All fields (appName, appPassword, appUserEmail) are required",
      });
    }

    if (!EMAIL_PATTERN.test(appUserEmail)) {
      return res.status(400).json({
        message: "Please provide a valid email address",
      });
    }

    if (!APP_PASSWORD_PATTERN.test(appPassword)) {
      return res.status(400).json({
        message:
          "Invalid appPassword format. It must look like: 'abcd efgh ijkl mnop' (4 groups of 4 lowercase letters separated by spaces).",
      });
    }

    const encryptedPassword = encrypt(appPassword);

    const appCredentials = await AppCredential.create({
      createdBy: req.user._id,
      appName,
      appPassword: encryptedPassword,
      appUserEmail,
    });

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#0a0a0a;color:#ffffff;padding:16px 20px;font-weight:600">SMTP App Credential Added</div>
          <div style="padding:22px 20px;line-height:1.6">
            <p>Your app credentials have been created for <strong>${appName}</strong>.</p>
            <p><strong>Sender Email:</strong> ${appUserEmail}</p>
            <p>You can bind this identity to API keys at <a href="${clientUrl}/apikeys">${clientUrl}/apikeys</a>.</p>
          </div>
        </div>
      </div>
    `;

    let emailResult = { emailId: null, status: "pending" };
    try {
      emailResult = await sendEmail(
        {
          to: appUserEmail,
          subject: `App credentials created for ${appName}`,
          html,
          type: "app-credentials-created",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: false }
      );
    } catch (emailErr) {
      console.error("App credential creation email notice:", emailErr.message);
      emailResult = {
        emailId: null,
        status:
          emailErr.response?.data?.code === "EMAIL_DELIVERY_DISABLED"
            ? "suppressed"
            : "failed",
      };
    }

    return res.status(201).json({
      message: "App credentials created successfully",
      data: {
        _id: appCredentials._id,
        appName: appCredentials.appName,
        appUserEmail: appCredentials.appUserEmail,
        createdAt: appCredentials.createdAt,
        updatedAt: appCredentials.updatedAt,
      },
      email: emailResult,
    });
  } catch (error) {
    console.error("Create App Credentials Error:", error);
    return res.status(500).json({ message: "Server error: " + error.message });
  }
};

export const listAppCredentials = async (req, res) => {
  try {
    const credentials = await AppCredential.find({
      createdBy: req.user._id,
    })
      .select("_id appName appUserEmail createdAt updatedAt")
      .sort({ createdAt: -1 })
      .lean();

    return sendWithEtag(
      req,
      res,
      { credentials },
      { cacheControl: "private, no-cache, must-revalidate" }
    );
  } catch (error) {
    console.error("List App Credentials Error:", error);
    return res.status(500).json({ message: "Server error: " + error.message });
  }
};

export const updateAppCredentials = async (req, res) => {
  try {
    const { id } = req.params;
    const appName = req.body?.appName !== undefined ? String(req.body.appName).trim() : undefined;
    const appUserEmail =
      req.body?.appUserEmail !== undefined
        ? String(req.body.appUserEmail).trim().toLowerCase()
        : undefined;
    const rawPassword = req.body?.appPassword;

    const existing = await AppCredential.findOne({
      _id: id,
      createdBy: req.user._id,
    });

    if (!existing) {
      return res.status(404).json({
        message: "App Credentials not found or not owned by you.",
      });
    }

    if (appName !== undefined) {
      if (!appName) {
        return res.status(400).json({ message: "App name cannot be empty" });
      }
      existing.appName = appName;
    }

    if (appUserEmail !== undefined) {
      if (!EMAIL_PATTERN.test(appUserEmail)) {
        return res.status(400).json({ message: "Please provide a valid email address" });
      }
      existing.appUserEmail = appUserEmail;
    }

    if (rawPassword !== undefined && String(rawPassword).trim() !== "") {
      const normalizedPass = normalizeAppPassword(rawPassword);
      if (!APP_PASSWORD_PATTERN.test(normalizedPass)) {
        return res.status(400).json({
          message:
            "Invalid appPassword format. It must look like: 'abcd efgh ijkl mnop' (4 groups of 4 lowercase letters separated by spaces).",
        });
      }
      existing.appPassword = encrypt(normalizedPass);
    }

    await existing.save();
    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.status(200).json({
      message: "App credentials updated successfully",
      data: {
        _id: existing._id,
        appName: existing.appName,
        appUserEmail: existing.appUserEmail,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      },
    });
  } catch (error) {
    console.error("Update App Credentials Error:", error);
    return res.status(500).json({ message: "Server error: " + error.message });
  }
};

export const deleteAppCredentials = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedCredential = await AppCredential.findOneAndDelete({
      _id: id,
      createdBy: req.user._id,
    });

    if (!deletedCredential) {
      return res.status(404).json({
        message: "App Credentials not found or not owned by you.",
      });
    }

    const deletedKeys = await ApiKey.deleteMany({
      user: req.user._id,
      appCredential: id,
    });

    const remainingCredentials = await AppCredential.countDocuments({
      createdBy: req.user._id,
    });
    if (remainingCredentials === 0) {
      await ApiKey.deleteMany({ user: req.user._id });
    }

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    const html = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#fafafa;padding:24px;color:#111;">
        <div style="max-width:600px;margin:auto;background:#ffffff;border:1px solid #eaeaea;border-radius:10px;overflow:hidden">
          <div style="background:#7f1d1d;color:#ffffff;padding:16px 20px;font-weight:600">App Credentials Deleted</div>
          <div style="padding:22px 20px;line-height:1.6">
            <p>Your app credentials for <strong>${deletedCredential.appName}</strong> (${deletedCredential.appUserEmail}) have been deleted.</p>
            <p>${deletedKeys.deletedCount || 0} associated API key(s) were removed.</p>
          </div>
        </div>
      </div>
    `;

    let emailResult = { emailId: null, status: "pending" };
    try {
      emailResult = await sendEmail(
        {
          to: deletedCredential.appUserEmail,
          subject: `App credentials deleted for ${deletedCredential.appName}`,
          html,
          type: "app-credentials-deleted",
          from: process.env.SMTPLITE_RELAY_USER || undefined,
        },
        { waitForStatus: false }
      );
    } catch (emailErr) {
      console.error("App credentials deletion email notice:", emailErr.message);
      emailResult = {
        emailId: null,
        status:
          emailErr.response?.data?.code === "EMAIL_DELIVERY_DISABLED"
            ? "suppressed"
            : "failed",
      };
    }

    return res.status(200).json({
      message: "App Credentials and associated API keys deleted successfully.",
      deletedKeysCount: deletedKeys.deletedCount || 0,
      email: emailResult,
    });
  } catch (error) {
    console.error("Delete App Credentials Error:", error);
    return res.status(500).json({ message: "Server error: " + error.message });
  }
};

export const viewDecryptedAppCredential = async (req, res) => {
  try {
    const { id } = req.params;

    const appCredential = await AppCredential.findById(id).select(
      "+appPassword createdBy appName appUserEmail createdAt updatedAt"
    );

    if (!appCredential) {
      return res.status(404).json({ message: "App credentials not found" });
    }

    if (appCredential.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Access denied. You are not the owner of this credential.",
      });
    }

    let decryptedPassword;
    try {
      decryptedPassword = decrypt(appCredential.appPassword);
    } catch (err) {
      console.error("Decryption error:", err);
      return res.status(500).json({ message: "Failed to decrypt app password" });
    }

    return res.status(200).json({
      _id: appCredential._id,
      appName: appCredential.appName,
      appUserEmail: appCredential.appUserEmail,
      decryptedAppPassword: decryptedPassword,
      createdAt: appCredential.createdAt,
      updatedAt: appCredential.updatedAt,
    });
  } catch (error) {
    console.error("View Decrypted Credential Error:", error);
    return res.status(500).json({ message: "Server error: " + error.message });
  }
};
