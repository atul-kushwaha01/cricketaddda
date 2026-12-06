import { Response, NextFunction } from "express";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import {
  createPlayerProfileSchema,
  updatePlayerProfileSchema,
  lookupPlayerByUIDSchema,
  addPlayerToTeamSchema,
} from "../utils/playerProfile.validation";
import {
  createPlayerProfile,
  getPlayerProfileByUserId,
  updatePlayerProfile,
  getPlayerProfileByUID,
  addPlayerToTeam,
  removePlayerFromTeam,
} from "../services/playerProfile.service";

// ─── POST /api/players/profile ──────────────────────────────────────
// Create profile on first login (auth: PLAYER role)

export const createProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const parsed = createPlayerProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, error: "Validation failed", errors });
      return;
    }

    const result = await createPlayerProfile(
      req.user.userId,
      req.body.name || "Player",
      parsed.data
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PROFILE_EXISTS") {
      next(new ApiError(409, "Player profile already exists."));
      return;
    }
    next(error);
  }
};

// ─── GET /api/players/profile/me ────────────────────────────────────
// Get own profile + stats (auth: PLAYER)

export const getMyProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const profile = await getPlayerProfileByUserId(req.user.userId);

    if (!profile) {
      throw new ApiError(404, "Player profile not found.");
    }

    res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (error) {
    next(error);
  }
};

// ─── PATCH /api/players/profile/me ──────────────────────────────────
// Update own profile (auth: PLAYER)

export const updateMyProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const parsed = updatePlayerProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, error: "Validation failed", errors });
      return;
    }

    const profile = await updatePlayerProfile(req.user.userId, parsed.data);

    res.status(200).json({
      success: true,
      data: { profile },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PROFILE_NOT_FOUND") {
      next(new ApiError(404, "Player profile not found."));
      return;
    }
    next(error);
  }
};

// ─── GET /api/players/uid/:uid ──────────────────────────────────────
// Admin: search player by UID, returns profile + full stats

export const lookupPlayerByUID = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const parsed = lookupPlayerByUIDSchema.safeParse({ uid: req.params.uid });
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: "Invalid UID format.",
      });
      return;
    }

    const profile = await getPlayerProfileByUID(parsed.data.uid);

    if (!profile) {
      throw new ApiError(404, "No player found with this UID.");
    }

    res.status(200).json({
      success: true,
      data: { player: profile },
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/teams/:teamId/players ────────────────────────────────
// Admin: Add player to team using their UID

export const addPlayerToTeamByUID = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const teamId = req.params.teamId as string;
    if (!teamId) {
      throw new ApiError(400, "Team ID is required.");
    }

    const parsed = addPlayerToTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, error: "Validation failed", errors });
      return;
    }

    const profile = await addPlayerToTeam(parsed.data.uid, teamId);

    res.status(200).json({
      success: true,
      data: { player: profile },
    });
  } catch (error) {
    if (error instanceof Error) {
      switch (error.message) {
        case "PLAYER_NOT_FOUND":
          next(new ApiError(404, "No player found with this UID."));
          return;
        case "PLAYER_ALREADY_IN_TEAM":
          next(new ApiError(409, "Player is already assigned to a team."));
          return;
        case "TEAM_NOT_FOUND":
          next(new ApiError(404, "Team not found."));
          return;
      }
    }
    next(error);
  }
};

// ─── DELETE /api/teams/:teamId/players/:playerId ────────────────────
// Admin: Remove player from team

export const removePlayerFromTeamHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const teamId = req.params.teamId as string;
    const playerId = req.params.playerId as string;
    if (!teamId || !playerId) {
      throw new ApiError(400, "Team ID and Player ID are required.");
    }

    await removePlayerFromTeam(playerId, teamId);

    res.status(200).json({
      success: true,
      message: "Player removed from team.",
    });
  } catch (error) {
    if (error instanceof Error) {
      switch (error.message) {
        case "PLAYER_NOT_FOUND":
          next(new ApiError(404, "Player not found."));
          return;
        case "PLAYER_NOT_IN_THIS_TEAM":
          next(new ApiError(400, "Player is not in this team."));
          return;
      }
    }
    next(error);
  }
};
