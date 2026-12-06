// ─── Enums ───────────────────────────────────────────────────────────

export type TournamentFormat = "T20" | "ODI" | "TEST" | "CUSTOM";
export type TournamentStatus = "UPCOMING" | "ONGOING" | "COMPLETED";
export type PlayerRole = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type MatchType = "LEAGUE" | "QUARTER_FINAL" | "SEMI_FINAL" | "FINAL";
export type MatchStatus = "SCHEDULED" | "LIVE" | "COMPLETED" | "ABANDONED";
export type TossDecision = "BAT" | "BOWL";

// ─── Player Profile (New Schema) ────────────────────────────────────

export interface PlayerStatsData {
  id: string;
  matchesPlayed: number;
  innings: number;
  totalRuns: number;
  highScore: number;
  battingAvg: number;
  strikeRate: number;
  fifties: number;
  hundreds: number;
  fours: number;
  sixes: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  bowlingAvg: number;
  economyRate: number;
  bestBowling: string;
  fiveWickets: number;
  catches: number;
  runOuts: number;
  stumpings: number;
}

export interface PlayerProfileData {
  id: string;
  uid: string;
  name: string;
  photoUrl: string | null;
  dateOfBirth: string | null;
  city: string | null;
  jerseyNo: number | null;
  role: PlayerRole | null;
  teamId: string | null;
  createdAt: string;
  updatedAt: string;
  stats: PlayerStatsData | null;
  team: {
    id: string;
    name: string;
    city: string;
    logoUrl: string | null;
    tournament: {
      id: string;
      name: string;
      format: TournamentFormat;
    };
  } | null;
}



export interface Tournament {
  id: string;
  name: string;
  format: TournamentFormat;
  overs: number;
  startDate: string;
  endDate: string;
  venue: string;
  status: TournamentStatus;
  createdAt: string;
  updatedAt: string;
  createdById: string;
  createdBy?: { id: string; name: string; email: string };
  teams?: Team[];
  matches?: Match[];
  _count?: { teams: number; matches: number };
  pointsTable?: PointsTableEntry[];
  stats?: TournamentStats;
}

export interface Team {
  id: string;
  name: string;
  logoUrl: string | null;
  city: string;
  tournamentId: string;
  tournament?: { id: string; name: string; format: TournamentFormat };
  players?: Player[];
  _count?: { players: number; matchesAsTeamA: number; matchesAsTeamB: number };
}

export interface Player {
  id: string;
  name: string;
  photoUrl: string | null;
  role: PlayerRole;
  jerseyNo: number;
  teamId: string;
  team?: {
    id: string;
    name: string;
    logoUrl: string | null;
    tournament?: { id: string; name: string };
  };
  stats?: PlayerCareerStats;
}

export interface Match {
  id: string;
  date: string;
  venue: string;
  matchType: MatchType;
  status: MatchStatus;
  tossWinner: string | null;
  tossDecision: TossDecision | null;
  result: string | null;
  motm: string | null;
  tournamentId: string;
  teamAId: string;
  teamBId: string;
  teamA?: { id: string; name: string; logoUrl: string | null };
  teamB?: { id: string; name: string; logoUrl: string | null };
  innings?: InningSummary[];
}

export interface InningSummary {
  id: string;
  inningNumber: number;
  battingTeamId: string;
  totalRuns: number;
  totalWickets: number;
  totalOvers: number;
}

// ─── Stats ───────────────────────────────────────────────────────────

export interface BattingStats {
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

export interface BowlingStats {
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

export interface PointsTableEntry {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
}

export interface TournamentStats {
  totalMatches: number;
  completedMatches: number;
  totalRuns: number;
  totalWickets: number;
  highestTotal?: { runs: number; wickets: number; teamName: string; matchId: string };
  topRunScorers: TopRunScorer[];
  topWicketTakers: TopWicketTaker[];
}

export interface TopRunScorer {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
}

export interface TopWicketTaker {
  playerId: string;
  playerName: string;
  teamName: string;
  matches: number;
  wickets: number;
  average: number;
  economy: number;
}

// ─── API Response Wrappers ───────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface UploadResponse {
  success: boolean;
  message: string;
  data: {
    url: string;
    publicId: string;
  };
}

// ─── Live Scoring Types ──────────────────────────────────────────────

export type ExtrasType = "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE" | "PENALTY";
export type WicketType =
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED_HURT"
  | "TIMED_OUT"
  | "OBSTRUCTING";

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
  batsmenOnCrease: {
    id: string;
    name: string;
    runs: number;
    balls: number;
  }[];
  currentBowler: {
    id: string;
    name: string;
    overs: string;
    runs: number;
    wickets: number;
  } | null;
  lastBall: {
    runs: number;
    extras: string | null;
    isWicket: boolean;
    description: string;
  } | null;
  recentOvers: string[];
}

export interface BallEventInput {
  batsmanId: string;
  bowlerId: string;
  runsScored: number;
  extrasType: ExtrasType | null;
  extrasRuns: number;
  isWicket: boolean;
  wicketType: WicketType | null;
  fielderId: string | null;
}

export interface BattingCardEntry {
  batsmanId: string;
  batsmanName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  howOut: string;
  bowlerName: string | null;
}

export interface BowlingCardEntry {
  bowlerId: string;
  bowlerName: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
}

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
  total: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  over: string;
  batsmanName: string;
}

export interface OverSummary {
  overNumber: number;
  bowlerName: string;
  runs: number;
  wickets: number;
  events: string[];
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
  currentPartnership: {
    runs: number;
    balls: number;
    batsman1: string;
    batsman2: string;
  } | null;
  overSummary: OverSummary[];
}

export interface MatchScorecard {
  matchId: string;
  innings: InningScorecard[];
  result: string | null;
}
