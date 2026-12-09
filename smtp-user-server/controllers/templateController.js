import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import EmailTemplate from "../models/EmailTemplate.js";
import { serverCache, sendWithEtag } from "../utils/cache.js";

function extractUserIdFromCookie(req) {
  try {
    const token = req.cookies?.token;
    if (!token || !process.env.JWT_SECRET) return null;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded?.id ? String(decoded.id) : null;
  } catch {
    return null;
  }
}

export const getMyEmailTemplates = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user._id);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 50);
    const skip = (page - 1) * limit;

    const { type, search, visibility, status } = req.query;

    const query = { owner: userId };
    if (type && type !== "all") query.type = type;
    if (visibility && visibility !== "all") query.visibility = visibility;
    if (status && status !== "all") query.status = status;
    if (search && String(search).trim()) {
      query.subject = { $regex: String(search).trim(), $options: "i" };
    }

    const [templates, total] = await Promise.all([
      EmailTemplate.find(query)
        .populate("owner", "_id name email profilePic")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      EmailTemplate.countDocuments(query),
    ]);

    const totalPages = Math.max(Math.ceil(total / limit), 1);

    return sendWithEtag(
      req,
      res,
      {
        templates,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page * limit < total,
          hasPrevPage: page > 1,
        },
      },
      { cacheControl: "private, max-age=15, stale-while-revalidate=30" }
    );
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch user templates",
      error: err.message,
    });
  }
};

export const getPublicEmailTemplates = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 9, 1), 50);
    const skip = (page - 1) * limit;

    const { type = "", search = "" } = req.query;
    const trimmedSearch = String(search || "").trim();
    const trimmedType = String(type || "").trim();

    const cacheKey = `templates:public:${page}:${limit}:${trimmedType}:${trimmedSearch}`;
    let baseEntry = serverCache.get(cacheKey);
    let baseData = baseEntry?.value;

    if (!baseData) {
      const query = {
        visibility: "public",
        status: "active",
      };
      if (trimmedType && trimmedType !== "all") query.type = trimmedType;
      if (trimmedSearch) {
        query.subject = { $regex: trimmedSearch, $options: "i" };
      }

      const [templates, total] = await Promise.all([
        EmailTemplate.find(query)
          .populate("owner", "_id name email profilePic")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        EmailTemplate.countDocuments(query),
      ]);

      const totalPages = Math.max(Math.ceil(total / limit), 1);

      baseData = {
        templates,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page * limit < total,
          hasPrevPage: page > 1,
        },
      };

      baseEntry = serverCache.set(cacheKey, baseData, 30000);
    }

    const viewerId = extractUserIdFromCookie(req);
    if (!viewerId) {
      return sendWithEtag(req, res, baseData, {
        cacheControl: "public, max-age=30, stale-while-revalidate=60",
        etag: baseEntry.etag,
      });
    }

    const templateIds = baseData.templates.map((t) => t._id);
    const savedDocs = await EmailTemplate.find({
      owner: viewerId,
      copiedFrom: { $in: templateIds },
    })
      .select("copiedFrom _id templateId")
      .lean();

    const savedMap = new Map(
      savedDocs.map((doc) => [doc.copiedFrom.toString(), doc])
    );

    const enrichedTemplates = baseData.templates.map((t) => {
      const savedCopy = savedMap.get(t._id.toString());
      return {
        ...t,
        isSavedByMe: Boolean(savedCopy),
        savedCopyId: savedCopy?._id || null,
        savedTemplateId: savedCopy?.templateId || null,
      };
    });

    return sendWithEtag(
      req,
      res,
      {
        templates: enrichedTemplates,
        pagination: baseData.pagination,
      },
      { cacheControl: "private, max-age=10, stale-while-revalidate=20" }
    );
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch public templates",
      error: err.message,
    });
  }
};

