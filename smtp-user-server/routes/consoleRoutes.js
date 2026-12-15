import express from "express";
import { protectConsole, requireMinRole } from "../middleware/adminAuth.js";
import {
  addConsoleIncidentNote,
  addConsoleTicketNote,
  beginConsoleAuthenticatorSetup,
  createConsoleIncident,
  disableConsoleAuthenticator,
  deleteConsoleEmail,
  enableConsoleAuthenticator,
  getConsoleAuthenticatorStatus,
  getConsoleEmail,
  getConsoleEmails,
  getConsoleHealth,
  getConsoleIncidents,
  getConsoleLogs,
  getConsoleOverview,
  getConsoleSession,
  getConsoleTicket,
  getConsoleTickets,
  getConsoleUser,
  getConsoleUsers,
  heartbeatConsoleSession,
  logoutConsoleSession,
  requestConsoleOtp,
  resolveConsoleLog,
  resolveConsoleTicket,
  retryConsoleEmail,
  revokeConsoleTrustedDevices,
  updateConsoleIncident,
  updateConsoleTicket,
  updateConsoleUserAccess,
  verifyConsoleOtp,
} from "../controllers/consoleController.js";
import {
  createRedisConfig,
  deleteRedisConfig,
  getRedisConfigs,
  testRedisConfig,
  updateRedisConfig,
} from "../controllers/redisConfigController.js";
import {
  getEmailDeliverySettings,
  updateEmailDeliverySetting,
} from "../controllers/emailDeliveryController.js";
import {
  createDataArchiveConnection,
  deleteDataArchiveConnection,
  estimateDataArchive,
  getDataArchiveJob,
  getDataArchiveRecords,
  getDataArchiveStatus,
  listDataArchiveConnections,
  listDataArchiveJobs,
  resumeDataArchiveJob,
  startDataArchiveJob,
  testDataArchiveConnection,
  updateDataArchiveConnection,
} from "../controllers/dataArchiveController.js";

const router = express.Router();

router.post("/auth/request-otp", requestConsoleOtp);
router.post("/auth/verify-otp", verifyConsoleOtp);

router.use(protectConsole);

router.get("/session", getConsoleSession);
router.post("/session/heartbeat", heartbeatConsoleSession);
router.post("/session/logout", logoutConsoleSession);
router.get("/authenticator", getConsoleAuthenticatorStatus);
router.post("/authenticator/setup", beginConsoleAuthenticatorSetup);
router.post("/authenticator/enable", enableConsoleAuthenticator);
router.post("/authenticator/disable", disableConsoleAuthenticator);
router.delete("/authenticator/devices", revokeConsoleTrustedDevices);
router.get("/email-delivery", requireMinRole("admin"), getEmailDeliverySettings);
router.patch("/email-delivery", requireMinRole("admin"), updateEmailDeliverySetting);
router.get("/data-archive/status", requireMinRole("administrative"), getDataArchiveStatus);
router.get("/data-archive/connections", requireMinRole("administrative"), listDataArchiveConnections);
router.post("/data-archive/connections", requireMinRole("administrative"), createDataArchiveConnection);
router.patch("/data-archive/connections/:id", requireMinRole("administrative"), updateDataArchiveConnection);
router.delete("/data-archive/connections/:id", requireMinRole("administrative"), deleteDataArchiveConnection);
router.post("/data-archive/connections/:id/test", requireMinRole("administrative"), testDataArchiveConnection);
router.post("/data-archive/estimate", requireMinRole("administrative"), estimateDataArchive);
router.post("/data-archive/jobs", requireMinRole("administrative"), startDataArchiveJob);
router.get("/data-archive/jobs", requireMinRole("administrative"), listDataArchiveJobs);
router.get("/data-archive/jobs/:id", requireMinRole("administrative"), getDataArchiveJob);
router.post("/data-archive/jobs/:id/resume", requireMinRole("administrative"), resumeDataArchiveJob);
router.get("/data-archive/records", requireMinRole("administrative"), getDataArchiveRecords);

router.get("/overview", getConsoleOverview);
router.get("/health", getConsoleHealth);
router.get("/logs", getConsoleLogs);
router.post("/logs/:id/resolve", requireMinRole("admin"), resolveConsoleLog);

router.get("/users", requireMinRole("admin"), getConsoleUsers);
router.get("/users/:id", requireMinRole("admin"), getConsoleUser);
router.patch("/users/:id/access", requireMinRole("administrative"), updateConsoleUserAccess);

router.get("/emails", getConsoleEmails);
router.get("/emails/:id", getConsoleEmail);
router.post("/emails/:id/retry", requireMinRole("admin"), retryConsoleEmail);
router.delete("/emails/:id", requireMinRole("administrative"), deleteConsoleEmail);

router.get("/tickets", getConsoleTickets);
router.get("/tickets/:id", getConsoleTicket);
router.patch("/tickets/:id", requireMinRole("admin"), updateConsoleTicket);
router.post("/tickets/:id/notes", addConsoleTicketNote);
router.post("/tickets/:id/resolve", requireMinRole("admin"), resolveConsoleTicket);

router.get("/incidents", getConsoleIncidents);
router.post("/incidents", requireMinRole("admin"), createConsoleIncident);
router.patch("/incidents/:id", requireMinRole("admin"), updateConsoleIncident);
router.post("/incidents/:id/notes", addConsoleIncidentNote);

router.get("/redis", requireMinRole("admin"), getRedisConfigs);
router.post("/redis", requireMinRole("administrative"), createRedisConfig);
router.patch("/redis/:id", requireMinRole("administrative"), updateRedisConfig);
router.delete("/redis/:id", requireMinRole("administrative"), deleteRedisConfig);
router.post("/redis/:id/test", requireMinRole("admin"), testRedisConfig);

export default router;
