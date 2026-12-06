import { Response, NextFunction } from "express";
import prisma from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import { createPlayerSchema, updatePlayerSchema } from "../utils/team-player.validation";
import { getPlayerStats } from "../services/playerStats.service";

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

// ─── Add Player to Team ──────────────────────────────────────────────

export const create = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const teamId = getParam(req.params.teamId);

    // Verify team exists and user is tournament creator
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { tournament: { select: { createdById: true } } },
    });
    if (!team) throw new ApiError(404, "Team not found.");
    if (team.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can add players.");
    }

    const parsed = createPlayerSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    // Check duplicate jersey number within team
    const existing = await prisma.player.findFirst({
      where: { teamId, jerseyNo: parsed.data.jerseyNo },
    });
    if (existing) {
      throw new ApiError(409, `Jersey number ${parsed.data.jerseyNo} is already taken in this team.`);
    }

    const player = await prisma.player.create({
      data: { ...parsed.data, teamId },
    });

    res.status(201).json({
      success: true,
      message: "Player added to team",
      data: player,
    });
  } catch (error) {
    next(error);
  }
};

// ─── List Players in Team ────────────────────────────────────────────

export const listByTeam = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const teamId = getParam(req.params.teamId);

    const players = await prisma.player.findMany({
      where: { teamId },
      orderBy: { jerseyNo: "asc" },
    });

    res.status(200).json({ success: true, data: players });
  } catch (error) {
    next(error);
  }
};

// ─── Get Player By ID ────────────────────────────────────────────────

export const getById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);

    const player = await prisma.player.findUnique({
      where: { id },
      include: {
        team: {
          select: { id: true, name: true, logoUrl: true, tournament: { select: { id: true, name: true } } },
        },
      },
    });

    if (!player) throw new ApiError(404, "Player not found.");

    // Include career stats
    const stats = await getPlayerStats(id);

    res.status(200).json({
      success: true,
      data: { ...player, stats },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Player ───────────────────────────────────────────────────

export const update = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const player = await prisma.player.findUnique({
      where: { id },
      include: { team: { include: { tournament: { select: { createdById: true } } } } },
    });
    if (!player) throw new ApiError(404, "Player not found.");
    if (player.team.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can modify players.");
    }

    const parsed = updatePlayerSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    // Check jersey number conflict if updating it
    if (parsed.data.jerseyNo !== undefined) {
      const conflict = await prisma.player.findFirst({
        where: { teamId: player.teamId, jerseyNo: parsed.data.jerseyNo, NOT: { id } },
      });
      if (conflict) {
        throw new ApiError(409, `Jersey number ${parsed.data.jerseyNo} is already taken.`);
      }
    }

    const updated = await prisma.player.update({ where: { id }, data: parsed.data });

    res.status(200).json({
      success: true,
      message: "Player updated successfully",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Delete Player ───────────────────────────────────────────────────

export const remove = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const player = await prisma.player.findUnique({
      where: { id },
      include: { team: { include: { tournament: { select: { createdById: true } } } } },
    });
    if (!player) throw new ApiError(404, "Player not found.");
    if (player.team.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can remove players.");
    }

    await prisma.player.delete({ where: { id } });

    res.status(200).json({
      success: true,
      message: "Player removed from team",
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Player Stats ────────────────────────────────────────────────

export const stats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);

    const player = await prisma.player.findUnique({
      where: { id },
      select: { id: true, name: true, role: true },
    });
    if (!player) throw new ApiError(404, "Player not found.");

    const playerStats = await getPlayerStats(id);

    res.status(200).json({
      success: true,
      data: { player, ...playerStats },
    });
  } catch (error) {
    next(error);
  }
};
