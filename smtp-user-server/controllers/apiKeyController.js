import ApiKey from "../models/ApiKey.js";
import AppCredential from "../models/AppCredential.js";
import { serverCache, sendWithEtag } from "../utils/cache.js";

export const createApiKey = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const { appCredentialId } = req.body || {};

    if (!name) {
      return res.status(400).json({ message: "API key name is required." });
    }

    let targetCredential = null;

    if (appCredentialId) {
      targetCredential = await AppCredential.findOne({
        _id: appCredentialId,
        createdBy: req.user._id,
      }).select("_id appName appUserEmail");

      if (!targetCredential) {
        return res.status(403).json({
          message: "Selected App Credential does not exist or does not belong to you.",
        });
      }
    } else {
      const userCredentials = await AppCredential.find({
        createdBy: req.user._id,
      })
        .select("_id appName appUserEmail")
        .sort({ createdAt: 1 })
        .limit(2);

      if (userCredentials.length === 0) {
        return res.status(403).json({
          message: "You must set up App Credentials before creating an API Key.",
        });
      }

      if (userCredentials.length > 1) {
        return res.status(400).json({
          message: "Please select which App Credential this API key should use.",
        });
      }

      targetCredential = userCredentials[0];
    }

    const key = ApiKey.generateKey();
    const apiKey = new ApiKey({
      user: req.user._id,
      appCredential: targetCredential._id,
      key,
      name,
      active: true,
    });

    await apiKey.save();
    await apiKey.populate("appCredential", "_id appName appUserEmail");

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.status(201).json({
      message: "API Key created successfully.",
      apiKey,
    });
  } catch (err) {
    console.error("Create API Key Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

export const listApiKeys = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const apiKeys = await ApiKey.find({ user: req.user._id })
      .populate("appCredential", "_id appName appUserEmail")
      .sort({ createdAt: -1 })
      .lean();

    return sendWithEtag(req, res, apiKeys, {
      cacheControl: "private, max-age=15, stale-while-revalidate=45",
    });
  } catch (err) {
    console.error("List API Keys Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

export const updateApiKey = async (req, res) => {
  try {
    const { id } = req.params;
    const name = req.body?.name !== undefined ? String(req.body.name).trim() : undefined;
    const { appCredentialId } = req.body || {};

    const apiKey = await ApiKey.findOne({ _id: id, user: req.user._id });
    if (!apiKey) {
      return res.status(404).json({ message: "API Key not found or not yours" });
    }

    if (name !== undefined) {
      if (!name) {
        return res.status(400).json({ message: "API key name cannot be empty" });
      }
      apiKey.name = name;
    }

    if (appCredentialId !== undefined) {
      if (!appCredentialId) {
        return res.status(400).json({ message: "App Credential selection is required" });
      }
      const cred = await AppCredential.findOne({
        _id: appCredentialId,
        createdBy: req.user._id,
      }).select("_id appName appUserEmail");

      if (!cred) {
        return res.status(403).json({
          message: "Selected App Credential does not exist or does not belong to you.",
        });
      }
      apiKey.appCredential = cred._id;
    }

    await apiKey.save();
    await apiKey.populate("appCredential", "_id appName appUserEmail");

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.json({
      message: "API Key updated successfully.",
      apiKey,
    });
  } catch (err) {
    console.error("Update API Key Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

export const deleteApiKey = async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const apiKey = await ApiKey.findOneAndDelete({
      _id: id,
      user: req.user._id,
    }).catch(() => null);

    if (!apiKey) {
      return res.status(404).json({ message: "API Key not found or not yours" });
    }

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);
    return res.json({ message: "API Key deleted successfully" });
  } catch (err) {
    console.error("Delete API Key Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

export const toggleApiKeyStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const apiKey = await ApiKey.findOne({ _id: id, user: req.user._id });
    if (!apiKey) {
      return res.status(404).json({ message: "API Key not found or not yours" });
    }

    apiKey.active = !apiKey.active;
    await apiKey.save();
    await apiKey.populate("appCredential", "_id appName appUserEmail");

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.json({
      message: `API Key ${apiKey.active ? "activated" : "deactivated"} successfully`,
      apiKey,
    });
  } catch (err) {
    console.error("Toggle API Key Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};
