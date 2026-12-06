import { Router } from "express";
import {
  recordBallHandler,
  undoLastBallHandler,
  endOverHandler,
  endInningsHandler,
  getLiveScoreHandler,
} from "../controllers/scoring.controller";
import { verifyToken, requireRole } from "../middleware/auth.middleware";

const router = Router();

// Public: get live score
router.get("/matches/:id/live-score", getLiveScoreHandler);

// Protected: ADMIN only
router.post(
  "/matches/:id/ball",
  verifyToken,
  requireRole(["ADMIN"]),
  recordBallHandler
);
router.delete(
  "/matches/:id/ball/last",
  verifyToken,
  requireRole(["ADMIN"]),
  undoLastBallHandler
);
router.post(
  "/matches/:id/end-over",
  verifyToken,
  requireRole(["ADMIN"]),
  endOverHandler
);
router.post(
  "/matches/:id/end-innings",
  verifyToken,
  requireRole(["ADMIN"]),
  endInningsHandler
);

export default router;
