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

export function isEmailDeliveryPolicyType(type) {
  return EMAIL_DELIVERY_POLICY_TYPES.includes(type);
}
