import { Response, NextFunction } from "express";
import prisma from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import { createTeamSchema, updateTeamSchema } from "../utils/team-player.validation";

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

// ─── Create Team ─────────────────────────────────────────────────────

export const create = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const tournamentId = getParam(req.params.tournamentId);

    // Verify tournament exists and user is the creator
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) throw new ApiError(404, "Tournament not found.");
    if (tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can add teams.");
    }

    const parsed = createTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const team = await prisma.team.create({
      data: { ...parsed.data, tournamentId },
    });

    res.status(201).json({
      success: true,
      message: "Team added to tournament",
      data: team,
    });
  } catch (error) {
    next(error);
  }
};

// ─── List Teams in Tournament ────────────────────────────────────────

export const listByTournament = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.tournamentId);

    const teams = await prisma.team.findMany({
      where: { tournamentId },
      include: {
        _count: { select: { players: true } },
      },
      orderBy: { name: "asc" },
    });

    res.status(200).json({ success: true, data: teams });
  } catch (error) {
    next(error);
  }
};

// ─── Get Team By ID ──────────────────────────────────────────────────

export const getById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);

    const team = await prisma.team.findUnique({
      where: { id },
      include: {
        players: { orderBy: { jerseyNo: "asc" } },
        tournament: { select: { id: true, name: true, format: true } },
        _count: { select: { players: true, matchesAsTeamA: true, matchesAsTeamB: true } },
      },
    });

    if (!team) throw new ApiError(404, "Team not found.");

    res.status(200).json({ success: true, data: team });
  } catch (error) {
    next(error);
  }
};

// ─── Update Team ─────────────────────────────────────────────────────

export const update = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const team = await prisma.team.findUnique({
      where: { id },
      include: { tournament: { select: { createdById: true } } },
    });
    if (!team) throw new ApiError(404, "Team not found.");
    if (team.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can modify teams.");
    }

    const parsed = updateTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const updated = await prisma.team.update({ where: { id }, data: parsed.data });

    res.status(200).json({
      success: true,
      message: "Team updated successfully",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Delete Team ─────────────────────────────────────────────────────

export const remove = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const team = await prisma.team.findUnique({
      where: { id },
      include: { tournament: { select: { createdById: true } } },
    });
    if (!team) throw new ApiError(404, "Team not found.");
    if (team.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can remove teams.");
    }

    // Cascade: delete players, then team
    await prisma.player.deleteMany({ where: { teamId: id } });
    await prisma.team.delete({ where: { id } });

    res.status(200).json({
      success: true,
      message: "Team and all its players removed",
    });
  } catch (error) {
    next(error);
  }
};
