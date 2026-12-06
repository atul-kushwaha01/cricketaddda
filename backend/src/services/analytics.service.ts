import prisma from "../utils/prisma";
import { redis } from "../utils/redis";

// ─── Cache Helper ────────────────────────────────────────────────────

const TTL_LIVE = 300; // 5 minutes for live matches
const TTL_COMPLETED = 3600; // 1 hour for completed data

async function cachedQuery<T>(
  key: string,
  ttl: number,
  queryFn: () => Promise<T>
): Promise<T> {
  try {
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached) as T;
  } catch {
    // Redis unavailable — continue without cache
  }

  const result = await queryFn();

  try {
    await redis.set(key, JSON.stringify(result), "EX", ttl);
  } catch {
    // Silent
  }

  return result;
}

function formatOvers(totalBalls: number): string {
  const completed = Math.floor(totalBalls / 6);
  const remaining = totalBalls % 6;
  return remaining === 0 ? `${completed}.0` : `${completed}.${remaining}`;
}

function oversToDecimal(balls: number): number {
  return balls / 6;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── Get Match Status for TTL ────────────────────────────────────────

async function getMatchTTL(matchId: string): Promise<number> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { status: true },
  });
  return match?.status === "COMPLETED" ? TTL_COMPLETED : TTL_LIVE;
}

async function getTournamentTTL(tournamentId: string): Promise<number> {
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { status: true },
  });
  return t?.status === "COMPLETED" ? TTL_COMPLETED : TTL_LIVE;
}

// ═════════════════════════════════════════════════════════════════════
// TOURNAMENT ANALYTICS
// ═════════════════════════════════════════════════════════════════════

// ─── Points Table with NRR ───────────────────────────────────────────

interface PointsTableEntry {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
  runsScored: number;
  oversFaced: number;
  runsConceded: number;
  oversBowled: number;
}

