import EmailDeliveryPolicy from "../models/EmailDeliveryPolicy.js";
import User from "../models/User.js";
import { CONSOLE_ROLES } from "../middleware/adminAuth.js";
import { writeSystemLog } from "../utils/systemLog.js";
import {
  EMAIL_DELIVERY_POLICY_TYPES,
  isEmailDeliveryPolicyType,
} from "../../shared/email-delivery-policy.mjs";

function formatPolicy(policy) {
  return Object.fromEntries(
    EMAIL_DELIVERY_POLICY_TYPES.map((type) => [
      type,
      policy?.types?.[type] !== false,
    ]),
  );
}

export const getEmailDeliverySettings = async (req, res) => {
  try {
    const policy = await EmailDeliveryPolicy.findOne({ key: "global" }).lean();
    return res.json({
      success: true,
      types: formatPolicy(policy),
      updatedAt: policy?.updatedAt || null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateEmailDeliverySetting = async (req, res) => {
  try {
    const { type, enabled } = req.body || {};
    if (!isEmailDeliveryPolicyType(type) || typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "A valid email type and enabled boolean are required",
      });
    }

    if (type === "console_otp" && !enabled) {
      const unenrolledAdmins = await User.countDocuments({
        adminAccess: true,
        isVerified: true,
        role: { $in: CONSOLE_ROLES },
        consoleTotpEnabled: { $ne: true },
      });
      if (unenrolledAdmins > 0) {
        return res.status(409).json({
          success: false,
          message:
            "Console email codes cannot be disabled until every verified console user has enabled an authenticator.",
        });
      }
    }

    const policy = await EmailDeliveryPolicy.findOneAndUpdate(
      { key: "global" },
      {
        $set: {
          [`types.${type}`]: enabled,
          updatedBy: req.consoleUser._id,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();

    await writeSystemLog({
      level: "warn",
      category: "security",
      message: `Email delivery policy ${enabled ? "enabled" : "disabled"} for ${type}`,
      userId: String(req.consoleUser._id),
      userEmail: req.consoleUser.email,
      requestId: req.requestId,
      meta: { type, enabled },
    });

    return res.json({
      success: true,
      types: formatPolicy(policy),
      updatedAt: policy.updatedAt,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
