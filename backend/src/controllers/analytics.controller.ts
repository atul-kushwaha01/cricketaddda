import { Response, NextFunction } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
import { ApiError } from "../middleware/errorHandler";
import {
  getPointsTable,
  getTopBatsmen,
  getTopBowlers,
  getMostSixes,
  getMostFours,
  getHighestScores,
  getBestBowling,
  getTeamComparison,
  getManhattan,
  getWorm,
  getPartnerships,
  getWagonWheel,
  getPhaseWise,
  getRunDistribution,
  getBattingTrend,
  getBowlingTrend,
  getScoringZones,
  getDismissalTypes,
} from "../services/analytics.service";

// ─── Helpers ─────────────────────────────────────────────────────────

function getParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

function getLimitParam(query: Record<string, unknown>): number {
  const raw = query.limit;
  if (typeof raw === "string") {
    const n = parseInt(raw, 10);
    if (!isNaN(n) && n > 0 && n <= 100) return n;
  }
  return 10;
}

// ═════════════════════════════════════════════════════════════════════
// TOURNAMENT ANALYTICS
// ═════════════════════════════════════════════════════════════════════

export const pointsTableHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const data = await getPointsTable(tournamentId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const topBatsmenHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getTopBatsmen(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const topBowlersHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getTopBowlers(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const mostSixesHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getMostSixes(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const mostFoursHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getMostFours(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const highestScoresHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getHighestScores(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const bestBowlingHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const limit = getLimitParam(req.query as Record<string, unknown>);
    const data = await getBestBowling(tournamentId, limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const teamComparisonHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const tournamentId = getParam(req.params.id);
    const teamAId = req.query.teamAId as string;
    const teamBId = req.query.teamBId as string;

    if (!teamAId || !teamBId) {
      throw new ApiError(400, "teamAId and teamBId query parameters are required.");
    }

    const data = await getTeamComparison(tournamentId, teamAId, teamBId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ═════════════════════════════════════════════════════════════════════
// MATCH ANALYTICS
// ═════════════════════════════════════════════════════════════════════

export const manhattanHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const data = await getManhattan(matchId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const wormHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const data = await getWorm(matchId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const partnershipsHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const data = await getPartnerships(matchId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const wagonWheelHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const batsmanId = req.query.batsmanId as string;

    if (!batsmanId) {
      throw new ApiError(400, "batsmanId query parameter is required.");
    }

    const data = await getWagonWheel(matchId, batsmanId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const phaseWiseHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const data = await getPhaseWise(matchId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const runDistributionHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const matchId = getParam(req.params.id);
    const data = await getRunDistribution(matchId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ═════════════════════════════════════════════════════════════════════
// PLAYER ANALYTICS
// ═════════════════════════════════════════════════════════════════════

export const battingTrendHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const playerId = getParam(req.params.id);
    const data = await getBattingTrend(playerId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const bowlingTrendHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const playerId = getParam(req.params.id);
    const data = await getBowlingTrend(playerId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const scoringZonesHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const playerId = getParam(req.params.id);
    const data = await getScoringZones(playerId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const dismissalTypesHandler = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const playerId = getParam(req.params.id);
    const data = await getDismissalTypes(playerId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
