import mongoose from "mongoose";
import Email from "../models/Email.js";
import ApiKey from "../models/ApiKey.js";
import AppCredential from "../models/AppCredential.js";
import EmailTemplate from "../models/EmailTemplate.js";
import User from "../models/User.js";
import { serverCache, sendWithEtag } from "../utils/cache.js";
import {
  mergeDashboardPreferences,
  sanitizeDashboardPreferencesInput,
} from "../utils/dashboardWidgets.js";

const RANGE_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

function buildZeroFilledSeries(days, rawRows) {
  const rowMap = new Map(rawRows.map((r) => [r._id, r]));
  const series = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const match = rowMap.get(iso);
    series.push({
      date: iso,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      total: match?.total || 0,
      sent: match?.sent || 0,
      failed: match?.failed || 0,
      pending: match?.pending || 0,
    });
  }

  return series;
}

export const getUserDashboard = async (req, res) => {
  try {
    const userObjectId = new mongoose.Types.ObjectId(req.user._id);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const status = String(req.query.status || "all");
    const range = RANGE_DAYS[req.query.range] ? req.query.range : "30d";
    const search = String(req.query.search || "").trim();
    const apiKeyId = String(req.query.apiKeyId || "all").trim();
    const days = RANGE_DAYS[range];

    let selectedKeyDoc = null;
    if (apiKeyId && apiKeyId !== "all") {
      if (!mongoose.Types.ObjectId.isValid(apiKeyId)) {
        return res.status(400).json({ message: "Invalid API key filter" });
      }
      selectedKeyDoc = await ApiKey.findOne({
        _id: apiKeyId,
        user: userObjectId,
      })
        .select("_id name active appCredential")
        .lean();
      if (!selectedKeyDoc) {
        return res.status(403).json({ message: "API key not found or not owned by user" });
      }
    }

    const cacheKey = `dashboard:${req.user._id}:${apiKeyId}:${range}:${status}:${page}:${limit}:${search}`;
    const cached = serverCache.get(cacheKey);
    if (cached) {
      return sendWithEtag(req, res, cached.value, {
        cacheControl: "private, no-cache, must-revalidate",
        etag: cached.etag,
      });
    }

    const rangeStart = new Date();
    rangeStart.setUTCHours(0, 0, 0, 0);
    rangeStart.setUTCDate(rangeStart.getUTCDate() - (days - 1));

    const baseEmailMatch = { user: userObjectId };
    if (selectedKeyDoc) {
      baseEmailMatch["meta.apiKeyId"] = selectedKeyDoc._id.toString();
    }

    const logFilter = { ...baseEmailMatch };
    if (status && status !== "all") logFilter.status = status;
    if (search) {
      logFilter.$or = [
        { to: { $regex: search, $options: "i" } },
        { subject: { $regex: search, $options: "i" } },
        { from: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [
      facetResult,
      lastSent,
      userKeys,
      userCredentials,
      userTemplatesCount,
      recentEmails,
      totalFiltered,
    ] = await Promise.all([
      Email.aggregate([
        { $match: baseEmailMatch },
        {
          $facet: {
            statusCounts: [
              {
                $group: {
                  _id: "$status",
                  count: { $sum: 1 },
                  totalAttempts: { $sum: { $ifNull: ["$attempts", 0] } },
                },
              },
            ],
            timeSeries: [
              { $match: { createdAt: { $gte: rangeStart } } },
              {
                $group: {
                  _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                  total: { $sum: 1 },
                  sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
                  failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                  pending: {
                    $sum: {
                      $cond: [{ $in: ["$status", ["pending", "sending"]] }, 1, 0],
                    },
                  },
                },
              },
              { $sort: { _id: 1 } },
            ],
            byApiKey: [
              { $match: { "meta.apiKeyId": { $exists: true, $ne: null } } },
              {
                $group: {
                  _id: "$meta.apiKeyId",
                  name: { $first: "$meta.apiKeyName" },
                  total: { $sum: 1 },
                  sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
                  failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                  lastUsedAt: { $max: "$createdAt" },
                },
              },
              { $sort: { total: -1 } },
            ],
            byCredential: [
              {
                $addFields: {
                  resolvedCredentialId: {
                    $ifNull: [
                      { $toString: "$appCredential" },
                      { $ifNull: ["$meta.appCredentialId", "$from"] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: "$resolvedCredentialId",
                  email: { $first: "$from" },
                  total: { $sum: 1 },
                  sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
                  failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                  pending: {
                    $sum: {
                      $cond: [{ $in: ["$status", ["pending", "sending"]] }, 1, 0],
                    },
                  },
                },
              },
              { $sort: { total: -1 } },
            ],
            byTemplate: [
              { $match: { "meta.templateId": { $exists: true, $ne: null } } },
              {
                $group: {
                  _id: "$meta.templateId",
                  subject: { $first: "$subject" },
                  total: { $sum: 1 },
                  sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
                  failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                },
              },
              { $sort: { total: -1 } },
              { $limit: 6 },
            ],
            recentActivity: [
              { $sort: { updatedAt: -1 } },
              { $limit: 8 },
              {
                $project: {
                  _id: 1,
                  to: 1,
                  from: 1,
                  subject: 1,
                  status: 1,
                  lastError: 1,
                  attempts: 1,
                  createdAt: 1,
                  updatedAt: 1,
                },
              },
            ],
          },
        },
      ]),
      Email.findOne({ ...baseEmailMatch, status: "sent" })
        .sort({ createdAt: -1 })
        .select("createdAt subject to from")
        .lean(),
      ApiKey.find({ user: userObjectId })
        .populate("appCredential", "_id appName appUserEmail")
        .select("name active usageCount lastUsedAt createdAt appCredential")
        .lean(),
      AppCredential.find({ createdBy: userObjectId })
        .select("_id appName appUserEmail createdAt")
        .lean(),
      EmailTemplate.countDocuments({ owner: userObjectId }),
      Email.find(logFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select(
          "_id from to subject status attempts lastError nextAttemptAt createdAt updatedAt meta events appCredential"
        )
        .lean(),
      Email.countDocuments(logFilter),
    ]);

    const facets = facetResult?.[0] || {};
    const statusCounts = facets.statusCounts || [];

    const scopedKeys = selectedKeyDoc
      ? userKeys.filter((k) => k._id.toString() === selectedKeyDoc._id.toString())
      : userKeys;

    const availableApiKeys = userKeys.map((key) => ({
      _id: key._id,
      name: key.name,
      active: key.active,
      appCredential: key.appCredential || null,
    }));

    const summary = {
      totalEmails: 0,
      sentEmails: 0,
      failedEmails: 0,
      pendingEmails: 0,
      sendingEmails: 0,
      totalAttempts: 0,
      successRate: 0,
      failureRate: 0,
      avgAttempts: 0,
      lastSent: lastSent || null,
      totalApiKeys: scopedKeys.length,
      activeApiKeys: scopedKeys.filter((k) => k.active).length,
      totalCredentials: userCredentials.length,
      totalTemplates: userTemplatesCount,
    };

    for (const item of statusCounts) {
      summary.totalEmails += item.count;
      summary.totalAttempts += item.totalAttempts || 0;
      if (item._id === "sent") summary.sentEmails = item.count;
      if (item._id === "failed") summary.failedEmails = item.count;
      if (item._id === "pending") summary.pendingEmails += item.count;
      if (item._id === "sending") {
        summary.sendingEmails = item.count;
        summary.pendingEmails += item.count;
      }
    }

    const completed = summary.sentEmails + summary.failedEmails;
    if (completed > 0) {
      summary.successRate = Number(((summary.sentEmails / completed) * 100).toFixed(1));
      summary.failureRate = Number(((summary.failedEmails / completed) * 100).toFixed(1));
    }
    if (summary.totalEmails > 0) {
      summary.avgAttempts = Number((summary.totalAttempts / summary.totalEmails).toFixed(2));
    }

    const keyUsageMap = new Map(
      (facets.byApiKey || []).map((row) => [String(row._id), row])
    );

    const apiKeyUsage = scopedKeys.map((key) => {
      const usage = keyUsageMap.get(key._id.toString());
      return {
        _id: key._id,
        name: key.name,
        active: key.active,
        appCredential: key.appCredential || null,
        usageCount: usage?.total ?? (selectedKeyDoc ? 0 : key.usageCount ?? 0),
        sentCount: usage?.sent || 0,
        failedCount: usage?.failed || 0,
        lastUsedAt: usage?.lastUsedAt || key.lastUsedAt,
        createdAt: key.createdAt,
      };
    });

    const credAggList = facets.byCredential || [];
    const scopedCredentials = selectedKeyDoc
      ? userCredentials.filter((cred) => {
          const idStr = cred._id.toString();
          if (selectedKeyDoc.appCredential?.toString() === idStr) return true;
          return credAggList.some(
            (r) => r._id === idStr || r.email?.toLowerCase() === cred.appUserEmail?.toLowerCase()
          );
        })
      : userCredentials;

    if (selectedKeyDoc) {
      summary.totalCredentials = scopedCredentials.length;
    }

    const credentialUsage = scopedCredentials.map((cred) => {
      const idStr = cred._id.toString();
      const matched = credAggList.filter(
        (r) => r._id === idStr || r.email?.toLowerCase() === cred.appUserEmail?.toLowerCase()
      );
      const totals = matched.reduce(
        (acc, cur) => ({
          total: acc.total + (cur.total || 0),
          sent: acc.sent + (cur.sent || 0),
          failed: acc.failed + (cur.failed || 0),
          pending: acc.pending + (cur.pending || 0),
        }),
        { total: 0, sent: 0, failed: 0, pending: 0 }
      );
      const keyCount = scopedKeys.filter(
        (k) => k.appCredential?._id?.toString() === idStr
      ).length;
      return {
        _id: cred._id,
        appName: cred.appName,
        appUserEmail: cred.appUserEmail,
        keyCount,
        ...totals,
      };
    });

    const templateIds = (facets.byTemplate || []).map((t) => t._id);
    const tplDocs = templateIds.length
      ? await EmailTemplate.find({ templateId: { $in: templateIds } })
          .select("templateId subject type")
          .lean()
      : [];
    const tplMap = new Map(tplDocs.map((t) => [t.templateId, t]));

    const templateUsage = (facets.byTemplate || []).map((row) => {
      const tpl = tplMap.get(row._id);
      return {
        templateId: row._id,
        subject: tpl?.subject || row.subject || "Untitled template",
        type: tpl?.type || "custom",
        total: row.total,
        sent: row.sent,
        failed: row.failed,
      };
    });

    const timeSeries = buildZeroFilledSeries(days, facets.timeSeries || []);
    const totalPages = Math.max(Math.ceil(totalFiltered / limit), 1);

    const payload = {
      range,
      selectedApiKeyId: selectedKeyDoc ? selectedKeyDoc._id.toString() : "all",
      availableApiKeys,
      summary,
      timeSeries,
      apiKeyUsage,
      credentialUsage,
      templateUsage,
      recentActivity: facets.recentActivity || [],
      recentEmails,
      pagination: {
        page,
        limit,
        totalFiltered,
        totalPages,
      },
      preferences: mergeDashboardPreferences(req.user.dashboardPreferences),
    };

    const entry = serverCache.set(cacheKey, payload, 15000);
    return sendWithEtag(req, res, payload, {
      cacheControl: "private, no-cache, must-revalidate",
      etag: entry.etag,
    });
  } catch (err) {
    console.error("Dashboard Error:", err);
    return res.status(500).json({ message: "Server error: " + err.message });
  }
};

export const getDashboardPreferences = async (req, res) => {
  try {
    const preferences = mergeDashboardPreferences(req.user.dashboardPreferences);
    return res.json({ preferences });
  } catch (err) {
    return res.status(500).json({ message: "Failed to load preferences: " + err.message });
  }
};

export const updateDashboardPreferences = async (req, res) => {
  try {
    const preferences = sanitizeDashboardPreferencesInput(req.body);
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { dashboardPreferences: preferences } },
      { new: true }
    )
      .select("dashboardPreferences")
      .lean();

    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.json({
      message: "Dashboard preferences saved",
      preferences: mergeDashboardPreferences(updatedUser?.dashboardPreferences),
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to update preferences: " + err.message });
  }
};
