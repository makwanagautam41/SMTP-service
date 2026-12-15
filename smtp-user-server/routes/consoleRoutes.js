import express from "express";
import { protectConsole, requireMinRole } from "../middleware/adminAuth.js";
import {
  addConsoleIncidentNote,
  addConsoleTicketNote,
  createConsoleIncident,
  deleteConsoleEmail,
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

const router = express.Router();

router.post("/auth/request-otp", requestConsoleOtp);
router.post("/auth/verify-otp", verifyConsoleOtp);

router.use(protectConsole);

router.get("/session", getConsoleSession);
router.post("/session/heartbeat", heartbeatConsoleSession);
router.post("/session/logout", logoutConsoleSession);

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
