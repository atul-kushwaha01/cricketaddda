import { Response, NextFunction } from "express";
import prisma from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import {
  scheduleMatchSchema,
  updateMatchSchema,
  tossSchema,
  startMatchSchema,
} from "../utils/match.validation";
import { buildScorecard, calculateMatchResult } from "../services/scorecard.service";

// ─── Helpers ─────────────────────────────────────────────────────────

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

// ─── Schedule Match ──────────────────────────────────────────────────

export const schedule = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const tournamentId = getParam(req.params.tournamentId);

    // Verify tournament exists and user is creator
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) throw new ApiError(404, "Tournament not found.");
    if (tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can schedule matches.");
    }

    const parsed = scheduleMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const { teamAId, teamBId, date, venue, matchType } = parsed.data;

    // Validate teams are different
    if (teamAId === teamBId) {
      throw new ApiError(400, "Team A and Team B must be different teams.");
    }

    // Validate both teams belong to this tournament
    const teams = await prisma.team.findMany({
      where: { id: { in: [teamAId, teamBId] }, tournamentId },
    });
    if (teams.length !== 2) {
      throw new ApiError(400, "Both teams must belong to this tournament.");
    }

    const match = await prisma.match.create({
      data: {
        tournamentId,
        teamAId,
        teamBId,
        date: new Date(date),
        venue,
        matchType,
      },
      include: {
        teamA: { select: { id: true, name: true, logoUrl: true } },
        teamB: { select: { id: true, name: true, logoUrl: true } },
      },
    });

    res.status(201).json({
      success: true,
      message: "Match scheduled successfully",
      data: match,
    });
  } catch (error) {
    next(error);
  }
};

// ─── List Matches in Tournament ──────────────────────────────────────

export const listByTournament = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.tournamentId);

    const status = getParam(req.query.status as string | string[] | undefined) || undefined;
    const teamId = getParam(req.query.teamId as string | string[] | undefined) || undefined;
    const dateStr = getParam(req.query.date as string | string[] | undefined) || undefined;

    const where: Record<string, unknown> = { tournamentId };

    if (status) where.status = status;
    if (teamId) {
      where.OR = [{ teamAId: teamId }, { teamBId: teamId }];
    }
    if (dateStr) {
      const date = new Date(dateStr);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      where.date = { gte: date, lt: nextDay };
    }

    const matches = await prisma.match.findMany({
      where,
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
    });

    res.status(200).json({ success: true, data: matches });
  } catch (error) {
    next(error);
  }
};

// ─── Get Match Details with Scorecard ────────────────────────────────

