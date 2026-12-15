import ApiKey from "../models/ApiKey.js";
import AppCredential from "../models/AppCredential.js";
import { recordAuthFailure } from "../security/abuseEngine.js";

export const apiKeyAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers["x-api-key"] || req.query?.apiKey;
    if (!apiKey) {
      await recordAuthFailure(req);
      return res.status(401).json({ error: "API key missing" });
    }

    const key = await ApiKey.findOne({ key: apiKey, active: true })
      .populate("user")
      .populate("appCredential");

    if (!key || !key.user) {
      await recordAuthFailure(req);
      return res.status(403).json({ error: "Invalid or inactive API key" });
    }

    let boundCred = key.appCredential || null;

    if (boundCred && boundCred.createdBy?.toString() !== key.user._id.toString()) {
      return res.status(403).json({ error: "API key credential ownership mismatch" });
    }

    if (!boundCred) {
      boundCred = await AppCredential.findOne({ createdBy: key.user._id }).sort({ createdAt: 1 });
    }

    req.apiUser = key.user;
    req.apiKey = key;
    req.appCredential = boundCred || null;
    req.fromEmail = boundCred?.appUserEmail || key.user.email;
    req.fromUserId = key.user._id;

    ApiKey.updateOne(
      { _id: key._id },
      { $inc: { usageCount: 1 }, $set: { lastUsedAt: new Date() } }
    ).catch(() => {});

    next();
  } catch (err) {
    console.error("API Key Auth Error:", err);
    res.status(500).json({ error: "Server error" });
  }
};
