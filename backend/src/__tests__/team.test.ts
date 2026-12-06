import prismaMock from "./__mocks__/prisma";
import {
  create,
  listByTournament,
  getById,
  update,
  remove,
} from "../controllers/team.controller";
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

describe("Team Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Create Team ───────────────────────────────────────────────────

  describe("POST /api/tournaments/:tournamentId/teams", () => {
    it("should add a team to tournament", async () => {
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

      const team = {
        id: "team-1",
        name: "Mumbai Indians",
        city: "Mumbai",
        logoUrl: null,
        tournamentId: "t-1",
      };

      prismaMock.tournament.findUnique.mockResolvedValue(tournament);
      prismaMock.team.create.mockResolvedValue(team);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
        body: { name: "Mumbai Indians", city: "Mumbai" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Team added to tournament",
        })
      );
    });

    it("should return 404 if tournament not found", async () => {
      prismaMock.tournament.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "nonexistent" },
        body: { name: "Team A", city: "Delhi" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await create(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });

    it("should return 403 if non-creator tries to add team", async () => {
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
        body: { name: "Team A", city: "Delhi" },
        user: { userId: "user-2", role: "ADMIN" },
      });

      await create(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403 })
      );
    });
  });

  // ─── List Teams ────────────────────────────────────────────────────

  describe("GET /api/tournaments/:tournamentId/teams", () => {
    it("should list teams in tournament", async () => {
      const teams = [
        { id: "team-1", name: "MI", city: "Mumbai", logoUrl: null, tournamentId: "t-1" },
        { id: "team-2", name: "CSK", city: "Chennai", logoUrl: null, tournamentId: "t-1" },
      ];

      prismaMock.team.findMany.mockResolvedValue(teams as any);

      const { req, res, next } = mockReqResNext({
        params: { tournamentId: "t-1" },
      });

      await listByTournament(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.arrayContaining([
            expect.objectContaining({ name: "MI" }),
            expect.objectContaining({ name: "CSK" }),
          ]),
        })
      );
    });
  });

  // ─── Get Team By ID ────────────────────────────────────────────────

  describe("GET /api/teams/:id", () => {
    it("should return team with players", async () => {
      const team = {
        id: "team-1",
        name: "Mumbai Indians",
        city: "Mumbai",
        logoUrl: null,
        tournamentId: "t-1",
        players: [
          { id: "p-1", name: "Rohit Sharma", role: "BATSMAN", jerseyNo: 45 },
        ],
        tournament: { id: "t-1", name: "IPL", format: "T20" },
        _count: { players: 1, matchesAsTeamA: 0, matchesAsTeamB: 0 },
      };

      prismaMock.team.findUnique.mockResolvedValue(team as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "team-1" },
      });

      await getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            name: "Mumbai Indians",
            players: expect.any(Array),
          }),
        })
      );
    });

    it("should return 404 for non-existent team", async () => {
      prismaMock.team.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        params: { id: "nonexistent" },
      });

      await getById(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── Update Team ───────────────────────────────────────────────────

  describe("PUT /api/teams/:id", () => {
    it("should update team", async () => {
      const team = {
        id: "team-1",
        name: "MI",
        city: "Mumbai",
        logoUrl: null,
        tournamentId: "t-1",
        tournament: { createdById: "user-1" },
      };

      prismaMock.team.findUnique.mockResolvedValue(team as any);
      prismaMock.team.update.mockResolvedValue({
        ...team,
        name: "Mumbai Indians",
      } as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "team-1" },
        body: { name: "Mumbai Indians" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  // ─── Delete Team ───────────────────────────────────────────────────

  describe("DELETE /api/teams/:id", () => {
    it("should delete team and its players", async () => {
      const team = {
        id: "team-1",
        name: "MI",
        city: "Mumbai",
        logoUrl: null,
        tournamentId: "t-1",
        tournament: { createdById: "user-1" },
      };

      prismaMock.team.findUnique.mockResolvedValue(team as any);
      prismaMock.player.deleteMany.mockResolvedValue({ count: 11 });
      prismaMock.team.delete.mockResolvedValue(team as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "team-1" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await remove(req, res, next);

      expect(prismaMock.player.deleteMany).toHaveBeenCalledWith({
        where: { teamId: "team-1" },
      });
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
