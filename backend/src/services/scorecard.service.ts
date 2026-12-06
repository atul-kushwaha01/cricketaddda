import prisma from "../utils/prisma";

// ─── Types ───────────────────────────────────────────────────────────

interface BattingCardEntry {
  batsmanId: string;
  batsmanName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  howOut: string; // "not out", "b Bumrah", "c Kohli b Bumrah", etc.
  bowlerName: string | null;
}

interface BowlingCardEntry {
  bowlerId: string;
  bowlerName: string;
  overs: string; // "4.0", "3.2"
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
}

interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
  total: number;
}

interface FallOfWicket {
  wicketNumber: number;
  score: number;
  over: string;
  batsmanName: string;
}

interface PartnershipInfo {
  runs: number;
  balls: number;
  batsman1: string;
  batsman2: string;
}

interface OverSummary {
  overNumber: number;
  bowlerName: string;
  runs: number;
  wickets: number;
  events: string[]; // e.g. ["1", "4", "W", "0", "6", "2"]
}

export interface InningScorecard {
  inningNumber: number;
  battingTeamId: string;
  battingTeamName: string;
  bowlingTeamId: string;
  bowlingTeamName: string;
  totalRuns: number;
  totalWickets: number;
  totalOvers: string;
  battingCard: BattingCardEntry[];
  bowlingCard: BowlingCardEntry[];
  extras: ExtrasBreakdown;
  fallOfWickets: FallOfWicket[];
  currentPartnership: PartnershipInfo | null;
  overSummary: OverSummary[];
}

