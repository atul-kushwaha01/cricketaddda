import prisma from "../utils/prisma";
import { redis, redisPub } from "../utils/redis";
import { ApiError } from "../middleware/errorHandler";
import type { BallEventInput } from "../utils/scoring.validation";

// ─── Types ───────────────────────────────────────────────────────────

export interface LiveScore {
  matchId: string;
  status: string;
  inningNumber: number;
  battingTeamId: string;
  battingTeamName: string;
  bowlingTeamId: string;
  bowlingTeamName: string;
  score: number;
  wickets: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  target: number | null;
  batsmenOnCrease: { id: string; name: string; runs: number; balls: number }[];
  currentBowler: { id: string; name: string; overs: string; runs: number; wickets: number } | null;
  lastBall: {
    runs: number;
    extras: string | null;
    isWicket: boolean;
    description: string;
  } | null;
  recentOvers: string[];
}

export interface RecordBallResult {
  ballEvent: { id: string };
  liveScore: LiveScore;
  isWicket: boolean;
  isOverComplete: boolean;
  isInningsEnd: boolean;
  isMatchEnd: boolean;
  inningsEndReason: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────

function formatOvers(totalBalls: number): string {
  const completed = Math.floor(totalBalls / 6);
  const remaining = totalBalls % 6;
  return remaining === 0 ? `${completed}.0` : `${completed}.${remaining}`;
}

function isLegalDelivery(extrasType: string | null): boolean {
  return extrasType !== "WIDE" && extrasType !== "NO_BALL";
}

const REDIS_TTL = 86400; // 24 hours
const manuallyEndedInningIds = new Set<string>();

async function markInningManuallyEnded(inningId: string): Promise<void> {
  manuallyEndedInningIds.add(inningId);
  try {
    await redis.set(`inning:ended:${inningId}`, "1", "EX", REDIS_TTL);
  } catch {
    // Redis optional — in-memory set acts as single-instance fallback
  }
}

async function isInningManuallyEnded(inningId: string): Promise<boolean> {
  if (manuallyEndedInningIds.has(inningId)) return true;
  try {
    const val = await redis.get(`inning:ended:${inningId}`);
    return val === "1";
  } catch {
    return false;
  }
}

// ─── Get Current Inning ──────────────────────────────────────────────

async function getCurrentInning(matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        orderBy: { inningNumber: "asc" },
      },
      tournament: { select: { overs: true } },
    },
  });

  if (!match) throw new ApiError(404, "Match not found.");
  if (match.status !== "LIVE") throw new ApiError(400, "Match is not live.");

  // Find the active inning (not finished)
  // An inning is considered finished if totalWickets >= 10, totalOvers >= maxOvers,
  // it has been explicitly ended, or inning 2 already has ball events.
  const maxOvers = match.tournament.overs;

  let currentInning = match.innings[0];
  if (!currentInning) {
    throw new ApiError(400, "Match innings have not been initialized.");
  }

  if (match.innings.length >= 2) {
    const inn1 = match.innings[0];
    const inn2 = match.innings[1];
    const [inn1Balls, inn1LegalBalls, inn2Balls, inn1ManualEnd] = await Promise.all([
      prisma.ballEvent.count({ where: { inningId: inn1.id } }),
      countLegalBalls(inn1.id),
      prisma.ballEvent.count({ where: { inningId: inn2.id } }),
      isInningManuallyEnded(inn1.id),
    ]);
    const inn1Done =
      inn1ManualEnd ||
      inn2Balls > 0 ||
      inn1.totalWickets >= 10 ||
      inn1LegalBalls >= maxOvers * 6 ||
      isInningMarkedComplete(inn1Balls, inn1LegalBalls, inn1.totalWickets, maxOvers);

    if (inn1Done) {
      currentInning = inn2;
    }
  }

  return { match, currentInning, maxOvers };
}

function isInningMarkedComplete(
  _totalBalls: number,
  legalBalls: number,
  wickets: number,
  maxOvers: number
): boolean {
  return wickets >= 10 || legalBalls >= maxOvers * 6;
}

async function countLegalBalls(inningId: string): Promise<number> {
  return prisma.ballEvent.count({
    where: {
      inningId,
      OR: [
        { extrasType: null },
        { extrasType: { notIn: ["WIDE", "NO_BALL"] } },
      ],
    },
  });
}

// ─── Record Ball ─────────────────────────────────────────────────────

