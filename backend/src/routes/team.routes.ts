import { Router } from "express";
import {
  create,
  listByTournament,
  getById,
  update,
  remove,
} from "../controllers/team.controller";
import { verifyToken } from "../middleware/auth.middleware";

const router = Router();

// Nested under /api/tournaments/:tournamentId/teams
router.post("/tournaments/:tournamentId/teams", verifyToken, create);
router.get("/tournaments/:tournamentId/teams", listByTournament);

// Direct /api/teams/:id
router.get("/teams/:id", getById);
router.put("/teams/:id", verifyToken, update);
router.delete("/teams/:id", verifyToken, remove);

export default router;