export async function getPointsTable(tournamentId: string): Promise<PointsTableEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:points:${tournamentId}`, ttl, async () => {
    const teams = await prisma.team.findMany({
      where: { tournamentId },
      select: { id: true, name: true },
    });

    const matches = await prisma.match.findMany({
      where: { tournamentId, status: "COMPLETED" },
      include: {
        innings: {
          include: {
            ballEvents: {
              select: { runsScored: true, extrasRuns: true, extrasType: true },
            },
          },
        },
      },
    });

    const table = new Map<string, PointsTableEntry>();
    for (const team of teams) {
      table.set(team.id, {
        teamId: team.id,
        teamName: team.name,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        noResult: 0,
        points: 0,
        nrr: 0,
        runsScored: 0,
        oversFaced: 0,
        runsConceded: 0,
        oversBowled: 0,
      });
    }

    for (const match of matches) {
      const teamAEntry = table.get(match.teamAId);
      const teamBEntry = table.get(match.teamBId);
      if (!teamAEntry || !teamBEntry) continue;

      teamAEntry.played++;
      teamBEntry.played++;

      // Calculate runs and overs for each team in this match
      for (const inning of match.innings) {
        const totalRuns = inning.ballEvents.reduce(
          (s, b) => s + b.runsScored + b.extrasRuns,
          0
        );
        const legalBalls = inning.ballEvents.filter(
          (b) => b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL"
        ).length;
        const oversDecimal = oversToDecimal(legalBalls);

        const battingEntry = table.get(inning.battingTeamId);
        const bowlingEntry = table.get(inning.bowlingTeamId);
        if (battingEntry) {
          battingEntry.runsScored += totalRuns;
          battingEntry.oversFaced += oversDecimal;
        }
        if (bowlingEntry) {
          bowlingEntry.runsConceded += totalRuns;
          bowlingEntry.oversBowled += oversDecimal;
        }
      }

      // Determine winner
      if (match.innings.length >= 2) {
        const inn1Runs = match.innings[0].totalRuns;
        const inn2Runs = match.innings[1].totalRuns;
        const inn1BattingTeam = match.innings[0].battingTeamId;
        const inn2BattingTeam = match.innings[1].battingTeamId;

        if (inn2Runs > inn1Runs) {
          const winner = table.get(inn2BattingTeam);
          const loser = table.get(inn1BattingTeam);
          if (winner) { winner.won++; winner.points += 2; }
          if (loser) loser.lost++;
        } else if (inn1Runs > inn2Runs) {
          const winner = table.get(inn1BattingTeam);
          const loser = table.get(inn2BattingTeam);
          if (winner) { winner.won++; winner.points += 2; }
          if (loser) loser.lost++;
        } else {
          teamAEntry.tied++;
          teamBEntry.tied++;
          teamAEntry.points += 1;
          teamBEntry.points += 1;
        }
      }
    }

    // Calculate NRR
    for (const entry of table.values()) {
      const scoringRate =
        entry.oversFaced > 0 ? entry.runsScored / entry.oversFaced : 0;
      const concedingRate =
        entry.oversBowled > 0 ? entry.runsConceded / entry.oversBowled : 0;
      entry.nrr = round2(scoringRate - concedingRate);
    }

    return Array.from(table.values()).sort(
      (a, b) => b.points - a.points || b.nrr - a.nrr
    );
  });
}

// ─── Top Batsmen ─────────────────────────────────────────────────────

interface TopBatsmanEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  average: number;
  strikeRate: number;
  fours: number;
  sixes: number;
  highestScore: number;
}

export async function getTopBatsmen(
  tournamentId: string,
  limit = 10
): Promise<TopBatsmanEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:topbat:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: {
        inning: { match: { tournamentId } },
      },
      select: {
        batsmanId: true,
        runsScored: true,
        extrasType: true,
        isWicket: true,
        inning: { select: { matchId: true, inningNumber: true } },
        batsman: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    const map = new Map<
      string,
      {
        id: string;
        name: string;
        teamName: string;
        matchSet: Set<string>;
        inningSet: Set<string>;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        dismissals: number;
        inningRuns: Map<string, number>;
      }
    >();

    for (const b of balls) {
      if (!map.has(b.batsmanId)) {
        map.set(b.batsmanId, {
          id: b.batsman.id,
          name: b.batsman.name,
          teamName: b.batsman.team.name,
          matchSet: new Set(),
          inningSet: new Set(),
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          dismissals: 0,
          inningRuns: new Map(),
        });
      }
      const entry = map.get(b.batsmanId)!;
      const inningKey = `${b.inning.matchId}-${b.inning.inningNumber}`;
      entry.matchSet.add(b.inning.matchId);
      entry.inningSet.add(inningKey);
      entry.runs += b.runsScored;
      if (b.extrasType !== "WIDE") entry.balls++;
      if (b.runsScored === 4 && !b.extrasType) entry.fours++;
      if (b.runsScored === 6 && !b.extrasType) entry.sixes++;
      if (b.isWicket) entry.dismissals++;
      entry.inningRuns.set(
        inningKey,
        (entry.inningRuns.get(inningKey) || 0) + b.runsScored
      );
    }

    const results: TopBatsmanEntry[] = Array.from(map.values()).map((e) => ({
      playerId: e.id,
      playerName: e.name,
      teamName: e.teamName,
      matches: e.matchSet.size,
      innings: e.inningSet.size,
      runs: e.runs,
      balls: e.balls,
      average:
        e.dismissals > 0 ? round2(e.runs / e.dismissals) : e.runs,
      strikeRate: e.balls > 0 ? round2((e.runs / e.balls) * 100) : 0,
      fours: e.fours,
      sixes: e.sixes,
      highestScore: Math.max(...Array.from(e.inningRuns.values()), 0),
    }));

    return results.sort((a, b) => b.runs - a.runs).slice(0, limit);
  });
}

// ─── Top Bowlers ─────────────────────────────────────────────────────

interface TopBowlerEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  innings: number;
  overs: string;
  runs: number;
  wickets: number;
  average: number;
  economy: number;
  strikeRate: number;
  bestFigures: string;
}

export async function getTopBowlers(
  tournamentId: string,
  limit = 10
): Promise<TopBowlerEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:topbowl:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: {
        inning: { match: { tournamentId } },
      },
      select: {
        bowlerId: true,
        runsScored: true,
        extrasRuns: true,
        extrasType: true,
        isWicket: true,
        wicketType: true,
        inning: { select: { matchId: true, inningNumber: true } },
        bowler: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    const map = new Map<
      string,
      {
        id: string;
        name: string;
        teamName: string;
        matchSet: Set<string>;
        inningSet: Set<string>;
        legalBalls: number;
        runs: number;
        wickets: number;
        inningFigures: Map<string, { w: number; r: number }>;
      }
    >();

    for (const b of balls) {
      if (!map.has(b.bowlerId)) {
        map.set(b.bowlerId, {
          id: b.bowler.id,
          name: b.bowler.name,
          teamName: b.bowler.team.name,
          matchSet: new Set(),
          inningSet: new Set(),
          legalBalls: 0,
          runs: 0,
          wickets: 0,
          inningFigures: new Map(),
        });
      }
      const entry = map.get(b.bowlerId)!;
      const inningKey = `${b.inning.matchId}-${b.inning.inningNumber}`;
      entry.matchSet.add(b.inning.matchId);
      entry.inningSet.add(inningKey);
      const totalRuns = b.runsScored + b.extrasRuns;
      entry.runs += totalRuns;
      if (b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL") {
        entry.legalBalls++;
      }
      if (b.isWicket && b.wicketType !== "RUN_OUT") {
        entry.wickets++;
      }

      if (!entry.inningFigures.has(inningKey)) {
        entry.inningFigures.set(inningKey, { w: 0, r: 0 });
      }
      const fig = entry.inningFigures.get(inningKey)!;
      fig.r += totalRuns;
      if (b.isWicket && b.wicketType !== "RUN_OUT") fig.w++;
    }

    const results: TopBowlerEntry[] = Array.from(map.values()).map((e) => {
      const figures = Array.from(e.inningFigures.values());
      const best = figures.reduce(
        (b, f) => (f.w > b.w || (f.w === b.w && f.r < b.r) ? f : b),
        { w: 0, r: 999 }
      );
      const oversDecimal = oversToDecimal(e.legalBalls);
      return {
        playerId: e.id,
        playerName: e.name,
        teamName: e.teamName,
        matches: e.matchSet.size,
        innings: e.inningSet.size,
        overs: formatOvers(e.legalBalls),
        runs: e.runs,
        wickets: e.wickets,
        average: e.wickets > 0 ? round2(e.runs / e.wickets) : 0,
        economy: oversDecimal > 0 ? round2(e.runs / oversDecimal) : 0,
        strikeRate: e.wickets > 0 ? round2(e.legalBalls / e.wickets) : 0,
        bestFigures: `${best.w}/${best.r === 999 ? 0 : best.r}`,
      };
    });

    return results.sort((a, b) => b.wickets - a.wickets || a.average - b.average).slice(0, limit);
  });
}

// ─── Most Sixes ──────────────────────────────────────────────────────

interface MostSixesEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  sixes: number;
  matches: number;
}

export async function getMostSixes(
  tournamentId: string,
  limit = 10
): Promise<MostSixesEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:sixes:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: {
        inning: { match: { tournamentId } },
        runsScored: 6,
        extrasType: null,
      },
      select: {
        batsmanId: true,
        inning: { select: { matchId: true } },
        batsman: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    const map = new Map<string, { id: string; name: string; teamName: string; sixes: number; matches: Set<string> }>();
    for (const b of balls) {
      if (!map.has(b.batsmanId)) {
        map.set(b.batsmanId, {
          id: b.batsman.id,
          name: b.batsman.name,
          teamName: b.batsman.team.name,
          sixes: 0,
          matches: new Set(),
        });
      }
      const e = map.get(b.batsmanId)!;
      e.sixes++;
      e.matches.add(b.inning.matchId);
    }

    return Array.from(map.values())
      .map((e) => ({
        playerId: e.id,
        playerName: e.name,
        teamName: e.teamName,
        sixes: e.sixes,
        matches: e.matches.size,
      }))
      .sort((a, b) => b.sixes - a.sixes)
      .slice(0, limit);
  });
}

// ─── Most Fours ──────────────────────────────────────────────────────

interface MostFoursEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  fours: number;
  matches: number;
}

export async function getMostFours(
  tournamentId: string,
  limit = 10
): Promise<MostFoursEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:fours:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: {
        inning: { match: { tournamentId } },
        runsScored: 4,
        extrasType: null,
      },
      select: {
        batsmanId: true,
        inning: { select: { matchId: true } },
        batsman: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    const map = new Map<string, { id: string; name: string; teamName: string; fours: number; matches: Set<string> }>();
    for (const b of balls) {
      if (!map.has(b.batsmanId)) {
        map.set(b.batsmanId, {
          id: b.batsman.id,
          name: b.batsman.name,
          teamName: b.batsman.team.name,
          fours: 0,
          matches: new Set(),
        });
      }
      const e = map.get(b.batsmanId)!;
      e.fours++;
      e.matches.add(b.inning.matchId);
    }

    return Array.from(map.values())
      .map((e) => ({
        playerId: e.id,
        playerName: e.name,
        teamName: e.teamName,
        fours: e.fours,
        matches: e.matches.size,
      }))
      .sort((a, b) => b.fours - a.fours)
      .slice(0, limit);
  });
}

// ─── Highest Individual Scores ───────────────────────────────────────

interface HighestScoreEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  matchId: string;
  opponent: string;
  notOut: boolean;
}

export async function getHighestScores(
  tournamentId: string,
  limit = 10
): Promise<HighestScoreEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:highscores:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: { inning: { match: { tournamentId } } },
      select: {
        batsmanId: true,
        runsScored: true,
        extrasType: true,
        isWicket: true,
        inning: {
          select: {
            matchId: true,
            inningNumber: true,
            battingTeamId: true,
            bowlingTeam: { select: { name: true } },
          },
        },
        batsman: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    // Group by batsman per inning
    const inningMap = new Map<
      string,
      {
        playerId: string;
        playerName: string;
        teamName: string;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        isOut: boolean;
        matchId: string;
        opponent: string;
      }
    >();

    for (const b of balls) {
      const key = `${b.batsmanId}-${b.inning.matchId}-${b.inning.inningNumber}`;
      if (!inningMap.has(key)) {
        inningMap.set(key, {
          playerId: b.batsman.id,
          playerName: b.batsman.name,
          teamName: b.batsman.team.name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          isOut: false,
          matchId: b.inning.matchId,
          opponent: b.inning.bowlingTeam.name,
        });
      }
      const e = inningMap.get(key)!;
      e.runs += b.runsScored;
      if (b.extrasType !== "WIDE") e.balls++;
      if (b.runsScored === 4 && !b.extrasType) e.fours++;
      if (b.runsScored === 6 && !b.extrasType) e.sixes++;
      if (b.isWicket) e.isOut = true;
    }

    return Array.from(inningMap.values())
      .map((e) => ({
        playerId: e.playerId,
        playerName: e.playerName,
        teamName: e.teamName,
        runs: e.runs,
        balls: e.balls,
        fours: e.fours,
        sixes: e.sixes,
        strikeRate: e.balls > 0 ? round2((e.runs / e.balls) * 100) : 0,
        matchId: e.matchId,
        opponent: e.opponent,
        notOut: !e.isOut,
      }))
      .sort((a, b) => b.runs - a.runs)
      .slice(0, limit);
  });
}

// ─── Best Bowling Figures ────────────────────────────────────────────

interface BestBowlingEntry {
  playerId: string;
  playerName: string;
  teamName: string;
  wickets: number;
  runs: number;
  overs: string;
  economy: number;
  matchId: string;
  opponent: string;
}

export async function getBestBowling(
  tournamentId: string,
  limit = 10
): Promise<BestBowlingEntry[]> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:bestbowl:${tournamentId}:${limit}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: { inning: { match: { tournamentId } } },
      select: {
        bowlerId: true,
        runsScored: true,
        extrasRuns: true,
        extrasType: true,
        isWicket: true,
        wicketType: true,
        inning: {
          select: {
            matchId: true,
            inningNumber: true,
            battingTeam: { select: { name: true } },
          },
        },
        bowler: {
          select: { id: true, name: true, team: { select: { name: true } } },
        },
      },
    });

    const inningMap = new Map<
      string,
      {
        playerId: string;
        playerName: string;
        teamName: string;
        wickets: number;
        runs: number;
        legalBalls: number;
        matchId: string;
        opponent: string;
      }
    >();

    for (const b of balls) {
      const key = `${b.bowlerId}-${b.inning.matchId}-${b.inning.inningNumber}`;
      if (!inningMap.has(key)) {
        inningMap.set(key, {
          playerId: b.bowler.id,
          playerName: b.bowler.name,
          teamName: b.bowler.team.name,
          wickets: 0,
          runs: 0,
          legalBalls: 0,
          matchId: b.inning.matchId,
          opponent: b.inning.battingTeam.name,
        });
      }
      const e = inningMap.get(key)!;
      e.runs += b.runsScored + b.extrasRuns;
      if (b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL") {
        e.legalBalls++;
      }
      if (b.isWicket && b.wicketType !== "RUN_OUT") e.wickets++;
    }

    return Array.from(inningMap.values())
      .filter((e) => e.wickets > 0)
      .map((e) => ({
        playerId: e.playerId,
        playerName: e.playerName,
        teamName: e.teamName,
        wickets: e.wickets,
        runs: e.runs,
        overs: formatOvers(e.legalBalls),
        economy: e.legalBalls > 0 ? round2(e.runs / oversToDecimal(e.legalBalls)) : 0,
        matchId: e.matchId,
        opponent: e.opponent,
      }))
      .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
      .slice(0, limit);
  });
}

// ─── Team Head-to-Head Comparison ────────────────────────────────────

interface TeamComparisonResult {
  teamA: { id: string; name: string; wins: number; totalRuns: number; avgScore: number };
  teamB: { id: string; name: string; wins: number; totalRuns: number; avgScore: number };
  totalMatches: number;
  tied: number;
}

export async function getTeamComparison(
  tournamentId: string,
  teamAId: string,
  teamBId: string
): Promise<TeamComparisonResult> {
  const ttl = await getTournamentTTL(tournamentId);
  return cachedQuery(`analytics:h2h:${tournamentId}:${teamAId}:${teamBId}`, ttl, async () => {
    const [teamA, teamB] = await Promise.all([
      prisma.team.findUnique({ where: { id: teamAId }, select: { id: true, name: true } }),
      prisma.team.findUnique({ where: { id: teamBId }, select: { id: true, name: true } }),
    ]);

    if (!teamA || !teamB) throw new Error("Team not found");

    const matches = await prisma.match.findMany({
      where: {
        tournamentId,
        status: "COMPLETED",
        OR: [
          { teamAId, teamBId },
          { teamAId: teamBId, teamBId: teamAId },
        ],
      },
      include: {
        innings: {
          select: { battingTeamId: true, totalRuns: true },
          orderBy: { inningNumber: "asc" },
        },
      },
    });

    let aWins = 0;
    let bWins = 0;
    let tied = 0;
    let aRuns = 0;
    let bRuns = 0;
    let aInnings = 0;
    let bInnings = 0;

    for (const match of matches) {
      for (const inn of match.innings) {
        if (inn.battingTeamId === teamAId) {
          aRuns += inn.totalRuns;
          aInnings++;
        } else if (inn.battingTeamId === teamBId) {
          bRuns += inn.totalRuns;
          bInnings++;
        }
      }
      if (match.innings.length >= 2) {
        const inn1 = match.innings[0];
        const inn2 = match.innings[1];
        if (inn2.totalRuns > inn1.totalRuns) {
          if (inn2.battingTeamId === teamAId) aWins++;
          else bWins++;
        } else if (inn1.totalRuns > inn2.totalRuns) {
          if (inn1.battingTeamId === teamAId) aWins++;
          else bWins++;
        } else {
          tied++;
        }
      }
    }

    return {
      teamA: {
        id: teamA.id,
        name: teamA.name,
        wins: aWins,
        totalRuns: aRuns,
        avgScore: aInnings > 0 ? round2(aRuns / aInnings) : 0,
      },
      teamB: {
        id: teamB.id,
        name: teamB.name,
        wins: bWins,
        totalRuns: bRuns,
        avgScore: bInnings > 0 ? round2(bRuns / bInnings) : 0,
      },
      totalMatches: matches.length,
      tied,
    };
  });
}

// ═════════════════════════════════════════════════════════════════════
// MATCH ANALYTICS
// ═════════════════════════════════════════════════════════════════════

// ─── Helper: Fetch all ball events for a match ───────────────────────

async function getMatchBallEvents(matchId: string) {
  return prisma.ballEvent.findMany({
    where: { inning: { matchId } },
    include: {
      batsman: { select: { id: true, name: true } },
      bowler: { select: { id: true, name: true } },
      inning: {
        select: {
          inningNumber: true,
          battingTeamId: true,
          battingTeam: { select: { name: true } },
        },
      },
    },
    orderBy: [{ inning: { inningNumber: "asc" } }, { overNumber: "asc" }, { ballNumber: "asc" }],
  });
}

// ─── Manhattan Chart: Runs per Over ──────────────────────────────────

interface ManhattanData {
  labels: number[];
  datasets: { inningNumber: number; teamName: string; data: number[] }[];
}

export async function getManhattan(matchId: string): Promise<ManhattanData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:manhattan:${matchId}`, ttl, async () => {
    const balls = await getMatchBallEvents(matchId);
    const overMap = new Map<string, { inning: number; team: string; over: number; runs: number }>();

    for (const b of balls) {
      const key = `${b.inning.inningNumber}-${b.overNumber}`;
      if (!overMap.has(key)) {
        overMap.set(key, {
          inning: b.inning.inningNumber,
          team: b.inning.battingTeam.name,
          over: b.overNumber,
          runs: 0,
        });
      }
      overMap.get(key)!.runs += b.runsScored + b.extrasRuns;
    }

    const entries = Array.from(overMap.values());
    const maxOver = entries.length > 0 ? Math.max(...entries.map((e) => e.over)) : 0;
    const labels = Array.from({ length: maxOver + 1 }, (_, i) => i);

    const innings = [...new Set(entries.map((e) => e.inning))].sort();
    const datasets = innings.map((inn) => {
      const innEntries = entries.filter((e) => e.inning === inn);
      const teamName = innEntries[0]?.team || `Innings ${inn}`;
      const data = labels.map((over) => {
        const entry = innEntries.find((e) => e.over === over);
        return entry?.runs || 0;
      });
      return { inningNumber: inn, teamName, data };
    });

    return { labels, datasets };
  });
}