export const getById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        tournament: { select: { id: true, name: true, format: true, overs: true } },
        teamA: { select: { id: true, name: true, logoUrl: true } },
        teamB: { select: { id: true, name: true, logoUrl: true } },
        innings: {
          orderBy: { inningNumber: "asc" },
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
    });

    if (!match) throw new ApiError(404, "Match not found.");

    // Build full scorecard
    const scorecard = await buildScorecard(id);

    res.status(200).json({
      success: true,
      data: {
        ...match,
        scorecard: scorecard?.innings ?? [],
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Match Scorecard ─────────────────────────────────────────────

export const getScorecard = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const id = getParam(req.params.id);
    const scorecard = await buildScorecard(id);

    if (!scorecard) {
      throw new ApiError(404, "Match not found.");
    }

    res.status(200).json({
      success: true,
      data: scorecard,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Match ────────────────────────────────────────────────────

export const update = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: { tournament: { select: { createdById: true } } },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can update matches.");
    }

    const parsed = updateMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const data: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.date) {
      data.date = new Date(parsed.data.date);
    }

    const updated = await prisma.match.update({ where: { id }, data });

    res.status(200).json({
      success: true,
      message: "Match updated successfully",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Record Toss ─────────────────────────────────────────────────────

export const recordToss = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: { tournament: { select: { createdById: true } } },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can record toss.");
    }
    if (match.status !== "SCHEDULED") {
      throw new ApiError(400, "Toss can only be recorded for SCHEDULED matches.");
    }

    const parsed = tossSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    // Validate toss winner is one of the teams
    if (parsed.data.tossWinner !== match.teamAId && parsed.data.tossWinner !== match.teamBId) {
      throw new ApiError(400, "Toss winner must be one of the match teams.");
    }

    const updated = await prisma.match.update({
      where: { id },
      data: {
        tossWinner: parsed.data.tossWinner,
        tossDecision: parsed.data.tossDecision,
      },
      include: {
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
      },
    });

    res.status(200).json({
      success: true,
      message: "Toss recorded successfully",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Start Match ─────────────────────────────────────────────────────

export const startMatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        tournament: { select: { createdById: true, status: true } },
      },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can start matches.");
    }
    if (match.status !== "SCHEDULED") {
      throw new ApiError(400, "Only SCHEDULED matches can be started.");
    }
    if (!match.tossWinner || !match.tossDecision) {
      throw new ApiError(400, "Toss must be recorded before starting the match.");
    }

    const parsed = startMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    // Validate playing XI players belong to their respective teams
    const { teamAPlayingXI, teamBPlayingXI } = parsed.data;

    const [teamAPlayers, teamBPlayers] = await Promise.all([
      prisma.player.findMany({
        where: { id: { in: teamAPlayingXI }, teamId: match.teamAId },
        select: { id: true },
      }),
      prisma.player.findMany({
        where: { id: { in: teamBPlayingXI }, teamId: match.teamBId },
        select: { id: true },
      }),
    ]);

    if (teamAPlayers.length !== teamAPlayingXI.length) {
      throw new ApiError(400, "Some Team A players do not belong to Team A.");
    }
    if (teamBPlayers.length !== teamBPlayingXI.length) {
      throw new ApiError(400, "Some Team B players do not belong to Team B.");
    }

    // Determine batting order based on toss
    let firstBattingTeamId: string;
    let firstBowlingTeamId: string;

    if (match.tossDecision === "BAT") {
      firstBattingTeamId = match.tossWinner;
      firstBowlingTeamId =
        match.tossWinner === match.teamAId ? match.teamBId : match.teamAId;
    } else {
      firstBowlingTeamId = match.tossWinner;
      firstBattingTeamId =
        match.tossWinner === match.teamAId ? match.teamBId : match.teamAId;
    }

    // Create 2 innings and update match status in a transaction
    const result = await prisma.$transaction(async (tx) => {
      await tx.inning.createMany({
        data: [
          {
            matchId: id,
            inningNumber: 1,
            battingTeamId: firstBattingTeamId,
            bowlingTeamId: firstBowlingTeamId,
          },
          {
            matchId: id,
            inningNumber: 2,
            battingTeamId: firstBowlingTeamId,
            bowlingTeamId: firstBattingTeamId,
          },
        ],
      });

      const updated = await tx.match.update({
        where: { id },
        data: { status: "LIVE" },
        include: {
          teamA: { select: { id: true, name: true } },
          teamB: { select: { id: true, name: true } },
          innings: {
            orderBy: { inningNumber: "asc" },
            select: {
              id: true,
              inningNumber: true,
              battingTeamId: true,
              bowlingTeamId: true,
            },
          },
        },
      });

      // Update tournament status to ONGOING if it's UPCOMING
      if (match.tournament.status === "UPCOMING") {
        await tx.tournament.update({
          where: { id: match.tournamentId },
          data: { status: "ONGOING" },
        });
      }

      return updated;
    });

    res.status(200).json({
      success: true,
      message: "Match started successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ─── End Match ───────────────────────────────────────────────────────

export const endMatch = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const id = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        tournament: { select: { createdById: true } },
        innings: {
          select: { id: true, totalRuns: true, totalWickets: true },
        },
      },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.tournament.createdById !== req.user.userId) {
      throw new ApiError(403, "Only the tournament creator can end matches.");
    }
    if (match.status !== "LIVE") {
      throw new ApiError(400, "Only LIVE matches can be ended.");
    }

    // Calculate result
    const resultString = await calculateMatchResult(id);

    // Check if should set motm (from request body, optional)
    const motm = req.body.motm || null;

    // Update match
    const updated = await prisma.match.update({
      where: { id },
      data: {
        status: "COMPLETED",
        result: resultString,
        motm,
      },
      include: {
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
        innings: {
          orderBy: { inningNumber: "asc" },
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
    });

    // Check if all matches in tournament are completed → mark tournament COMPLETED
    const pendingMatches = await prisma.match.count({
      where: {
        tournamentId: match.tournamentId,
        status: { in: ["SCHEDULED", "LIVE"] },
      },
    });

    if (pendingMatches === 0) {
      await prisma.tournament.update({
        where: { id: match.tournamentId },
        data: { status: "COMPLETED" },
      });
    }

    res.status(200).json({
      success: true,
      message: `Match completed. ${resultString}`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Live Matches ────────────────────────────────────────────────

export const getLive = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matches = await prisma.match.findMany({
      where: { status: "LIVE" },
      orderBy: { date: "asc" },
      include: {
        tournament: { select: { id: true, name: true, format: true, overs: true } },
        teamA: { select: { id: true, name: true, logoUrl: true } },
        teamB: { select: { id: true, name: true, logoUrl: true } },
        innings: {
          orderBy: { inningNumber: "asc" },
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
    });

    res.status(200).json({ success: true, data: matches });
  } catch (error) {
    next(error);
  }
};
