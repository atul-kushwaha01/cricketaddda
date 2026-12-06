import { Router } from "express";
import {
  createProfile,
  getMyProfile,
  updateMyProfile,
  lookupPlayerByUID,
  addPlayerToTeamByUID,
  removePlayerFromTeamHandler,
} from "../controllers/playerProfile.controller";
import { verifyToken, requireRole } from "../middleware/auth.middleware";

const router = Router();

// ─── Player Profile Routes (/api/players) ───────────────────────────

// POST /api/players/profile → create profile on first login (PLAYER only)
router.post("/players/profile", verifyToken, requireRole(["PLAYER"]), createProfile);

// GET /api/players/profile/me → get own profile + stats (PLAYER only)
router.get("/players/profile/me", verifyToken, requireRole(["PLAYER"]), getMyProfile);

// PATCH /api/players/profile/me → update own profile (PLAYER only)
router.patch("/players/profile/me", verifyToken, requireRole(["PLAYER"]), updateMyProfile);

// GET /api/players/uid/:uid → search by UID (ADMIN only)
router.get("/players/uid/:uid", verifyToken, requireRole(["ADMIN"]), lookupPlayerByUID);

// ─── Team ↔ Player Routes ──────────────────────────────────────────

// POST /api/teams/:teamId/players/profile → add player to team by UID (ADMIN only)
router.post("/teams/:teamId/players/profile", verifyToken, requireRole(["ADMIN"]), addPlayerToTeamByUID);

// DELETE /api/teams/:teamId/players/profile/:playerId → remove player from team (ADMIN only)
router.delete("/teams/:teamId/players/profile/:playerId", verifyToken, requireRole(["ADMIN"]), removePlayerFromTeamHandler);

export default router;