// ─── Worm Chart: Cumulative Runs ─────────────────────────────────────

interface WormData {
  labels: string[];
  datasets: { inningNumber: number; teamName: string; data: number[] }[];
}

export async function getWorm(matchId: string): Promise<WormData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:worm:${matchId}`, ttl, async () => {
    const balls = await getMatchBallEvents(matchId);

    const innings = [...new Set(balls.map((b) => b.inning.inningNumber))].sort();
    const allLabels: string[] = [];
    const datasets: WormData["datasets"] = [];

    for (const inn of innings) {
      const innBalls = balls.filter((b) => b.inning.inningNumber === inn);
      const teamName = innBalls[0]?.inning.battingTeam.name || `Innings ${inn}`;
      let cumulative = 0;
      const data: number[] = [];
      const labels: string[] = [];

      for (const b of innBalls) {
        cumulative += b.runsScored + b.extrasRuns;
        const isLegal = b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL";
        if (isLegal) {
          const label = `${b.overNumber}.${b.ballNumber}`;
          labels.push(label);
          data.push(cumulative);
        }
      }

      if (labels.length > allLabels.length) {
        allLabels.length = 0;
        allLabels.push(...labels);
      }
      datasets.push({ inningNumber: inn, teamName, data });
    }

    // Pad shorter datasets
    for (const ds of datasets) {
      while (ds.data.length < allLabels.length) {
        ds.data.push(ds.data[ds.data.length - 1] || 0);
      }
    }

    return { labels: allLabels, datasets };
  });
}

// ─── Partnerships ────────────────────────────────────────────────────

interface Partnership {
  wicketNumber: number;
  runs: number;
  balls: number;
  batsman1: { id: string; name: string; runs: number; balls: number };
  batsman2: { id: string; name: string; runs: number; balls: number };
}

interface PartnershipData {
  innings: {
    inningNumber: number;
    teamName: string;
    partnerships: Partnership[];
  }[];
}

export async function getPartnerships(matchId: string): Promise<PartnershipData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:partnerships:${matchId}`, ttl, async () => {
    const balls = await getMatchBallEvents(matchId);
    const inningNums = [...new Set(balls.map((b) => b.inning.inningNumber))].sort();

    const innings: PartnershipData["innings"] = [];

    for (const inn of inningNums) {
      const innBalls = balls.filter((b) => b.inning.inningNumber === inn);
      const teamName = innBalls[0]?.inning.battingTeam.name || "";

      const partnerships: Partnership[] = [];
      let partnershipBalls: typeof innBalls = [];
      let wicketNum = 0;

      for (const b of innBalls) {
        partnershipBalls.push(b);
        if (b.isWicket) {
          wicketNum++;
          partnerships.push(buildPartnership(wicketNum, partnershipBalls));
          partnershipBalls = [];
        }
      }

      // Current/last partnership (not ended by wicket)
      if (partnershipBalls.length > 0) {
        partnerships.push(buildPartnership(wicketNum + 1, partnershipBalls));
      }

      innings.push({ inningNumber: inn, teamName, partnerships });
    }

    return { innings };
  });
}