export async function recordBall(
  matchId: string,
  input: BallEventInput
): Promise<RecordBallResult> {
  const { match, currentInning, maxOvers } = await getCurrentInning(matchId);

  // Calculate current over/ball numbers
  const lastBallEvent = await prisma.ballEvent.findFirst({
    where: { inningId: currentInning.id },
    orderBy: [{ overNumber: "desc" }, { ballNumber: "desc" }],
  });

  let overNumber = lastBallEvent ? lastBallEvent.overNumber : 0;
  let ballNumber = lastBallEvent ? lastBallEvent.ballNumber : 0;

  // Count legal balls in current over
  const legalBallsInOver = lastBallEvent
    ? await prisma.ballEvent.count({
        where: {
          inningId: currentInning.id,
          overNumber,
          OR: [
            { extrasType: null },
            { extrasType: { notIn: ["WIDE", "NO_BALL"] } },
          ],
        },
      })
    : 0;

  // If 6 legal balls in current over, move to next over
  if (legalBallsInOver >= 6) {
    overNumber++;
    ballNumber = 0;
  }

  ballNumber++;

  // Calculate total runs for this ball
  const totalRunsFromBall = input.runsScored + input.extrasRuns;

  // Save ball event
  const ballEvent = await prisma.ballEvent.create({
    data: {
      inningId: currentInning.id,
      batsmanId: input.batsmanId,
      bowlerId: input.bowlerId,
      overNumber,
      ballNumber,
      runsScored: input.runsScored,
      extrasType: input.extrasType,
      extrasRuns: input.extrasRuns,
      isWicket: input.isWicket,
      wicketType: input.wicketType,
      fielderId: input.fielderId,
    },
  });

  // Update inning totals
  const legal = isLegalDelivery(input.extrasType);
  const newLegalBalls = await countLegalBalls(currentInning.id);

  await prisma.inning.update({
    where: { id: currentInning.id },
    data: {
      totalRuns: { increment: totalRunsFromBall },
      totalWickets: input.isWicket ? { increment: 1 } : undefined,
      totalOvers: parseFloat(formatOvers(newLegalBalls)),
    },
  });

  // Check if over is complete (6 legal deliveries in this over)
  const legalBallsAfter = legal ? legalBallsInOver + 1 : legalBallsInOver;
  const isOverComplete = legalBallsAfter >= 6;

  // Refresh inning from DB
  const updatedInning = await prisma.inning.findUnique({
    where: { id: currentInning.id },
  });

  // Check innings end conditions
  let isInningsEnd = false;
  let inningsEndReason: string | null = null;

  if (updatedInning) {
    if (updatedInning.totalWickets >= 10) {
      isInningsEnd = true;
      inningsEndReason = "all_out";
    } else if (newLegalBalls >= maxOvers * 6) {
      isInningsEnd = true;
      inningsEndReason = "overs_completed";
    }

    // Second innings: check if target chased
    if (currentInning.inningNumber === 2 && match.innings.length >= 2) {
      const firstInning = match.innings[0];
      if (updatedInning.totalRuns > firstInning.totalRuns) {
        isInningsEnd = true;
        inningsEndReason = "target_chased";
      }
    }
  }

  // Check if match ends
  let isMatchEnd = false;
  if (isInningsEnd && currentInning.inningNumber === 2) {
    isMatchEnd = true;
  }

  // Build live score
  const liveScore = await getLiveScore(matchId);

  // Update Redis cache
  await updateRedisCache(matchId, liveScore);

  return {
    ballEvent: { id: ballEvent.id },
    liveScore,
    isWicket: input.isWicket,
    isOverComplete,
    isInningsEnd,
    isMatchEnd,
    inningsEndReason,
  };
}

// ─── Undo Last Ball ──────────────────────────────────────────────────

export async function undoLastBall(matchId: string): Promise<LiveScore> {
  const { currentInning } = await getCurrentInning(matchId);

  const lastBall = await prisma.ballEvent.findFirst({
    where: { inningId: currentInning.id },
    orderBy: [{ overNumber: "desc" }, { ballNumber: "desc" }],
  });

  if (!lastBall) throw new ApiError(400, "No ball events to undo.");

  // Delete the ball event
  await prisma.ballEvent.delete({ where: { id: lastBall.id } });

  // Recalculate inning totals from remaining events
  const remainingBalls = await prisma.ballEvent.findMany({
    where: { inningId: currentInning.id },
  });

  const totalRuns = remainingBalls.reduce(
    (sum, b) => sum + b.runsScored + b.extrasRuns,
    0
  );
  const totalWickets = remainingBalls.filter((b) => b.isWicket).length;
  const legalBalls = remainingBalls.filter(
    (b) => isLegalDelivery(b.extrasType)
  ).length;

  await prisma.inning.update({
    where: { id: currentInning.id },
    data: {
      totalRuns,
      totalWickets,
      totalOvers: parseFloat(formatOvers(legalBalls)),
    },
  });

  const liveScore = await getLiveScore(matchId);
  await updateRedisCache(matchId, liveScore);
  return liveScore;
}

