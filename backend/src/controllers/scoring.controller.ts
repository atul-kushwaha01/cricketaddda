import { Response, NextFunction } from "express";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest } from "../middleware/auth.middleware";
import { ballEventSchema } from "../utils/scoring.validation";
import {
  recordBall,
  undoLastBall,
  endInnings,
  getLiveScore,
  getCachedLiveScore,
} from "../services/scoring.service";
import { calculateMatchResult } from "../services/scorecard.service";
import { emitScoreUpdate, emitMatchEvent } from "../socket/index";
import prisma from "../utils/prisma";

// ─── Helpers ─────────────────────────────────────────────────────────

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

// ─── Record Ball ─────────────────────────────────────────────────────

export const recordBallHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const matchId = getParam(req.params.id);

    // Validate match exists and is LIVE
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true, tournament: { select: { createdById: true } } },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.status !== "LIVE") throw new ApiError(400, "Match is not live.");

    // Validate input
    const parsed = ballEventSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    // Wicket validation
    if (parsed.data.isWicket && !parsed.data.wicketType) {
      throw new ApiError(400, "Wicket type is required when isWicket is true.");
    }

    const result = await recordBall(matchId, parsed.data);

    // Emit socket events
    emitScoreUpdate(matchId, result.liveScore);

    if (result.isWicket) {
      emitMatchEvent(matchId, "wicket", {
        liveScore: result.liveScore,
      });
    }

    if (result.isOverComplete) {
      emitMatchEvent(matchId, "over-complete", {
        liveScore: result.liveScore,
      });
    }

    if (result.isInningsEnd) {
      emitMatchEvent(matchId, "innings-end", {
        reason: result.inningsEndReason,
        liveScore: result.liveScore,
      });
    }

    if (result.isMatchEnd) {
      // Calculate and save result
      const resultStr = await calculateMatchResult(matchId);
      await prisma.match.update({
        where: { id: matchId },
        data: { status: "COMPLETED", result: resultStr },
      });

      // Check if tournament is complete
      const m = await prisma.match.findUnique({
        where: { id: matchId },
        select: { tournamentId: true },
      });
      if (m) {
        const pending = await prisma.match.count({
          where: {
            tournamentId: m.tournamentId,
            status: { in: ["SCHEDULED", "LIVE"] },
          },
        });
        if (pending === 0) {
          await prisma.tournament.update({
            where: { id: m.tournamentId },
            data: { status: "COMPLETED" },
          });
        }
      }

      emitMatchEvent(matchId, "match-end", {
        result: resultStr,
        liveScore: { ...result.liveScore, status: "COMPLETED" },
      });
    }

    res.status(201).json({
      success: true,
      message: result.isMatchEnd
        ? "Ball recorded. Match completed!"
        : result.isInningsEnd
          ? `Ball recorded. Innings ended (${result.inningsEndReason}).`
          : "Ball recorded",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Undo Last Ball ──────────────────────────────────────────────────

export const undoLastBallHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const matchId = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.status !== "LIVE") throw new ApiError(400, "Match is not live.");

    const liveScore = await undoLastBall(matchId);

    emitScoreUpdate(matchId, liveScore);

    res.status(200).json({
      success: true,
      message: "Last ball undone",
      data: liveScore,
    });
  } catch (error) {
    next(error);
  }
};

// ─── End Over ────────────────────────────────────────────────────────

export const endOverHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const matchId = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.status !== "LIVE") throw new ApiError(400, "Match is not live.");

    // Get live score (over tracking is auto-handled by ball counting)
    const liveScore = await getLiveScore(matchId);

    emitMatchEvent(matchId, "over-complete", { liveScore });

    res.status(200).json({
      success: true,
      message: "Over ended",
      data: liveScore,
    });
  } catch (error) {
    next(error);
  }
};

// ─── End Innings ─────────────────────────────────────────────────────

export const endInningsHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new ApiError(401, "Authentication required.");

    const matchId = getParam(req.params.id);

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true },
    });
    if (!match) throw new ApiError(404, "Match not found.");
    if (match.status !== "LIVE") throw new ApiError(400, "Match is not live.");

    const liveScore = await endInnings(matchId);

    emitMatchEvent(matchId, "innings-end", {
      reason: "manual",
      liveScore,
    });

    // If match status changed to COMPLETED
    const updatedMatch = await prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true, result: true },
    });

    if (updatedMatch?.status === "COMPLETED") {
      emitMatchEvent(matchId, "match-end", {
        result: updatedMatch.result,
        liveScore: { ...liveScore, status: "COMPLETED" },
      });
    }

    res.status(200).json({
      success: true,
      message:
        updatedMatch?.status === "COMPLETED"
          ? `Innings ended. Match completed. ${updatedMatch.result}`
          : "Innings ended",
      data: liveScore,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Get Live Score ──────────────────────────────────────────────────

export const getLiveScoreHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);

    // Try Redis cache first
    const cached = await getCachedLiveScore(matchId);
    if (cached) {
      res.status(200).json({ success: true, data: cached, source: "cache" });
      return;
    }

    // Fallback to DB
    const liveScore = await getLiveScore(matchId);

    res.status(200).json({ success: true, data: liveScore, source: "db" });
  } catch (error) {
    next(error);
  }
};
