import prisma from "../utils/prisma";

// ─── Types ───────────────────────────────────────────────────────────

interface PointsTableEntry {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number; // net run rate
}

interface BatsmanStat {
  playerId: string;
  playerName: string;
  teamName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

interface BowlerStat {
  playerId: string;
  playerName: string;
  teamName: string;
  wickets: number;
  runsConceded: number;
  oversBowled: number;
  economy: number;
}

// ─── Points Table ────────────────────────────────────────────────────

/**
 * Calculate the points table for a tournament.
 * Win = 2pts, Tie = 1pt, NR = 1pt, Loss = 0pts.
 */
export async function calculatePointsTable(
  tournamentId: string
): Promise<PointsTableEntry[]> {
  const teams = await prisma.team.findMany({
    where: { tournamentId },
    select: { id: true, name: true },
  });

  const matches = await prisma.match.findMany({
    where: {
      tournamentId,
      status: { in: ["COMPLETED", "ABANDONED"] },
    },
    include: {
      innings: {
        select: {
          battingTeamId: true,
          totalRuns: true,
          totalOvers: true,
          totalWickets: true,
        },
      },
    },
  });

  const table: Record<string, PointsTableEntry> = {};

  // Initialize entries
  for (const team of teams) {
    table[team.id] = {
      teamId: team.id,
      teamName: team.name,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      nrr: 0,
    };
  }

  // NRR tracking
  const nrrData: Record<string, { runsFor: number; oversFor: number; runsAgainst: number; oversAgainst: number }> = {};
  for (const team of teams) {
    nrrData[team.id] = { runsFor: 0, oversFor: 0, runsAgainst: 0, oversAgainst: 0 };
  }

  for (const match of matches) {
    const teamAId = match.teamAId;
    const teamBId = match.teamBId;

    if (!table[teamAId] || !table[teamBId]) continue;

    table[teamAId].played++;
    table[teamBId].played++;

    if (match.status === "ABANDONED") {
      table[teamAId].noResult++;
      table[teamBId].noResult++;
      table[teamAId].points += 1;
      table[teamBId].points += 1;
      continue;
    }

    // Get innings scores per team
    const teamARuns = match.innings
      .filter((i) => i.battingTeamId === teamAId)
      .reduce((sum, i) => sum + i.totalRuns, 0);
    const teamBRuns = match.innings
      .filter((i) => i.battingTeamId === teamBId)
      .reduce((sum, i) => sum + i.totalRuns, 0);
    const teamAOvers = match.innings
      .filter((i) => i.battingTeamId === teamAId)
      .reduce((sum, i) => sum + i.totalOvers, 0);
    const teamBOvers = match.innings
      .filter((i) => i.battingTeamId === teamBId)
      .reduce((sum, i) => sum + i.totalOvers, 0);

    // NRR data
    nrrData[teamAId].runsFor += teamARuns;
    nrrData[teamAId].oversFor += teamAOvers;
    nrrData[teamAId].runsAgainst += teamBRuns;
    nrrData[teamAId].oversAgainst += teamBOvers;

    nrrData[teamBId].runsFor += teamBRuns;
    nrrData[teamBId].oversFor += teamBOvers;
    nrrData[teamBId].runsAgainst += teamARuns;
    nrrData[teamBId].oversAgainst += teamAOvers;

    if (teamARuns > teamBRuns) {
      table[teamAId].won++;
      table[teamBId].lost++;
      table[teamAId].points += 2;
    } else if (teamBRuns > teamARuns) {
      table[teamBId].won++;
      table[teamAId].lost++;
      table[teamBId].points += 2;
    } else {
      table[teamAId].tied++;
      table[teamBId].tied++;
      table[teamAId].points += 1;
      table[teamBId].points += 1;
    }
  }

  // Calculate NRR
  for (const teamId of Object.keys(table)) {
    const d = nrrData[teamId];
    if (d.oversFor > 0 && d.oversAgainst > 0) {
      table[teamId].nrr =
        Math.round((d.runsFor / d.oversFor - d.runsAgainst / d.oversAgainst) * 1000) / 1000;
    }
  }

  // Sort: points desc, then NRR desc
  return Object.values(table).sort(
    (a, b) => b.points - a.points || b.nrr - a.nrr
  );
}

// ─── Fixture Generation ─────────────────────────────────────────────

export interface FixtureOptions {
  type: "ROUND_ROBIN" | "KNOCKOUT" | "CUSTOM" | "PLAYOFF";
  startDate?: string;      // ISO date for first match
  matchTime?: string;      // HH:mm format, e.g. "14:00"
  dayGap?: number;         // days between matches (default: auto)
  venue?: string;          // override venue per match
  customMatches?: { teamAId: string; teamBId: string; matchType?: string }[];  // for CUSTOM type
  qualifierCount?: number; // how many teams qualify for playoffs (default: 4)
}

/**
 * Generate round-robin fixtures (all vs all) for teams in a tournament.
 */
export async function generateRoundRobinFixtures(
  tournamentId: string
): Promise<{ matchesCreated: number }> {
  return generateFixturesAdvanced(tournamentId, { type: "ROUND_ROBIN" });
}

/**
 * Generate fixtures with advanced options.
 */
export async function generateFixturesAdvanced(
  tournamentId: string,
  options: FixtureOptions
): Promise<{ matchesCreated: number; matches: { teamA: string; teamB: string; date: Date; matchType: string }[] }> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { teams: true, matches: true },
  });

  if (!tournament) {
    throw new Error("Tournament not found");
  }

  if (tournament.teams.length < 2) {
    throw new Error("At least 2 teams are required to generate fixtures");
  }

  // Delete existing SCHEDULED matches of the relevant type before regenerating
  if (options.type === "PLAYOFF") {
    // Delete existing scheduled playoff matches (semi-final + final)
    await prisma.match.deleteMany({
      where: {
        tournamentId,
        matchType: { in: ["SEMI_FINAL", "FINAL"] },
        status: "SCHEDULED",
      },
    });
  } else {
    await prisma.match.deleteMany({
      where: {
        tournamentId,
        matchType: "LEAGUE",
        status: "SCHEDULED",
      },
    });
  }

  const teams = tournament.teams;
  const teamMap = new Map(teams.map((t) => [t.id, t.name]));

  // Determine match pairs based on type
  let pairs: { teamAId: string; teamBId: string; matchType: "LEAGUE" | "QUARTER_FINAL" | "SEMI_FINAL" | "FINAL" }[] = [];

  switch (options.type) {
    case "ROUND_ROBIN": {
      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          pairs.push({ teamAId: teams[i].id, teamBId: teams[j].id, matchType: "LEAGUE" });
        }
      }
      break;
    }

    case "KNOCKOUT": {
      // Shuffle teams for random seeding
      const shuffled = [...teams].sort(() => Math.random() - 0.5);
      const totalTeams = shuffled.length;

      if (totalTeams < 2) throw new Error("Need at least 2 teams for knockout");

      // For knockout: generate first round matches
      // If not a power of 2, some teams get byes (we just pair up available teams)
      const matchCount = Math.floor(totalTeams / 2);

      for (let i = 0; i < matchCount; i++) {
        let matchType: "LEAGUE" | "QUARTER_FINAL" | "SEMI_FINAL" | "FINAL" = "LEAGUE";
        if (matchCount === 1) matchType = "FINAL";
        else if (matchCount === 2) matchType = "SEMI_FINAL";
        else if (matchCount <= 4) matchType = "QUARTER_FINAL";

        pairs.push({
          teamAId: shuffled[i * 2].id,
          teamBId: shuffled[i * 2 + 1].id,
          matchType,
        });
      }
      break;
    }

    case "CUSTOM": {
      if (!options.customMatches || options.customMatches.length === 0) {
        throw new Error("Custom matches are required for CUSTOM fixture type");
      }
      // Validate all team IDs belong to this tournament
      const teamIds = new Set(teams.map((t) => t.id));
      for (const cm of options.customMatches) {
        if (!teamIds.has(cm.teamAId) || !teamIds.has(cm.teamBId)) {
          throw new Error("Invalid team ID in custom matches");
        }
        if (cm.teamAId === cm.teamBId) {
          throw new Error("A team cannot play against itself");
        }
        // Allow specifying match type per custom match (default: LEAGUE)
        const mt = (cm.matchType === "SEMI_FINAL" || cm.matchType === "FINAL" || cm.matchType === "QUARTER_FINAL")
          ? cm.matchType
          : "LEAGUE";
        pairs.push({ teamAId: cm.teamAId, teamBId: cm.teamBId, matchType: mt as any });
      }
      break;
    }

    case "PLAYOFF": {
      // Use points table to determine top teams
      const pointsTable = await calculatePointsTable(tournamentId);
      const qualifierCount = options.qualifierCount ?? 4;

      if (pointsTable.length < qualifierCount) {
        throw new Error(`Need at least ${qualifierCount} teams with league results for playoffs. Currently only ${pointsTable.length} teams in standings.`);
      }

      const qualifiedTeams = pointsTable.slice(0, qualifierCount);

      if (qualifierCount >= 4) {
        // Semi-final 1: 1st vs 4th
        pairs.push({
          teamAId: qualifiedTeams[0].teamId,
          teamBId: qualifiedTeams[3].teamId,
          matchType: "SEMI_FINAL",
        });
        // Semi-final 2: 2nd vs 3rd
        pairs.push({
          teamAId: qualifiedTeams[1].teamId,
          teamBId: qualifiedTeams[2].teamId,
          matchType: "SEMI_FINAL",
        });
        // Final: 1st vs 2nd as placeholder (admin updates after semis)
        pairs.push({
          teamAId: qualifiedTeams[0].teamId,
          teamBId: qualifiedTeams[1].teamId,
          matchType: "FINAL",
        });
      } else if (qualifierCount === 2) {
        // Direct final: 1st vs 2nd
        pairs.push({
          teamAId: qualifiedTeams[0].teamId,
          teamBId: qualifiedTeams[1].teamId,
          matchType: "FINAL",
        });
      }
      break;
    }

    default:
      throw new Error(`Unknown fixture type: ${options.type}`);
  }

  // Schedule matches with dates
  let scheduleStart: Date;

  if (options.type === "PLAYOFF") {
    // Playoffs must come after all league matches
    const lastLeagueMatch = await prisma.match.findFirst({
      where: {
        tournamentId,
        matchType: "LEAGUE",
      },
      orderBy: { date: "desc" },
      select: { date: true },
    });

    if (!lastLeagueMatch) {
      throw new Error("No league matches found. Generate league fixtures before scheduling playoffs.");
    }

    // Default: start playoffs after the last league match + dayGap
    const afterLeague = new Date(lastLeagueMatch.date);
    afterLeague.setDate(afterLeague.getDate() + (options.dayGap ?? 2));

    if (options.startDate) {
      const requested = new Date(options.startDate);
      // Ensure requested date is not before the last league match
      if (requested <= lastLeagueMatch.date) {
        throw new Error(
          `Playoff start date must be after the last league match (${lastLeagueMatch.date.toISOString().split("T")[0]}). ` +
          `Adjusted to ${afterLeague.toISOString().split("T")[0]}.`
        );
      }
      scheduleStart = requested;
    } else {
      scheduleStart = afterLeague;
    }
  } else {
    scheduleStart = options.startDate
      ? new Date(options.startDate)
      : new Date(tournament.startDate);
  }

  const endDate = new Date(tournament.endDate);

  // Parse match time (default 14:00)
  const [matchHour, matchMinute] = (options.matchTime || "14:00").split(":").map(Number);

  // Calculate day gap
  let dayGap = options.dayGap ?? 0;
  if (dayGap <= 0) {
    const totalDays = Math.max(
      1,
      Math.floor((endDate.getTime() - scheduleStart.getTime()) / (1000 * 60 * 60 * 24))
    );
    dayGap = Math.max(1, Math.floor(totalDays / pairs.length));
  }

  const matchVenue = options.venue || tournament.venue;

  const matchDataForReturn: { teamA: string; teamB: string; date: Date; matchType: string }[] = [];

  const matchData = pairs.map((pair, index) => {
    const matchDate = new Date(scheduleStart);
    matchDate.setDate(matchDate.getDate() + index * dayGap);
    matchDate.setHours(matchHour, matchMinute, 0, 0);

    // Clamp to endDate
    if (matchDate > endDate) matchDate.setTime(endDate.getTime());

    matchDataForReturn.push({
      teamA: teamMap.get(pair.teamAId) || "Unknown",
      teamB: teamMap.get(pair.teamBId) || "Unknown",
      date: matchDate,
      matchType: pair.matchType,
    });

    return {
      tournamentId,
      teamAId: pair.teamAId,
      teamBId: pair.teamBId,
      date: matchDate,
      venue: matchVenue,
      matchType: pair.matchType,
      status: "SCHEDULED" as const,
    };
  });

  await prisma.match.createMany({ data: matchData });

  return { matchesCreated: matchData.length, matches: matchDataForReturn };
}