// ─── End Innings ─────────────────────────────────────────────────────

export async function endInnings(matchId: string): Promise<LiveScore> {
  const { match, currentInning } = await getCurrentInning(matchId);

  // Finalize the current inning totals
  const legalBalls = await countLegalBalls(currentInning.id);

  await prisma.inning.update({
    where: { id: currentInning.id },
    data: {
      totalOvers: parseFloat(formatOvers(legalBalls)),
    },
  });

  if (currentInning.inningNumber === 1) {
    await markInningManuallyEnded(currentInning.id);
  }

  // If this was inning 2, the match is now over
  if (currentInning.inningNumber === 2) {
    // Import calculates result
    const { calculateMatchResult } = await import("./scorecard.service");
    const result = await calculateMatchResult(matchId);
    await prisma.match.update({
      where: { id: matchId },
      data: { status: "COMPLETED", result },
    });

    // Check if all matches in tournament are done
    const pending = await prisma.match.count({
      where: {
        tournamentId: match.tournamentId,
        status: { in: ["SCHEDULED", "LIVE"] },
      },
    });
    if (pending === 0) {
      await prisma.tournament.update({
        where: { id: match.tournamentId },
        data: { status: "COMPLETED" },
      });
    }
  }

  const liveScore = await getLiveScore(matchId);
  await updateRedisCache(matchId, liveScore);
  return liveScore;
}

// ─── Get Live Score ──────────────────────────────────────────────────

