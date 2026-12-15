import assert from "node:assert/strict";
import test from "node:test";
import {
  getEmailDeliveryPolicyKey,
  isEmailDeliveryPolicyType,
} from "./email-delivery-policy.mjs";

test("user/API email delivery uses its global policy regardless of email type", () => {
  assert.equal(
    getEmailDeliveryPolicyKey({ isSystem: false, type: "password-reset" }),
    "user_api_delivery",
  );
});

test("known system email types map to dedicated policy keys", () => {
  assert.equal(
    getEmailDeliveryPolicyKey({ isSystem: true, type: "console-otp" }),
    "console_otp",
  );
});

test("unknown system email types use the catch-all policy", () => {
  assert.equal(
    getEmailDeliveryPolicyKey({ isSystem: true, type: "custom-template" }),
    "system_other",
  );
  assert.equal(isEmailDeliveryPolicyType("system_other"), true);
  assert.equal(isEmailDeliveryPolicyType("custom-template"), false);
});
