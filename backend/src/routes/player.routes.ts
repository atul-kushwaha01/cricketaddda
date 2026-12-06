import { Router } from "express";
import {
  create,
  listByTeam,
  getById,
  update,
  remove,
  stats,
} from "../controllers/player.controller";
import { verifyToken } from "../middleware/auth.middleware";

const router = Router();

// Nested under /api/teams/:teamId/players
router.post("/teams/:teamId/players", verifyToken, create);
router.get("/teams/:teamId/players", listByTeam);

// Direct /api/players/:id
router.get("/players/:id", getById);
router.put("/players/:id", verifyToken, update);
router.delete("/players/:id", verifyToken, remove);
router.get("/players/:id/stats", stats);

export default router;