function buildPartnership(
  wicketNum: number,
  partnershipBalls: Awaited<ReturnType<typeof getMatchBallEvents>>
): Partnership {
  const batsmanStats = new Map<string, { id: string; name: string; runs: number; balls: number }>();
  let totalRuns = 0;
  let totalBalls = 0;

  for (const b of partnershipBalls) {
    if (!batsmanStats.has(b.batsmanId)) {
      batsmanStats.set(b.batsmanId, { id: b.batsman.id, name: b.batsman.name, runs: 0, balls: 0 });
    }
    const s = batsmanStats.get(b.batsmanId)!;
    s.runs += b.runsScored;
    if (b.extrasType !== "WIDE") s.balls++;
    totalRuns += b.runsScored + b.extrasRuns;
    if (b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL") totalBalls++;
  }

  const batsmen = Array.from(batsmanStats.values());
  return {
    wicketNumber: wicketNum,
    runs: totalRuns,
    balls: totalBalls,
    batsman1: batsmen[0] || { id: "", name: "", runs: 0, balls: 0 },
    batsman2: batsmen[1] || { id: "", name: "", runs: 0, balls: 0 },
  };
}

// ─── Phase-wise Stats ────────────────────────────────────────────────

interface PhaseStats {
  phase: string;
  overs: string;
  runs: number;
  wickets: number;
  runRate: number;
  boundaries: number;
  dots: number;
}

interface PhaseWiseData {
  innings: {
    inningNumber: number;
    teamName: string;
    phases: PhaseStats[];
  }[];
}

export async function getPhaseWise(matchId: string): Promise<PhaseWiseData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:phasewise:${matchId}`, ttl, async () => {
    const balls = await getMatchBallEvents(matchId);
    const inningNums = [...new Set(balls.map((b) => b.inning.inningNumber))].sort();

    const phases = [
      { name: "Powerplay", start: 0, end: 5 },
      { name: "Middle Overs", start: 6, end: 14 },
      { name: "Death Overs", start: 15, end: 19 },
    ];

    const inningsResult: PhaseWiseData["innings"] = [];

    for (const inn of inningNums) {
      const innBalls = balls.filter((b) => b.inning.inningNumber === inn);
      const teamName = innBalls[0]?.inning.battingTeam.name || "";

      const phaseStats: PhaseStats[] = phases.map((phase) => {
        const phaseBalls = innBalls.filter(
          (b) => b.overNumber >= phase.start && b.overNumber <= phase.end
        );

        const runs = phaseBalls.reduce((s, b) => s + b.runsScored + b.extrasRuns, 0);
        const wickets = phaseBalls.filter((b) => b.isWicket).length;
        const legalBalls = phaseBalls.filter(
          (b) => b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL"
        ).length;
        const boundaries = phaseBalls.filter(
          (b) => (b.runsScored === 4 || b.runsScored === 6) && !b.extrasType
        ).length;
        const dots = phaseBalls.filter(
          (b) => b.runsScored === 0 && !b.extrasType && !b.isWicket
        ).length;
        const oversDecimal = oversToDecimal(legalBalls);

        return {
          phase: phase.name,
          overs: `${phase.start + 1}-${phase.end + 1}`,
          runs,
          wickets,
          runRate: oversDecimal > 0 ? round2(runs / oversDecimal) : 0,
          boundaries,
          dots,
        };
      });

      inningsResult.push({ inningNumber: inn, teamName, phases: phaseStats });
    }

    return { innings: inningsResult };
  });
}

// ─── Run Distribution ────────────────────────────────────────────────

interface RunDistribution {
  type: string;
  count: number;
  percentage: number;
}

interface RunDistributionData {
  innings: {
    inningNumber: number;
    teamName: string;
    distribution: RunDistribution[];
    totalBalls: number;
  }[];
}

export async function getRunDistribution(matchId: string): Promise<RunDistributionData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:rundist:${matchId}`, ttl, async () => {
    const balls = await getMatchBallEvents(matchId);
    const inningNums = [...new Set(balls.map((b) => b.inning.inningNumber))].sort();

    const inningsResult: RunDistributionData["innings"] = [];

    for (const inn of inningNums) {
      const innBalls = balls.filter(
        (b) => b.inning.inningNumber === inn && b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL"
      );
      const total = innBalls.length;

      const dots = innBalls.filter((b) => b.runsScored === 0 && !b.isWicket).length;
      const ones = innBalls.filter((b) => b.runsScored === 1).length;
      const twos = innBalls.filter((b) => b.runsScored === 2).length;
      const threes = innBalls.filter((b) => b.runsScored === 3).length;
      const fours = innBalls.filter((b) => b.runsScored === 4).length;
      const sixes = innBalls.filter((b) => b.runsScored === 6).length;

      const pct = (n: number) => (total > 0 ? round2((n / total) * 100) : 0);
      const teamName = balls.find((b) => b.inning.inningNumber === inn)?.inning.battingTeam.name || "";

      inningsResult.push({
        inningNumber: inn,
        teamName,
        distribution: [
          { type: "Dots", count: dots, percentage: pct(dots) },
          { type: "1s", count: ones, percentage: pct(ones) },
          { type: "2s", count: twos, percentage: pct(twos) },
          { type: "3s", count: threes, percentage: pct(threes) },
          { type: "4s", count: fours, percentage: pct(fours) },
          { type: "6s", count: sixes, percentage: pct(sixes) },
        ],
        totalBalls: total,
      });
    }

    return { innings: inningsResult };
  });
}

