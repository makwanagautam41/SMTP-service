export const EMAIL_DELIVERY_POLICY_TYPES = Object.freeze([
  "user_api_delivery",
  "account_verification",
  "password_reset",
  "email_change_otp",
  "email_changed_notice",
  "console_otp",
  "support_resolution",
  "support_acknowledgment",
  "admin_alert",
  "app_credentials_created",
  "app_credentials_deleted",
  "system_other",
]);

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

export function isEmailDeliveryPolicyType(type) {
  return EMAIL_DELIVERY_POLICY_TYPES.includes(type);
}
