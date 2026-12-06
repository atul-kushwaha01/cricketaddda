import { Response, NextFunction } from "express";
import prisma from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import {
  createTournamentSchema,
  updateTournamentSchema,
} from "../utils/tournament.validation";
import {
  calculatePointsTable,
  generateRoundRobinFixtures,
  generateFixturesAdvanced,
  getTournamentStats,
} from "../services/tournament.service";

/**
 * Safely extract a string param from Express 5 params (string | string[]).
 */
function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

// ─── Create Tournament ───────────────────────────────────────────────

export const create = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const parsed = createTournamentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const tournament = await prisma.tournament.create({
      data: {
        ...parsed.data,
        createdById: req.user.userId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Tournament created successfully",
      data: tournament,
    });
  } catch (error) {
    next(error);
  }
};

// ─── List Tournaments ────────────────────────────────────────────────

export const list = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(getParam(req.query.page as string | string[]) || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(getParam(req.query.limit as string | string[]) || "10")));
    const skip = (page - 1) * limit;

    const status = getParam(req.query.status as string | string[] | undefined) || undefined;
    const format = getParam(req.query.format as string | string[] | undefined) || undefined;
    const search = getParam(req.query.search as string | string[] | undefined) || undefined;

    // Build filter
    const where: Record<string, unknown> = {};
    if (status) {
      where.status = status;
    }
    if (format) {
      where.format = format;
    }
    if (search) {
      where.name = { contains: search, mode: "insensitive" };
    }

    const [tournaments, total] = await Promise.all([
      prisma.tournament.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { id: true, name: true, email: true } },
          _count: { select: { teams: true, matches: true } },
        },
      }),
      prisma.tournament.count({ where }),
    ]);

    res.status(200).json({
      success: true,
      data: tournaments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Tournament By ID ────────────────────────────────────────────

export const getById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);

    const tournament = await prisma.tournament.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        teams: {
          include: {
            players: true,
            _count: { select: { players: true } },
          },
        },
        matches: {
          orderBy: { date: "asc" },
          include: {
            teamA: { select: { id: true, name: true, logoUrl: true } },
            teamB: { select: { id: true, name: true, logoUrl: true } },
            innings: {
              select: {
                id: true,
                inningNumber: true,
                battingTeamId: true,
                totalRuns: true,
                totalWickets: true,
                totalOvers: true,
              },
            },
          },
        },
      },
    });

    if (!tournament) {
      throw new ApiError(404, "Tournament not found.");
    }

    const [pointsTable, stats] = await Promise.all([
      calculatePointsTable(id),
      getTournamentStats(id),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...tournament,
        pointsTable,
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Tournament ───────────────────────────────────────────────

export const update = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const existing = await prisma.tournament.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "Tournament not found.");
    }
    if (existing.createdById !== req.user.userId) {
      throw new ApiError(403, "You can only modify your own tournaments.");
    }

    const parsed = updateTournamentSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const tournament = await prisma.tournament.update({
      where: { id },
      data: parsed.data,
    });

    res.status(200).json({
      success: true,
      message: "Tournament updated successfully",
      data: tournament,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Delete Tournament ───────────────────────────────────────────────

export const remove = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const existing = await prisma.tournament.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "Tournament not found.");
    }
    if (existing.createdById !== req.user.userId) {
      throw new ApiError(403, "You can only delete your own tournaments.");
    }

    // Cascade delete: ball_events → innings → matches → players → teams → tournament
    const matches = await prisma.match.findMany({
      where: { tournamentId: id },
      select: { id: true },
    });
    const matchIds = matches.map((m) => m.id);

    if (matchIds.length > 0) {
      const innings = await prisma.inning.findMany({
        where: { matchId: { in: matchIds } },
        select: { id: true },
      });
      const inningIds = innings.map((i) => i.id);

      if (inningIds.length > 0) {
        await prisma.ballEvent.deleteMany({
          where: { inningId: { in: inningIds } },
        });
      }
      await prisma.inning.deleteMany({ where: { matchId: { in: matchIds } } });
    }

    await prisma.match.deleteMany({ where: { tournamentId: id } });

    const teams = await prisma.team.findMany({
      where: { tournamentId: id },
      select: { id: true },
    });
    const teamIds = teams.map((t) => t.id);
    if (teamIds.length > 0) {
      await prisma.player.deleteMany({ where: { teamId: { in: teamIds } } });
    }

    await prisma.team.deleteMany({ where: { tournamentId: id } });
    await prisma.tournament.delete({ where: { id } });

    res.status(200).json({
      success: true,
      message: "Tournament and all related data deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// ─── Generate Fixtures ───────────────────────────────────────────────

export const generateFixtures = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const existing = await prisma.tournament.findUnique({ where: { id } });
    if (!existing) {
      throw new ApiError(404, "Tournament not found.");
    }
    if (existing.createdById !== req.user.userId) {
      throw new ApiError(403, "You can only generate fixtures for your own tournaments.");
    }

    const {
      type = "ROUND_ROBIN",
      startDate,
      matchTime,
      dayGap,
      venue,
      customMatches,
      qualifierCount,
    } = req.body || {};

    const result = await generateFixturesAdvanced(id, {
      type,
      startDate,
      matchTime,
      dayGap,
      venue,
      customMatches,
      qualifierCount,
    });

    res.status(201).json({
      success: true,
      message: `Generated ${result.matchesCreated} ${type.toLowerCase().replace(/_/g, " ")} fixtures`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