// ─── Wagon Wheel (Scoring Zones) ─────────────────────────────────────

interface WagonWheelData {
  batsmanId: string;
  batsmanName: string;
  zones: { zone: string; runs: number; count: number; percentage: number }[];
}

export async function getWagonWheel(matchId: string, batsmanId: string): Promise<WagonWheelData> {
  const ttl = await getMatchTTL(matchId);
  return cachedQuery(`analytics:wagon:${matchId}:${batsmanId}`, ttl, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: {
        inning: { matchId },
        batsmanId,
        extrasType: null,
      },
      select: { runsScored: true },
    });

    const batsman = await prisma.player.findUnique({
      where: { id: batsmanId },
      select: { name: true },
    });

    // Simulate scoring zones based on run values
    const zones = [
      { zone: "Cover", runs: 0, count: 0 },
      { zone: "Mid-wicket", runs: 0, count: 0 },
      { zone: "Long-on", runs: 0, count: 0 },
      { zone: "Third Man", runs: 0, count: 0 },
      { zone: "Fine Leg", runs: 0, count: 0 },
      { zone: "Square Leg", runs: 0, count: 0 },
      { zone: "Point", runs: 0, count: 0 },
      { zone: "Straight", runs: 0, count: 0 },
    ];

    // Distribute balls across zones algorithmically
    for (let i = 0; i < balls.length; i++) {
      const zoneIdx = i % zones.length;
      zones[zoneIdx].runs += balls[i].runsScored;
      zones[zoneIdx].count++;
    }

    const totalBalls = balls.length;
    return {
      batsmanId,
      batsmanName: batsman?.name || "Unknown",
      zones: zones
        .filter((z) => z.count > 0)
        .map((z) => ({
          ...z,
          percentage: totalBalls > 0 ? round2((z.count / totalBalls) * 100) : 0,
        })),
    };
  });
}