// ─── Tournament Stats ────────────────────────────────────────────────

/**
 * Get aggregate statistics for a tournament:
 * top batsmen, top bowlers, most sixes, highest individual score.
 */
export async function getTournamentStats(tournamentId: string) {
  const matches = await prisma.match.findMany({
    where: { tournamentId },
    select: { id: true },
  });
  const matchIds = matches.map((m) => m.id);

  if (matchIds.length === 0) {
    return { topBatsmen: [], topBowlers: [], mostSixes: [], highestScore: null };
  }

  const innings = await prisma.inning.findMany({
    where: { matchId: { in: matchIds } },
    select: { id: true },
  });
  const inningIds = innings.map((i) => i.id);

  if (inningIds.length === 0) {
    return { topBatsmen: [], topBowlers: [], mostSixes: [], highestScore: null };
  }

  const ballEvents = await prisma.ballEvent.findMany({
    where: { inningId: { in: inningIds } },
    include: {
      batsman: { include: { team: { select: { name: true } } } },
      bowler: { include: { team: { select: { name: true } } } },
    },
  });

  // Aggregate batsman stats
  const batsmanMap = new Map<string, BatsmanStat>();
  for (const ball of ballEvents) {
    const key = ball.batsmanId;
    if (!batsmanMap.has(key)) {
      batsmanMap.set(key, {
        playerId: ball.batsmanId,
        playerName: ball.batsman.name,
        teamName: ball.batsman.team.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
      });
    }
    const stat = batsmanMap.get(key)!;
    stat.runs += ball.runsScored;
    stat.balls += 1;
    if (ball.runsScored === 4) stat.fours++;
    if (ball.runsScored === 6) stat.sixes++;
  }

  const topBatsmen = Array.from(batsmanMap.values())
    .map((s) => ({ ...s, strikeRate: s.balls > 0 ? Math.round((s.runs / s.balls) * 100 * 100) / 100 : 0 }))
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 10);

  // Aggregate bowler stats
  const bowlerMap = new Map<string, BowlerStat>();
  for (const ball of ballEvents) {
    const key = ball.bowlerId;
    if (!bowlerMap.has(key)) {
      bowlerMap.set(key, {
        playerId: ball.bowlerId,
        playerName: ball.bowler.name,
        teamName: ball.bowler.team.name,
        wickets: 0,
        runsConceded: 0,
        oversBowled: 0,
        economy: 0,
      });
    }
    const stat = bowlerMap.get(key)!;
    stat.runsConceded += ball.runsScored + ball.extrasRuns;
    if (ball.isWicket) stat.wickets++;
    stat.oversBowled += 1 / 6; // rough ball count
  }

  const topBowlers = Array.from(bowlerMap.values())
    .map((s) => ({
      ...s,
      oversBowled: Math.round(s.oversBowled * 10) / 10,
      economy: s.oversBowled > 0 ? Math.round((s.runsConceded / s.oversBowled) * 100) / 100 : 0,
    }))
    .sort((a, b) => b.wickets - a.wickets)
    .slice(0, 10);

  // Most sixes
  const mostSixes = Array.from(batsmanMap.values())
    .sort((a, b) => b.sixes - a.sixes)
    .slice(0, 10);

  // Highest individual score (per inning)
  const inningScores = new Map<string, { playerId: string; playerName: string; teamName: string; runs: number; inningId: string }>();
  for (const ball of ballEvents) {
    const key = `${ball.batsmanId}-${ball.inningId}`;
    if (!inningScores.has(key)) {
      inningScores.set(key, {
        playerId: ball.batsmanId,
        playerName: ball.batsman.name,
        teamName: ball.batsman.team.name,
        runs: 0,
        inningId: ball.inningId,
      });
    }
    inningScores.get(key)!.runs += ball.runsScored;
  }
  const highestScore =
    Array.from(inningScores.values()).sort((a, b) => b.runs - a.runs)[0] || null;

  return { topBatsmen, topBowlers, mostSixes, highestScore };
}