export async function getLiveScore(matchId: string): Promise<LiveScore> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
      tournament: { select: { overs: true } },
      innings: {
        orderBy: { inningNumber: "asc" },
        include: {
          battingTeam: { select: { id: true, name: true } },
          bowlingTeam: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!match) throw new ApiError(404, "Match not found.");

  // Determine current inning
  const maxOvers = match.tournament.overs;
  let currentInnIdx = 0;

  if (match.innings.length >= 2) {
    const inn1 = match.innings[0];
    const inn2 = match.innings[1];
    const [inn1LegalBalls, inn2Balls, inn1ManualEnd] = await Promise.all([
      countLegalBalls(inn1.id),
      prisma.ballEvent.count({ where: { inningId: inn2.id } }),
      isInningManuallyEnded(inn1.id),
    ]);
    if (
      inn1ManualEnd ||
      inn2Balls > 0 ||
      inn1.totalWickets >= 10 ||
      inn1LegalBalls >= maxOvers * 6
    ) {
      currentInnIdx = 1;
    }
  }

  // If match is completed, show the last inning
  if (match.status === "COMPLETED" && match.innings.length >= 2) {
    currentInnIdx = 1;
  }

  const currentInning = match.innings[currentInnIdx];
  if (!currentInning) {
    // No innings created yet
    return {
      matchId,
      status: match.status,
      inningNumber: 0,
      battingTeamId: match.teamAId,
      battingTeamName: match.teamA.name,
      bowlingTeamId: match.teamBId,
      bowlingTeamName: match.teamB.name,
      score: 0,
      wickets: 0,
      overs: "0.0",
      runRate: 0,
      requiredRunRate: null,
      target: null,
      batsmenOnCrease: [],
      currentBowler: null,
      lastBall: null,
      recentOvers: [],
    };
  }

  // Get ball events for current inning
  const ballEvents = await prisma.ballEvent.findMany({
    where: { inningId: currentInning.id },
    orderBy: [{ overNumber: "asc" }, { ballNumber: "asc" }],
    include: {
      batsman: { select: { id: true, name: true } },
      bowler: { select: { id: true, name: true } },
    },
  });

  const legalBalls = ballEvents.filter((b) => isLegalDelivery(b.extrasType)).length;
  const oversStr = formatOvers(legalBalls);
  const oversNum = legalBalls / 6;
  const runRate = oversNum > 0 ? Math.round((currentInning.totalRuns / oversNum) * 100) / 100 : 0;

  // Required run rate (2nd innings only)
  let requiredRunRate: number | null = null;
  let target: number | null = null;

  if (currentInning.inningNumber === 2 && match.innings.length >= 2) {
    const firstInning = match.innings[0];
    target = firstInning.totalRuns + 1;
    const runsNeeded = target - currentInning.totalRuns;
    const ballsRemaining = maxOvers * 6 - legalBalls;
    const oversRemaining = ballsRemaining / 6;
    requiredRunRate =
      oversRemaining > 0
        ? Math.round((runsNeeded / oversRemaining) * 100) / 100
        : 0;
  }

  // Batsmen on crease: find batsmen who batted but are not out
  const batsmanMap = new Map<string, { id: string; name: string; runs: number; balls: number; isOut: boolean }>();
  for (const ball of ballEvents) {
    if (!batsmanMap.has(ball.batsmanId)) {
      batsmanMap.set(ball.batsmanId, {
        id: ball.batsman.id,
        name: ball.batsman.name,
        runs: 0,
        balls: 0,
        isOut: false,
      });
    }
    const entry = batsmanMap.get(ball.batsmanId)!;
    entry.runs += ball.runsScored;
    if (isLegalDelivery(ball.extrasType)) entry.balls++;
    if (ball.isWicket) entry.isOut = true;
  }

  const batsmenOnCrease = Array.from(batsmanMap.values())
    .filter((b) => !b.isOut)
    .slice(-2)
    .map((b) => ({ id: b.id, name: b.name, runs: b.runs, balls: b.balls }));

  // Current bowler: aggregated stats for the bowler of the last ball
  let currentBowler: LiveScore["currentBowler"] = null;
  if (ballEvents.length > 0) {
    const lastBallEvent = ballEvents[ballEvents.length - 1];
    const bowlerBalls = ballEvents.filter((b) => b.bowlerId === lastBallEvent.bowlerId);
    const bowlerLegalBalls = bowlerBalls.filter((b) => isLegalDelivery(b.extrasType)).length;
    const bowlerRuns = bowlerBalls.reduce((s, b) => s + b.runsScored + b.extrasRuns, 0);
    const bowlerWickets = bowlerBalls.filter((b) => b.isWicket && b.wicketType !== "RUN_OUT").length;

    currentBowler = {
      id: lastBallEvent.bowler.id,
      name: lastBallEvent.bowler.name,
      overs: formatOvers(bowlerLegalBalls),
      runs: bowlerRuns,
      wickets: bowlerWickets,
    };
  }

  // Last ball description
  let lastBall: LiveScore["lastBall"] = null;
  if (ballEvents.length > 0) {
    const lb = ballEvents[ballEvents.length - 1];
    let description = "";
    if (lb.isWicket) {
      description = `WICKET! ${lb.batsman.name}`;
    } else if (lb.extrasType) {
      description = `${lb.extrasType.replace("_", " ")} ${lb.extrasRuns > 0 ? `+${lb.extrasRuns}` : ""}`;
    } else if (lb.runsScored === 4) {
      description = "FOUR!";
    } else if (lb.runsScored === 6) {
      description = "SIX!";
    } else {
      description = `${lb.runsScored} run${lb.runsScored !== 1 ? "s" : ""}`;
    }
    lastBall = {
      runs: lb.runsScored + lb.extrasRuns,
      extras: lb.extrasType,
      isWicket: lb.isWicket,
      description,
    };
  }

  // Recent overs summary (last 3 overs)
  const overMap = new Map<number, string[]>();
  for (const ball of ballEvents) {
    if (!overMap.has(ball.overNumber)) overMap.set(ball.overNumber, []);
    const events = overMap.get(ball.overNumber)!;
    if (ball.isWicket) events.push("W");
    else if (ball.extrasType === "WIDE") events.push("wd");
    else if (ball.extrasType === "NO_BALL") events.push("nb");
    else events.push(String(ball.runsScored));
  }

  const recentOvers = Array.from(overMap.entries())
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .reverse()
    .map(([over, events]) => `Over ${over}: ${events.join(" ")}`);

  return {
    matchId,
    status: match.status,
    inningNumber: currentInning.inningNumber,
    battingTeamId: currentInning.battingTeam.id,
    battingTeamName: currentInning.battingTeam.name,
    bowlingTeamId: currentInning.bowlingTeam.id,
    bowlingTeamName: currentInning.bowlingTeam.name,
    score: currentInning.totalRuns,
    wickets: currentInning.totalWickets,
    overs: oversStr,
    runRate,
    requiredRunRate,
    target,
    batsmenOnCrease,
    currentBowler,
    lastBall,
    recentOvers,
  };
}

// ─── Redis Cache ─────────────────────────────────────────────────────

export async function updateRedisCache(
  matchId: string,
  liveScore: LiveScore
): Promise<void> {
  try {
    const key = `live:match:${matchId}`;
    await redis.set(key, JSON.stringify(liveScore), "EX", REDIS_TTL);
    // Publish for multi-instance sync
    await redisPub.publish("score-updates", JSON.stringify({ matchId, liveScore }));
  } catch {
    // Redis is optional — fail silently
  }
}

export async function getCachedLiveScore(
  matchId: string
): Promise<LiveScore | null> {
  try {
    const cached = await redis.get(`live:match:${matchId}`);
    if (cached) return JSON.parse(cached);
  } catch {
    // fallback to DB
  }
  return null;
}