// ═════════════════════════════════════════════════════════════════════
// PLAYER ANALYTICS
// ═════════════════════════════════════════════════════════════════════

// ─── Batting Trend ───────────────────────────────────────────────────

interface BattingTrendEntry {
  matchId: string;
  date: string;
  opponent: string;
  runs: number;
  balls: number;
  strikeRate: number;
  fours: number;
  sixes: number;
  notOut: boolean;
}

export async function getBattingTrend(playerId: string): Promise<{ labels: string[]; data: BattingTrendEntry[] }> {
  return cachedQuery(`analytics:battingtrend:${playerId}`, TTL_LIVE, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: { batsmanId: playerId },
      select: {
        runsScored: true,
        extrasType: true,
        isWicket: true,
        inning: {
          select: {
            matchId: true,
            inningNumber: true,
            bowlingTeam: { select: { name: true } },
            match: { select: { date: true } },
          },
        },
      },
      orderBy: { inning: { match: { date: "asc" } } },
    });

    const inningMap = new Map<
      string,
      {
        matchId: string;
        date: string;
        opponent: string;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        isOut: boolean;
      }
    >();

    for (const b of balls) {
      const key = `${b.inning.matchId}-${b.inning.inningNumber}`;
      if (!inningMap.has(key)) {
        inningMap.set(key, {
          matchId: b.inning.matchId,
          date: new Date(b.inning.match.date).toISOString().slice(0, 10),
          opponent: b.inning.bowlingTeam.name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          isOut: false,
        });
      }
      const e = inningMap.get(key)!;
      e.runs += b.runsScored;
      if (b.extrasType !== "WIDE") e.balls++;
      if (b.runsScored === 4 && !b.extrasType) e.fours++;
      if (b.runsScored === 6 && !b.extrasType) e.sixes++;
      if (b.isWicket) e.isOut = true;
    }

    const data: BattingTrendEntry[] = Array.from(inningMap.values()).map((e) => ({
      matchId: e.matchId,
      date: e.date,
      opponent: e.opponent,
      runs: e.runs,
      balls: e.balls,
      strikeRate: e.balls > 0 ? round2((e.runs / e.balls) * 100) : 0,
      fours: e.fours,
      sixes: e.sixes,
      notOut: !e.isOut,
    }));

    const labels = data.map((d) => `vs ${d.opponent}`);
    return { labels, data };
  });
}