export const createEmailTemplate = async (req, res) => {
  try {
    const {
      subject,
      html,
      type = "custom",
      visibility = "private",
      status = "active",
    } = req.body;

    if (!subject?.trim() || !html?.trim()) {
      return res.status(400).json({
        message: "Subject and HTML are required",
      });
    }

    const template = await EmailTemplate.create({
      owner: req.user._id,
      subject: subject.trim(),
      html,
      visibility,
      status,
      type,
    });

    await template.populate("owner", "_id name email profilePic");
    serverCache.invalidatePrefix("templates:");
    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.status(201).json({
      success: true,
      message: "Email template created successfully",
      template,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: "Template already exists",
      });
    }

    return res.status(500).json({
      message: "Failed to create email template",
      error: err.message,
    });
  }
};

export const saveEmailTemplateCopy = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid template ID" });
    }

    const source = await EmailTemplate.findById(id).lean();
    if (!source || (source.visibility !== "public" && source.owner.toString() !== req.user._id.toString())) {
      return res.status(404).json({ message: "Template not found or not available" });
    }

    if (source.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({
        message: "You already own this template",
      });
    }

    const existingCopy = await EmailTemplate.findOne({
      owner: req.user._id,
      copiedFrom: source._id,
    })
      .populate("owner", "_id name email profilePic")
      .lean();

    if (existingCopy) {
      return res.status(409).json({
        message: "Template is already saved in My Templates",
        template: existingCopy,
      });
    }

    const copy = await EmailTemplate.create({
      owner: req.user._id,
      copiedFrom: source._id,
      templateId: uuidv4(),
      subject: source.subject,
      html: source.html,
      type: source.type || "custom",
      visibility: "private",
      status: "active",
    });

    await copy.populate("owner", "_id name email profilePic");

    serverCache.invalidatePrefix("templates:");
    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.status(201).json({
      success: true,
      message: "Saved to My Templates",
      template: copy,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: "Template is already saved in My Templates",
      });
    }
    return res.status(500).json({
      message: "Failed to save template copy",
      error: err.message,
    });
  }
};

export const updateEmailTemplate = async (req, res) => {
  try {
    const { id } = req.params;
    const { subject, html, type, visibility, status } = req.body;
    if (!subject?.trim() || !html?.trim()) {
      return res.status(400).json({ message: "Subject and HTML are required" });
    }

    const template = await EmailTemplate.findOneAndUpdate(
      { _id: id, owner: req.user._id },
      { subject: subject.trim(), html, type, visibility, status },
      { new: true, runValidators: true }
    ).populate("owner", "_id name email profilePic");

    if (!template) return res.status(404).json({ message: "Template not found" });

    serverCache.invalidatePrefix("templates:");
    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.json({
      success: true,
      message: "Email template updated successfully",
      template,
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to update email template",
      error: err.message,
    });
  }
};

export const deleteEmailTemplate = async (req, res) => {
  try {
    const template = await EmailTemplate.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!template) return res.status(404).json({ message: "Template not found" });

    serverCache.invalidatePrefix("templates:");
    serverCache.invalidatePrefix(`dashboard:${req.user._id}:`);

    return res.json({
      success: true,
      message: "Email template deleted successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to delete email template",
      error: err.message,
    });
  }
};

export const getEmailTemplateByTemplateId = async (req, res) => {
  try {
    const { templateId } = req.body;

    if (!templateId) {
      return res.status(400).json({
        message: "Template ID is required",
      });
    }

    const template = await EmailTemplate.findOne({
      templateId,
      status: "active",
    })
      .populate("owner", "_id name email profilePic")
      .lean();

    if (!template) {
      return res.status(404).json({
        message: "Template not found",
      });
    }

    const variableRegex = /{{\s*([\w.]+)\s*}}/g;
    const variablesSet = new Set();
    let match;

    while ((match = variableRegex.exec(template.html)) !== null) {
      variablesSet.add(match[1]);
    }
    while ((match = variableRegex.exec(template.subject)) !== null) {
      variablesSet.add(match[1]);
    }

    const variables = Array.from(variablesSet);

    return res.status(200).json({
      template: {
        templateId: template.templateId,
        subject: template.subject,
        html: template.html,
        type: template.type,
        visibility: template.visibility,
        status: template.status,
        owner: template.owner,
        createdAt: template.createdAt,
        updatedAt: template.updatedAt,
      },
      variables,
      totalVariables: variables.length,
    });
  } catch (err) {
    return res.status(500).json({
      message: "Failed to fetch template",
      error: err.message,
    });
  }
};