export interface MatchScorecard {
  matchId: string;
  innings: InningScorecard[];
  result: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────

function formatOvers(totalBalls: number): string {
  const completedOvers = Math.floor(totalBalls / 6);
  const remainingBalls = totalBalls % 6;
  return remainingBalls === 0
    ? `${completedOvers}.0`
    : `${completedOvers}.${remainingBalls}`;
}

function oversToNumber(totalBalls: number): number {
  return totalBalls / 6;
}

// ─── Build Inning Scorecard ──────────────────────────────────────────

export async function buildInningScorecard(
  inningId: string
): Promise<InningScorecard | null> {
  const inning = await prisma.inning.findUnique({
    where: { id: inningId },
    include: {
      battingTeam: { select: { id: true, name: true } },
      bowlingTeam: { select: { id: true, name: true } },
    },
  });
  if (!inning) return null;

  const ballEvents = await prisma.ballEvent.findMany({
    where: { inningId },
    include: {
      batsman: { select: { id: true, name: true } },
      bowler: { select: { id: true, name: true } },
      fielder: { select: { id: true, name: true } },
    },
    orderBy: [{ overNumber: "asc" }, { ballNumber: "asc" }],
  });

  // ── Batting Card ─────────────────────────────────────────────────
  const batsmanMap = new Map<
    string,
    {
      id: string;
      name: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      isOut: boolean;
      howOut: string;
      bowlerName: string | null;
    }
  >();

  for (const ball of ballEvents) {
    const key = ball.batsmanId;
    if (!batsmanMap.has(key)) {
      batsmanMap.set(key, {
        id: ball.batsman.id,
        name: ball.batsman.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        howOut: "not out",
        bowlerName: null,
      });
    }
    const entry = batsmanMap.get(key)!;

    // Count ball faced (not wides)
    if (ball.extrasType !== "WIDE") {
      entry.balls += 1;
    }

    entry.runs += ball.runsScored;
    if (ball.runsScored === 4 && !ball.extrasType) entry.fours++;
    if (ball.runsScored === 6 && !ball.extrasType) entry.sixes++;

    if (ball.isWicket) {
      entry.isOut = true;
      entry.bowlerName = ball.bowler.name;

      switch (ball.wicketType) {
        case "BOWLED":
          entry.howOut = `b ${ball.bowler.name}`;
          break;
        case "CAUGHT":
          entry.howOut = ball.fielder
            ? `c ${ball.fielder.name} b ${ball.bowler.name}`
            : `c & b ${ball.bowler.name}`;
          break;
        case "LBW":
          entry.howOut = `lbw b ${ball.bowler.name}`;
          break;
        case "RUN_OUT":
          entry.howOut = ball.fielder
            ? `run out (${ball.fielder.name})`
            : "run out";
          entry.bowlerName = null; // no bowler credit
          break;
        case "STUMPED":
          entry.howOut = ball.fielder
            ? `st ${ball.fielder.name} b ${ball.bowler.name}`
            : `st b ${ball.bowler.name}`;
          break;
        case "HIT_WICKET":
          entry.howOut = `hit wicket b ${ball.bowler.name}`;
          break;
        case "RETIRED_HURT":
          entry.howOut = "retired hurt";
          entry.bowlerName = null;
          break;
        default:
          entry.howOut = "out";
      }
    }
  }

  const battingCard: BattingCardEntry[] = Array.from(batsmanMap.values()).map(
    (b) => ({
      batsmanId: b.id,
      batsmanName: b.name,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      strikeRate: b.balls > 0 ? Math.round((b.runs / b.balls) * 100 * 100) / 100 : 0,
      howOut: b.howOut,
      bowlerName: b.bowlerName,
    })
  );

  // ── Bowling Card ─────────────────────────────────────────────────
  const bowlerMap = new Map<
    string,
    {
      id: string;
      name: string;
      balls: number;
      runs: number;
      wickets: number;
      dots: number;
      maidenTracker: Map<number, { runs: number }>;
    }
  >();

  for (const ball of ballEvents) {
    const key = ball.bowlerId;
    if (!bowlerMap.has(key)) {
      bowlerMap.set(key, {
        id: ball.bowler.id,
        name: ball.bowler.name,
        balls: 0,
        runs: 0,
        wickets: 0,
        dots: 0,
        maidenTracker: new Map(),
      });
    }
    const entry = bowlerMap.get(key)!;

    // Legal delivery (not wide, not no-ball)
    const isLegal = !ball.extrasType || (ball.extrasType !== "WIDE" && ball.extrasType !== "NO_BALL");
    if (isLegal) {
      entry.balls += 1;
    }

    const runsFromBall = ball.runsScored + ball.extrasRuns;
    entry.runs += runsFromBall;

    if (runsFromBall === 0 && isLegal) entry.dots++;
    if (ball.isWicket && ball.wicketType !== "RUN_OUT") entry.wickets++;

    // Track runs per over for maiden detection
    if (!entry.maidenTracker.has(ball.overNumber)) {
      entry.maidenTracker.set(ball.overNumber, { runs: 0 });
    }
    entry.maidenTracker.get(ball.overNumber)!.runs += runsFromBall;
  }

  const bowlingCard: BowlingCardEntry[] = Array.from(bowlerMap.values()).map(
    (b) => {
      const maidens = Array.from(b.maidenTracker.values()).filter(
        (o) => o.runs === 0
      ).length;
      const oversNum = oversToNumber(b.balls);

      return {
        bowlerId: b.id,
        bowlerName: b.name,
        overs: formatOvers(b.balls),
        maidens,
        runs: b.runs,
        wickets: b.wickets,
        economy: oversNum > 0 ? Math.round((b.runs / oversNum) * 100) / 100 : 0,
        dots: b.dots,
      };
    }
  );

  // ── Extras ───────────────────────────────────────────────────────
  const extras: ExtrasBreakdown = {
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    penalties: 0,
    total: 0,
  };

  for (const ball of ballEvents) {
    if (ball.extrasType && ball.extrasRuns > 0) {
      switch (ball.extrasType) {
        case "WIDE":
          extras.wides += ball.extrasRuns;
          break;
        case "NO_BALL":
          extras.noBalls += ball.extrasRuns;
          break;
        case "BYE":
          extras.byes += ball.extrasRuns;
          break;
        case "LEG_BYE":
          extras.legByes += ball.extrasRuns;
          break;
        case "PENALTY":
          extras.penalties += ball.extrasRuns;
          break;
      }
    }
  }
  extras.total = extras.wides + extras.noBalls + extras.byes + extras.legByes + extras.penalties;

  // ── Fall of Wickets ──────────────────────────────────────────────
  const fallOfWickets: FallOfWicket[] = [];
  let runningTotal = 0;
  let wicketCount = 0;

  for (const ball of ballEvents) {
    runningTotal += ball.runsScored + ball.extrasRuns;
    if (ball.isWicket) {
      wicketCount++;
      fallOfWickets.push({
        wicketNumber: wicketCount,
        score: runningTotal,
        over: formatOvers(
          ballEvents
            .filter(
              (b) =>
                (b.overNumber < ball.overNumber ||
                  (b.overNumber === ball.overNumber && b.ballNumber <= ball.ballNumber)) &&
                b.extrasType !== "WIDE" &&
                b.extrasType !== "NO_BALL"
            ).length
        ),
        batsmanName: ball.batsman.name,
      });
    }
  }

  // ── Current Partnership ──────────────────────────────────────────
  let currentPartnership: PartnershipInfo | null = null;

  // Find last wicket index
  const lastWicketIdx = ballEvents.reduce(
    (lastIdx, b, i) => (b.isWicket ? i : lastIdx),
    -1
  );

  const partnershipBalls =
    lastWicketIdx >= 0
      ? ballEvents.slice(lastWicketIdx + 1)
      : ballEvents;

  if (partnershipBalls.length > 0) {
    const batsmenInPartnership = new Set(partnershipBalls.map((b) => b.batsman.name));
    const names = Array.from(batsmenInPartnership);
    currentPartnership = {
      runs: partnershipBalls.reduce((s, b) => s + b.runsScored + b.extrasRuns, 0),
      balls: partnershipBalls.filter(
        (b) => b.extrasType !== "WIDE"
      ).length,
      batsman1: names[0] || "",
      batsman2: names[1] || "",
    };
  }

  // ── Over-by-Over Summary ─────────────────────────────────────────
  const overMap = new Map<
    number,
    { bowlerName: string; runs: number; wickets: number; events: string[] }
  >();

  for (const ball of ballEvents) {
    if (!overMap.has(ball.overNumber)) {
      overMap.set(ball.overNumber, {
        bowlerName: ball.bowler.name,
        runs: 0,
        wickets: 0,
        events: [],
      });
    }
    const entry = overMap.get(ball.overNumber)!;
    const totalRuns = ball.runsScored + ball.extrasRuns;
    entry.runs += totalRuns;
    if (ball.isWicket) entry.wickets++;

    // Build event string
    let eventStr: string;
    if (ball.isWicket) {
      eventStr = "W";
    } else if (ball.extrasType === "WIDE") {
      eventStr = `wd${ball.extrasRuns > 1 ? ball.extrasRuns : ""}`;
    } else if (ball.extrasType === "NO_BALL") {
      eventStr = `nb${totalRuns > 1 ? totalRuns : ""}`;
    } else if (ball.extrasType === "BYE") {
      eventStr = `b${ball.extrasRuns}`;
    } else if (ball.extrasType === "LEG_BYE") {
      eventStr = `lb${ball.extrasRuns}`;
    } else {
      eventStr = String(ball.runsScored);
    }
    entry.events.push(eventStr);
  }

  const overSummary: OverSummary[] = Array.from(overMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([overNumber, data]) => ({
      overNumber,
      bowlerName: data.bowlerName,
      runs: data.runs,
      wickets: data.wickets,
      events: data.events,
    }));

  // ── Total overs bowled (legal deliveries) ────────────────────────
  const totalLegalBalls = ballEvents.filter(
    (b) => b.extrasType !== "WIDE" && b.extrasType !== "NO_BALL"
  ).length;

  return {
    inningNumber: inning.inningNumber,
    battingTeamId: inning.battingTeam.id,
    battingTeamName: inning.battingTeam.name,
    bowlingTeamId: inning.bowlingTeam.id,
    bowlingTeamName: inning.bowlingTeam.name,
    totalRuns: inning.totalRuns,
    totalWickets: inning.totalWickets,
    totalOvers: formatOvers(totalLegalBalls),
    battingCard,
    bowlingCard,
    extras,
    fallOfWickets,
    currentPartnership,
    overSummary,
  };
}

// ─── Build Full Match Scorecard ──────────────────────────────────────

export async function buildScorecard(
  matchId: string
): Promise<MatchScorecard | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        orderBy: { inningNumber: "asc" },
        select: { id: true },
      },
    },
  });

  if (!match) return null;

  const inningsScorecards: InningScorecard[] = [];
  for (const inn of match.innings) {
    const sc = await buildInningScorecard(inn.id);
    if (sc) inningsScorecards.push(sc);
  }

  return {
    matchId,
    innings: inningsScorecards,
    result: match.result,
  };
}