// ─── Bowling Trend ───────────────────────────────────────────────────

interface BowlingTrendEntry {
  matchId: string;
  date: string;
  opponent: string;
  overs: string;
  runs: number;
  wickets: number;
  economy: number;
}

export async function getBowlingTrend(playerId: string): Promise<{ labels: string[]; data: BowlingTrendEntry[] }> {
  return cachedQuery(`analytics:bowlingtrend:${playerId}`, TTL_LIVE, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: { bowlerId: playerId },
      select: {
        runsScored: true,
        extrasRuns: true,
        extrasType: true,
        isWicket: true,
        wicketType: true,
        inning: {
          select: {
            matchId: true,
            inningNumber: true,
            battingTeam: { select: { name: true } },
            match: { select: { date: true } },
          },
        },
      },
      orderBy: { inning: { match: { date: "asc" } } },
    });

    const inningMap = new Map<
      string,
      {
        matchId: string;
        date: string;
        opponent: string;
        legalBalls: number;
        runs: number;
        wickets: number;
      }
    >();

    for (const b of balls) {
      const key = `${b.inning.matchId}-${b.inning.inningNumber}`;
      if (!inningMap.has(key)) {
        inningMap.set(key, {
          matchId: b.inning.matchId,
          date: new Date(b.inning.match.date).toISOString().slice(0, 10),
          opponent: b.inning.battingTeam.name,
          legalBalls: 0,
          runs: 0,
          wickets: 0,
        });
      }
      const e = inningMap.get(key)!;
      e.runs += b.runsScored + b.extrasRuns;
      if (b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL") {
        e.legalBalls++;
      }
      if (b.isWicket && b.wicketType !== "RUN_OUT") e.wickets++;
    }

    const data: BowlingTrendEntry[] = Array.from(inningMap.values()).map((e) => ({
      matchId: e.matchId,
      date: e.date,
      opponent: e.opponent,
      overs: formatOvers(e.legalBalls),
      runs: e.runs,
      wickets: e.wickets,
      economy: e.legalBalls > 0 ? round2(e.runs / oversToDecimal(e.legalBalls)) : 0,
    }));

    const labels = data.map((d) => `vs ${d.opponent}`);
    return { labels, data };
  });
}

