import express from "express";
import { optionalAuth, protect } from "../middleware/auth.js";
import {
  getMyIssues,
  getMyTicket,
  getMyTickets,
  getPublicIncidents,
  replyToMyTicket,
  submitContact,
} from "../controllers/supportController.js";

const router = express.Router();

router.post("/contact", optionalAuth, submitContact);
router.get("/incidents", getPublicIncidents);

router.use(protect);
router.get("/my-tickets", getMyTickets);
router.get("/my-tickets/:id", getMyTicket);
router.post("/my-tickets/:id/reply", replyToMyTicket);
router.get("/my-issues", getMyIssues);

export default router;
