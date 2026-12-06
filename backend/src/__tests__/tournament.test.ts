import prismaMock from "./__mocks__/prisma";
import {
  create,
  list,
  getById,
  update,
  remove,
} from "../controllers/tournament.controller";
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

describe("Tournament Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Create Tournament ─────────────────────────────────────────────

  describe("POST /api/tournaments", () => {
    const validTournament = {
      name: "IPL 2026",
      format: "T20",
      overs: 20,
      startDate: "2026-04-01T00:00:00.000Z",
      endDate: "2026-05-30T00:00:00.000Z",
      venue: "Mumbai",
    };

    it("should create a tournament successfully", async () => {
      const created = {
        id: "tournament-1",
        ...validTournament,
        startDate: new Date(validTournament.startDate),
        endDate: new Date(validTournament.endDate),
        status: "UPCOMING" as const,
        createdById: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.tournament.create.mockResolvedValue(created as any);

      const { req, res, next } = mockReqResNext({
        body: validTournament,
        user: { userId: "user-1", role: "ADMIN" },
      });

      await create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Tournament created successfully",
        })
      );
    });

    it("should return 401 when no auth user", async () => {
      const { req, res, next } = mockReqResNext({
        body: validTournament,
      });

      await create(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 401 })
      );
    });

    it("should return 400 for invalid tournament data", async () => {
      const { req, res, next } = mockReqResNext({
        body: { name: "" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ─── List Tournaments ──────────────────────────────────────────────

  describe("GET /api/tournaments", () => {
    it("should list tournaments with pagination", async () => {
      const tournaments = [
        {
          id: "t-1",
          name: "IPL 2026",
          format: "T20" as const,
          overs: 20,
          startDate: new Date(),
          endDate: new Date(),
          venue: "Mumbai",
          status: "UPCOMING" as const,
          createdById: "user-1",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      prismaMock.tournament.findMany.mockResolvedValue(tournaments as any);
      prismaMock.tournament.count.mockResolvedValue(1);

      const { req, res, next } = mockReqResNext({
        query: { page: "1", limit: "10" },
      });

      await list(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.any(Array),
          pagination: expect.objectContaining({
            total: 1,
            page: 1,
            limit: 10,
            totalPages: 1,
          }),
        })
      );
    });

    it("should handle filter by status", async () => {
      prismaMock.tournament.findMany.mockResolvedValue([]);
      prismaMock.tournament.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({
        query: { status: "ONGOING" },
      });

      await list(req, res, next);

      expect(prismaMock.tournament.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: "ONGOING" }),
        })
      );
    });

    it("should handle search by name", async () => {
      prismaMock.tournament.findMany.mockResolvedValue([]);
      prismaMock.tournament.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({
        query: { search: "IPL" },
      });

      await list(req, res, next);

      expect(prismaMock.tournament.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: "IPL", mode: "insensitive" },
          }),
        })
      );
    });
  });

  // ─── Get Tournament By ID ──────────────────────────────────────────

  describe("GET /api/tournaments/:id", () => {
    it("should return tournament with details", async () => {
      const tournament = {
        id: "t-1",
        name: "IPL 2026",
        format: "T20" as const,
        overs: 20,
        startDate: new Date(),
        endDate: new Date(),
        venue: "Mumbai",
        status: "UPCOMING" as const,
        createdById: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
        teams: [],
        matches: [],
        createdBy: { id: "user-1", name: "Admin", email: "admin@test.com" },
      };

      prismaMock.tournament.findUnique.mockResolvedValue(tournament as any);

      // Mock for points table and stats (these are service-level queries)
      prismaMock.match.findMany.mockResolvedValue([]);
      prismaMock.team.findMany.mockResolvedValue([]);
      prismaMock.ballEvent.groupBy.mockResolvedValue([] as any);

      const { req, res, next } = mockReqResNext({
        params: { id: "t-1" },
      });

      await getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("should return 404 for non-existent tournament", async () => {
      prismaMock.tournament.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        params: { id: "nonexistent" },
      });

      await getById(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 404 })
      );
    });
  });

  // ─── Update Tournament ─────────────────────────────────────────────

  describe("PUT /api/tournaments/:id", () => {
    it("should update tournament successfully", async () => {
      const existing = {
        id: "t-1",
        name: "Old Name",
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

      prismaMock.tournament.findUnique.mockResolvedValue(existing);
      prismaMock.tournament.update.mockResolvedValue({
        ...existing,
        name: "Updated Name",
      });

      const { req, res, next } = mockReqResNext({
        params: { id: "t-1" },
        body: { name: "Updated Name" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Tournament updated successfully",
        })
      );
    });

    it("should return 403 when non-owner tries to update", async () => {
      const existing = {
        id: "t-1",
        name: "Test",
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

      prismaMock.tournament.findUnique.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext({
        params: { id: "t-1" },
        body: { name: "Hacked Name" },
        user: { userId: "user-2", role: "ADMIN" },
      });

      await update(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403 })
      );
    });
  });

  // ─── Delete Tournament ─────────────────────────────────────────────

  describe("DELETE /api/tournaments/:id", () => {
    it("should delete tournament with cascade", async () => {
      const existing = {
        id: "t-1",
        name: "To Delete",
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

      prismaMock.tournament.findUnique.mockResolvedValue(existing);
      prismaMock.match.findMany.mockResolvedValue([]);
      prismaMock.team.findMany.mockResolvedValue([]);
      prismaMock.match.deleteMany.mockResolvedValue({ count: 0 });
      prismaMock.team.deleteMany.mockResolvedValue({ count: 0 });
      prismaMock.tournament.delete.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext({
        params: { id: "t-1" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await remove(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: expect.stringContaining("deleted"),
        })
      );
    });

    it("should cascade delete ball events and innings", async () => {
      const existing = {
        id: "t-1",
        name: "Full Tournament",
        format: "T20" as const,
        overs: 20,
        startDate: new Date(),
        endDate: new Date(),
        venue: "Mumbai",
        status: "COMPLETED" as const,
        createdById: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.tournament.findUnique.mockResolvedValue(existing);
      prismaMock.match.findMany.mockResolvedValue([
        { id: "m-1" },
        { id: "m-2" },
      ] as any);
      prismaMock.inning.findMany.mockResolvedValue([
        { id: "inn-1" },
        { id: "inn-2" },
      ] as any);
      prismaMock.ballEvent.deleteMany.mockResolvedValue({ count: 100 });
      prismaMock.inning.deleteMany.mockResolvedValue({ count: 2 });
      prismaMock.match.deleteMany.mockResolvedValue({ count: 2 });
      prismaMock.team.findMany.mockResolvedValue([
        { id: "team-1" },
        { id: "team-2" },
      ] as any);
      prismaMock.player.deleteMany.mockResolvedValue({ count: 22 });
      prismaMock.team.deleteMany.mockResolvedValue({ count: 2 });
      prismaMock.tournament.delete.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext({
        params: { id: "t-1" },
        user: { userId: "user-1", role: "ADMIN" },
      });

      await remove(req, res, next);

      expect(prismaMock.ballEvent.deleteMany).toHaveBeenCalled();
      expect(prismaMock.inning.deleteMany).toHaveBeenCalled();
      expect(prismaMock.player.deleteMany).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
