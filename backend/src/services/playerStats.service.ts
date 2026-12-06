import prisma from "../utils/prisma";

// ─── Types ───────────────────────────────────────────────────────────

interface BattingStats {
  matches: number;
  innings: number;
  runs: number;
  ballsFaced: number;
  average: number;
  strikeRate: number;
  highestScore: number;
  fifties: number;
  hundreds: number;
  fours: number;
  sixes: number;
  notOuts: number;
}

interface BowlingStats {
  matches: number;
  innings: number;
  oversBowled: number;
  wickets: number;
  runsConceded: number;
  average: number;
  economy: number;
  strikeRate: number;
  bestBowling: string;
  threeWicketHauls: number;
  fiveWicketHauls: number;
}

export interface PlayerCareerStats {
  batting: BattingStats;
  bowling: BowlingStats;
}

// ─── Helpers ─────────────────────────────────────────────────────────

/**
 * Fetch all ball events involving a player (as batsman or bowler).
 */
async function getPlayerBallEvents(playerId: string) {
  const [asBatsman, asBowler] = await Promise.all([
    prisma.ballEvent.findMany({
      where: { batsmanId: playerId },
      include: {
        inning: { select: { matchId: true, inningNumber: true } },
      },
    }),
    prisma.ballEvent.findMany({
      where: { bowlerId: playerId },
      include: {
        inning: { select: { matchId: true, inningNumber: true } },
      },
    }),
  ]);
  return { asBatsman, asBowler };
}

// ─── Batting Stats ───────────────────────────────────────────────────

function calculateBattingStats(
  balls: Awaited<ReturnType<typeof getPlayerBallEvents>>["asBatsman"]
): BattingStats {
  if (balls.length === 0) {
    return {
      matches: 0, innings: 0, runs: 0, ballsFaced: 0,
      average: 0, strikeRate: 0, highestScore: 0,
      fifties: 0, hundreds: 0, fours: 0, sixes: 0, notOuts: 0,
    };
  }

  // Group by match → inning
  const inningMap = new Map<string, { matchId: string; runs: number; balls: number; isOut: boolean; fours: number; sixes: number }>();

  for (const ball of balls) {
    const key = `${ball.inning.matchId}-${ball.inning.inningNumber}`;
    if (!inningMap.has(key)) {
      inningMap.set(key, {
        matchId: ball.inning.matchId,
        runs: 0, balls: 0, isOut: false, fours: 0, sixes: 0,
      });
    }
    const entry = inningMap.get(key)!;
    entry.runs += ball.runsScored;
    entry.balls += 1;
    if (ball.runsScored === 4) entry.fours++;
    if (ball.runsScored === 6) entry.sixes++;
    if (ball.isWicket) entry.isOut = true;
  }

  const inningEntries = Array.from(inningMap.values());
  const matchIds = new Set(inningEntries.map((e) => e.matchId));

  const totalRuns = inningEntries.reduce((s, e) => s + e.runs, 0);
  const totalBalls = inningEntries.reduce((s, e) => s + e.balls, 0);
  const totalFours = inningEntries.reduce((s, e) => s + e.fours, 0);
  const totalSixes = inningEntries.reduce((s, e) => s + e.sixes, 0);
  const notOuts = inningEntries.filter((e) => !e.isOut).length;
  const dismissals = inningEntries.length - notOuts;
  const highestScore = Math.max(...inningEntries.map((e) => e.runs), 0);
  const fifties = inningEntries.filter((e) => e.runs >= 50 && e.runs < 100).length;
  const hundreds = inningEntries.filter((e) => e.runs >= 100).length;

  return {
    matches: matchIds.size,
    innings: inningEntries.length,
    runs: totalRuns,
    ballsFaced: totalBalls,
    average: dismissals > 0 ? Math.round((totalRuns / dismissals) * 100) / 100 : totalRuns,
    strikeRate: totalBalls > 0 ? Math.round((totalRuns / totalBalls) * 100 * 100) / 100 : 0,
    highestScore,
    fifties,
    hundreds,
    fours: totalFours,
    sixes: totalSixes,
    notOuts,
  };
}

// ─── Bowling Stats ───────────────────────────────────────────────────

function calculateBowlingStats(
  balls: Awaited<ReturnType<typeof getPlayerBallEvents>>["asBowler"]
): BowlingStats {
  if (balls.length === 0) {
    return {
      matches: 0, innings: 0, oversBowled: 0, wickets: 0,
      runsConceded: 0, average: 0, economy: 0, strikeRate: 0,
      bestBowling: "0/0", threeWicketHauls: 0, fiveWicketHauls: 0,
    };
  }

  // Group by match → inning
  const inningMap = new Map<string, { matchId: string; wickets: number; runs: number; balls: number }>();

  for (const ball of balls) {
    const key = `${ball.inning.matchId}-${ball.inning.inningNumber}`;
    if (!inningMap.has(key)) {
      inningMap.set(key, { matchId: ball.inning.matchId, wickets: 0, runs: 0, balls: 0 });
    }
    const entry = inningMap.get(key)!;
    entry.runs += ball.runsScored + ball.extrasRuns;
    entry.balls += 1;
    if (ball.isWicket) entry.wickets++;
  }

  const inningEntries = Array.from(inningMap.values());
  const matchIds = new Set(inningEntries.map((e) => e.matchId));

  const totalWickets = inningEntries.reduce((s, e) => s + e.wickets, 0);
  const totalRuns = inningEntries.reduce((s, e) => s + e.runs, 0);
  const totalBalls = inningEntries.reduce((s, e) => s + e.balls, 0);
  const overs = Math.floor(totalBalls / 6) + (totalBalls % 6) / 10; // cricket notation

  // Best bowling figure
  const bestInning = inningEntries.reduce(
    (best, e) => (e.wickets > best.wickets || (e.wickets === best.wickets && e.runs < best.runs) ? e : best),
    { wickets: 0, runs: 999, matchId: "", balls: 0 }
  );

  const threeWicketHauls = inningEntries.filter((e) => e.wickets >= 3).length;
  const fiveWicketHauls = inningEntries.filter((e) => e.wickets >= 5).length;

  return {
    matches: matchIds.size,
    innings: inningEntries.length,
    oversBowled: Math.round(overs * 10) / 10,
    wickets: totalWickets,
    runsConceded: totalRuns,
    average: totalWickets > 0 ? Math.round((totalRuns / totalWickets) * 100) / 100 : 0,
    economy: overs > 0 ? Math.round((totalRuns / (totalBalls / 6)) * 100) / 100 : 0,
    strikeRate: totalWickets > 0 ? Math.round((totalBalls / totalWickets) * 100) / 100 : 0,
    bestBowling: `${bestInning.wickets}/${bestInning.runs === 999 ? 0 : bestInning.runs}`,
    threeWicketHauls,
    fiveWicketHauls,
  };
}

// ─── Public API ──────────────────────────────────────────────────────

/**
 * Get complete career stats for a player.
 */
export async function getPlayerStats(playerId: string): Promise<PlayerCareerStats> {
  const { asBatsman, asBowler } = await getPlayerBallEvents(playerId);
  return {
    batting: calculateBattingStats(asBatsman),
    bowling: calculateBowlingStats(asBowler),
  };
}