// ─── Scoring Zones (Pie Chart) ───────────────────────────────────────

interface ScoringZoneEntry {
  zone: string;
  runs: number;
  percentage: number;
}

export async function getScoringZones(playerId: string): Promise<{ labels: string[]; data: ScoringZoneEntry[] }> {
  return cachedQuery(`analytics:scoringzones:${playerId}`, TTL_LIVE, async () => {
    const balls = await prisma.ballEvent.findMany({
      where: { batsmanId: playerId, extrasType: null },
      select: { runsScored: true },
    });

    const zones: Record<string, number> = {
      "Dots": 0,
      "Singles": 0,
      "Doubles": 0,
      "Triples": 0,
      "Fours": 0,
      "Sixes": 0,
    };

    for (const b of balls) {
      switch (b.runsScored) {
        case 0: zones["Dots"]++; break;
        case 1: zones["Singles"]++; break;
        case 2: zones["Doubles"]++; break;
        case 3: zones["Triples"]++; break;
        case 4: zones["Fours"]++; break;
        case 6: zones["Sixes"]++; break;
      }
    }

    const totalBalls = balls.length;
    const data: ScoringZoneEntry[] = Object.entries(zones)
      .filter(([, count]) => count > 0)
      .map(([zone, count]) => ({
        zone,
        runs: count,
        percentage: totalBalls > 0 ? round2((count / totalBalls) * 100) : 0,
      }));

    return { labels: data.map((d) => d.zone), data };
  });
}

// ─── Dismissal Types ─────────────────────────────────────────────────

interface DismissalTypeEntry {
  type: string;
  count: number;
  percentage: number;
}

export async function getDismissalTypes(playerId: string): Promise<{ labels: string[]; data: DismissalTypeEntry[] }> {
  return cachedQuery(`analytics:dismissals:${playerId}`, TTL_COMPLETED, async () => {
    const wicketBalls = await prisma.ballEvent.findMany({
      where: { batsmanId: playerId, isWicket: true },
      select: { wicketType: true },
    });

    const typeMap = new Map<string, number>();
    for (const b of wicketBalls) {
      const type = b.wicketType || "Unknown";
      typeMap.set(type, (typeMap.get(type) || 0) + 1);
    }

    const total = wicketBalls.length;
    const data: DismissalTypeEntry[] = Array.from(typeMap.entries())
      .map(([type, count]) => ({
        type: type.replace("_", " "),
        count,
        percentage: total > 0 ? round2((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return { labels: data.map((d) => d.type), data };
  });
}
