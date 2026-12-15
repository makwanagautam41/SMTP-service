import express from "express";
import {
  createArchiveConnectionController,
  deleteArchiveConnectionController,
  estimateArchiveController,
  getArchiveJobController,
  getArchiveRecordsController,
  getArchiveStatusController,
  listArchiveConnectionsController,
  listArchiveJobsController,
  resumeArchiveJobController,
  startArchiveJobController,
  testArchiveConnectionController,
  updateArchiveConnectionController,
} from "../controllers/dataArchiveController.js";
import { internalSecretAuth } from "../middleware/internalSecretAuth.js";

const router = express.Router();

router.use((req, res, next) => {
  if (!internalSecretAuth(req)) {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
  return next();
});
router.get("/status", getArchiveStatusController);
router.get("/connections", listArchiveConnectionsController);
router.post("/connections", createArchiveConnectionController);
router.patch("/connections/:id", updateArchiveConnectionController);
router.delete("/connections/:id", deleteArchiveConnectionController);
router.post("/connections/:id/test", testArchiveConnectionController);
router.post("/estimate", estimateArchiveController);
router.post("/jobs", startArchiveJobController);
router.get("/jobs", listArchiveJobsController);
router.get("/jobs/:id", getArchiveJobController);
router.post("/jobs/:id/resume", resumeArchiveJobController);
router.get("/records", getArchiveRecordsController);

export default router;