// ─── Calculate Match Result ──────────────────────────────────────────

/**
 * Calculate the result string for a completed match.
 * Assumes 2 innings (limited-overs format).
 *
 * Logic:
 * - If chasing team's total > setting team: "Chasing team won by (10 - wicketsLost) wickets"
 * - If setting team's total > chasing team: "Setting team won by (runs difference) runs"
 * - If tied: "Match Tied"
 */
export async function calculateMatchResult(matchId: string): Promise<string> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teamA: { select: { name: true } },
      teamB: { select: { name: true } },
      innings: {
        orderBy: { inningNumber: "asc" },
        select: {
          inningNumber: true,
          battingTeamId: true,
          totalRuns: true,
          totalWickets: true,
        },
      },
    },
  });

  if (!match || match.innings.length < 2) {
    return "Result unavailable";
  }

  const firstInning = match.innings[0];
  const secondInning = match.innings[1];

  const firstTeamName =
    firstInning.battingTeamId === match.teamAId
      ? match.teamA.name
      : match.teamB.name;
  const secondTeamName =
    secondInning.battingTeamId === match.teamAId
      ? match.teamA.name
      : match.teamB.name;

  if (secondInning.totalRuns > firstInning.totalRuns) {
    const wicketsRemaining = 10 - secondInning.totalWickets;
    return `${secondTeamName} won by ${wicketsRemaining} wicket${wicketsRemaining !== 1 ? "s" : ""}`;
  } else if (firstInning.totalRuns > secondInning.totalRuns) {
    const runDifference = firstInning.totalRuns - secondInning.totalRuns;
    return `${firstTeamName} won by ${runDifference} run${runDifference !== 1 ? "s" : ""}`;
  } else {
    return "Match Tied";
  }
}
