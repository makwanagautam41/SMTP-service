import EmailDeliveryPolicy from "../models/EmailDeliveryPolicy.js";

const POLICY_CACHE_MS = 3000;
let cachedPolicy = { expiresAt: 0, types: {} };
let pendingPolicyLoad = null;

const SYSTEM_TYPE_TO_POLICY = Object.freeze({
  "account-verification": "account_verification",
  "password-reset": "password_reset",
  "email-change-otp": "email_change_otp",
  "email-changed-notice": "email_changed_notice",
  "console-otp": "console_otp",
  "support-resolution": "support_resolution",
  "support-acknowledgment": "support_acknowledgment",
  "admin-alert": "admin_alert",
  "app-credentials-created": "app_credentials_created",
  "app-credentials-deleted": "app_credentials_deleted",
});

export function getEmailDeliveryPolicyKey({ isSystem, type } = {}) {
  if (!isSystem) return "user_api_delivery";
  return SYSTEM_TYPE_TO_POLICY[type] || "system_other";
}

async function loadPolicyTypes() {
  if (Date.now() < cachedPolicy.expiresAt) return cachedPolicy.types;
  if (!pendingPolicyLoad) {
    pendingPolicyLoad = EmailDeliveryPolicy.findOne({ key: "global" })
      .lean()
      .then((policy) => {
        cachedPolicy = {
          expiresAt: Date.now() + POLICY_CACHE_MS,
          types: policy?.types || {},
        };
        return cachedPolicy.types;
      })
      .finally(() => {
        pendingPolicyLoad = null;
      });
  }
  return pendingPolicyLoad;
}

export async function isEmailDeliveryEnabled({ isSystem, type } = {}) {
  const policyTypes = await loadPolicyTypes();
  const policyKey = getEmailDeliveryPolicyKey({ isSystem, type });
  return policyTypes[policyKey] !== false;
}
