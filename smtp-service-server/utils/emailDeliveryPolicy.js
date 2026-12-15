import EmailDeliveryPolicy from "../models/EmailDeliveryPolicy.js";
import { getEmailDeliveryPolicyKey } from "../../shared/email-delivery-policy.mjs";

const POLICY_CACHE_MS = 3000;
let cachedPolicy = { expiresAt: 0, types: {} };
let pendingPolicyLoad = null;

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
