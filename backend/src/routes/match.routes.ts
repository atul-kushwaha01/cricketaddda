import { Router } from "express";
import {
  schedule,
  listByTournament,
  getById,
  getScorecard,
  update,
  recordToss,
  startMatch,
  endMatch,
  getLive,
} from "../controllers/match.controller";
import { verifyToken } from "../middleware/auth.middleware";

const router = Router();

// Live matches (public, must be before :id param to avoid conflicts)
router.get("/matches/live", getLive);

// Nested under /api/tournaments/:tournamentId/matches
router.post("/tournaments/:tournamentId/matches", verifyToken, schedule);
router.get("/tournaments/:tournamentId/matches", listByTournament);

// Direct /api/matches/:id
router.get("/matches/:id/scorecard", getScorecard);
router.get("/matches/:id", getById);
router.put("/matches/:id", verifyToken, update);

// Match actions
router.post("/matches/:id/toss", verifyToken, recordToss);
router.post("/matches/:id/start", verifyToken, startMatch);
router.post("/matches/:id/end", verifyToken, endMatch);

export default router;
