import prismaMock from "./__mocks__/prisma";
import {
  schedule,
  listByTournament,
  getById,
  getScorecard,
  recordToss,
  startMatch,
  endMatch,
  getLive,
} from "../controllers/match.controller";
import { Response, NextFunction } from "express";
import { AuthRequest } from "../middleware/auth.middleware";

process.env.JWT_SECRET = "test-secret-key";

function mockReqResNext(overrides: Partial<AuthRequest> = {}) {
  const req = {
    body: {},
    headers: {},
    params: {},
    query: {},
    ...overrides,
  } as unknown as AuthRequest;

  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;

  const next: NextFunction = jest.fn();
  return { req, res, next };
}

describe("Match Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Schedule Match ────────────────────────────────────────────────

  describe("POST /api/tournaments/:tournamentId/matches", () => {
    it("should schedule a match between two teams", async () => {
      const tournament = {
        id: "t-1",
        name: "IPL",
        format: "T20" as const,
        overs: 20,
        startDate: new Date(),
        endDate: new Date(),
        venue: "Mumbai",
        status: "UPCOMING" as const,
        createdById: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const teams = [
        { id: "team-1", name: "MI", city: "Mumbai", logoUrl: null, tournamentId: "t-1" },
        { id: "team-2", name: "CSK", city: "Chennai", logoUrl: null, tournamentId: "t-1" },
      ];

      const match = {
        id: "match-1",
        tournamentId: "t-1",
        teamAId: "team-1",
        teamBId: "team-2",
        date: new Date("2026-04-10"),
        venue: "Wankhede",
        matchType: "LEAGUE" as const,
        status: "SCHEDULED" as const,
        tossWinner: null,
        tossDecision: null,
        result: null,
        motm: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        teamA: { id: "team-1", name: "MI", logoUrl: null },
        teamB: { id: "team-2", name: "CSK", logoUrl: null },
      };

      prismaMock.tournament.findUnique.mockResolvedValue(tournament);
      prismaMock.team.findMany.mockResolvedValue(teams as any);
      prismaMock.match.create.mockResolvedValue(match as any);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
        body: {
          teamAId: "team-1",
          teamBId: "team-2",
          date: "2026-04-10T00:00:00.000Z",
          venue: "Wankhede",
          matchType: "LEAGUE",
        },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await schedule(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Match scheduled successfully",
        })
      );
    });

    it("should reject if same team plays itself", async () => {
      const tournament = {
        id: "t-1",
        name: "IPL",
        format: "T20" as const,
        overs: 20,
        startDate: new Date(),
        endDate: new Date(),
        venue: "Mumbai",
        status: "UPCOMING" as const,
        createdById: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.tournament.findUnique.mockResolvedValue(tournament);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
        body: {
          teamAId: "team-1",
          teamBId: "team-1",
          date: "2026-04-10T00:00:00.000Z",
          venue: "Wankhede",
          matchType: "LEAGUE",
        },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await schedule(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 400,
          message: "Team A and Team B must be different teams.",
        })
      );
    });
  });

  // ─── List Matches ──────────────────────────────────────────────────

  describe("GET /api/tournaments/:tournamentId/matches", () => {
    it("should list matches in tournament", async () => {
      prismaMock.match.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
      });

      await listByTournament(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, data: [] })
      );
    });

    it("should filter by status", async () => {
      prismaMock.match.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
        query: { status: "LIVE" },
      });

      await listByTournament(req, res, next);

      expect(prismaMock.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: "LIVE" }),
        })
      );
    });
  });

  // ─── Get Match By ID ──────────────────────────────────────────────

  describe("GET /api/matches/:id", () => {
    it("should return match with scorecard", async () => {
      const match = {
        id: "match-1",
        tournamentId: "t-1",
        teamAId: "team-1",
        teamBId: "team-2",
        date: new Date(),
        venue: "Wankhede",
        matchType: "LEAGUE" as const,
        status: "COMPLETED" as const,
        tossWinner: "team-1",
        tossDecision: "BAT" as const,
        result: "MI won by 5 wickets",
        motm: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        tournament: { id: "t-1", name: "IPL", format: "T20", overs: 20 },
        teamA: { id: "team-1", name: "MI", logoUrl: null },
        teamB: { id: "team-2", name: "CSK", logoUrl: null },
        innings: [],
      };

      prismaMock.match.findUnique.mockResolvedValue(match as any);
      // Mock scorecard service - it queries innings with ball events
      prismaMock.inning.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({
        params: { id: "match-1" },
      });

      await getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 for non-existent match", async () => {
      prismaMock.match.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        params: { id: "nonexistent" },
      });

      await getById(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── Record Toss ───────────────────────────────────────────────────

  describe("POST /api/matches/:id/toss", () => {
    it("should record toss for scheduled match", async () => {
      const match = {
        id: "match-1",
        status: "SCHEDULED" as const,
        teamAId: "team-1",
        teamBId: "team-2",
        tournamentId: "t-1",
        tournament: { createdById: "user-1" },
        date: new Date(),
        venue: "W",
        matchType: "LEAGUE" as const,
        tossWinner: null,
        tossDecision: null,
        result: null,
        motm: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.match.findUnique.mockResolvedValue(match as any);
      prismaMock.match.update.mockResolvedValue({
        ...match,
        tossWinner: "team-1",
        tossDecision: "BAT",
      } as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "match-1" },
        body: { tossWinner: "team-1", tossDecision: "BAT" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await recordToss(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Toss recorded successfully",
        })
      );
    });

    it("should reject toss for non-SCHEDULED match", async () => {
      const match = {
        id: "match-1",
        status: "LIVE" as const,
        teamAId: "team-1",
        teamBId: "team-2",
        tournamentId: "t-1",
        tournament: { createdById: "user-1" },
        date: new Date(),
        venue: "W",
        matchType: "LEAGUE" as const,
        tossWinner: "team-1",
        tossDecision: "BAT" as const,
        result: null,
        motm: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.match.findUnique.mockResolvedValue(match as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "match-1" },
        body: { tossWinner: "team-1", tossDecision: "BAT" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await recordToss(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 400 })
      );
    });

    it("should reject toss winner not in match", async () => {
      const match = {
        id: "match-1",
        status: "SCHEDULED" as const,
        teamAId: "team-1",
        teamBId: "team-2",
        tournamentId: "t-1",
        tournament: { createdById: "user-1" },
        date: new Date(),
        venue: "W",
        matchType: "LEAGUE" as const,
        tossWinner: null,
        tossDecision: null,
        result: null,
        motm: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.match.findUnique.mockResolvedValue(match as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "match-1" },
        body: { tossWinner: "team-99", tossDecision: "BAT" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await recordToss(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 400,
          message: "Toss winner must be one of the match teams.",
        })
      );
    });
  });

  // ─── Get Live Matches ──────────────────────────────────────────────

  describe("GET /api/matches/live", () => {
    it("should return all live matches", async () => {
      prismaMock.match.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({});

      await getLive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(prismaMock.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: "LIVE" },
        })
      );
    });
  });

  // ─── Get Match Scorecard ───────────────────────────────────────────

  describe("GET /api/matches/:id/scorecard", () => {
    it("should return full scorecard for an existing match", async () => {
      prismaMock.match.findUnique.mockResolvedValue({
        id: "match-1",
        result: null,
        innings: [],
      } as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "match-1" },
      });

      await getScorecard(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            matchId: "match-1",
            innings: [],
          }),
        })
      );
    });

    it("should return 404 when match is not found", async () => {
      prismaMock.match.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        params: { id: "missing" },
      });

      await getScorecard(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });
});
