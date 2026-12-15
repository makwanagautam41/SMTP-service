import express from "express";
import { requireInternalSecret } from "../middleware/internalSecretAuth.js";
import { getInternalRedisConfigs } from "../controllers/redisConfigController.js";

const router = express.Router();

router.use(requireInternalSecret);
router.get("/redis-config", getInternalRedisConfigs);

export default router;
