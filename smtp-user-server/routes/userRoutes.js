import express from "express";
import {
  registerUser,
  verifyUser,
  loginUser,
  getUserDetails,
  updateProfile,
  requestEmailChangeOtp,
  verifyEmailChangeOtp,
  logoutUser,
  createApiKey,
  updateApiKey,
  deleteApiKey,
  listApiKeys,
  toggleApiKeyStatus,
  createAppCredentials,
  listAppCredentials,
  updateAppCredentials,
  deleteAppCredentials,
  viewDecryptedAppCredential,
  getUserDashboard,
  getDashboardPreferences,
  updateDashboardPreferences,
  getPublicEmailTemplates,
  getMyEmailTemplates,
  createEmailTemplate,
  saveEmailTemplateCopy,
  updateEmailTemplate,
  deleteEmailTemplate,
  getEmailTemplateByTemplateId,
  forgotPassword,
  verifyResetToken,
  resetPassword,
} from "../controllers/userController.js";
import { protect } from "../middleware/auth.js";
import { otpLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/verify/:token", verifyUser);
router.post("/login", loginUser);
router.post("/logout", logoutUser);
router.get("/email-templates/public", getPublicEmailTemplates);
router.post("/get-variables", getEmailTemplateByTemplateId);

// Forgot password routes
router.post("/forgot-password", forgotPassword);
router.get("/verify-reset-token/:token", verifyResetToken);
router.post("/reset-password/:token", resetPassword);

// protected routes
router.use(protect);

router.get("/me", getUserDetails);
router.patch("/me", updateProfile);
router.post("/me/email/request-otp", otpLimiter, requestEmailChangeOtp);
router.post("/me/email/verify-otp", otpLimiter, verifyEmailChangeOtp);

router.get("/dashboard", getUserDashboard);
router.get("/dashboard/preferences", getDashboardPreferences);
router.patch("/dashboard/preferences", updateDashboardPreferences);

// app credentials for SMTP
router.post("/app/create-credentials", createAppCredentials);
router.get("/app/credentials", listAppCredentials);
router.patch("/app/credentials/:id", updateAppCredentials);
router.get("/app/credentials/:id/decrypted", viewDecryptedAppCredential);
router.delete("/app/:id", deleteAppCredentials);

// email template routes
router.get("/email-templates/my", getMyEmailTemplates);
router.post("/create-email-template", createEmailTemplate);
router.post("/email-templates/:id/save", saveEmailTemplateCopy);
router.patch("/email-templates/:id", updateEmailTemplate);
router.delete("/email-templates/:id", deleteEmailTemplate);

// api key routes (keep parameterized /:id routes last so static paths take precedence)
router.post("/create-api-key", createApiKey);
router.get("/api-keys", listApiKeys);
router.patch("/api-keys/:id", updateApiKey);
router.delete("/api-keys/:id", deleteApiKey);
router.patch("/api-keys/:id/toggle", toggleApiKeyStatus);
router.delete("/:id", deleteApiKey);
router.patch("/:id/toggle", toggleApiKeyStatus);

export default router;
