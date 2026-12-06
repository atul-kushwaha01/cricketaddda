import { registerSchema, loginSchema } from "../utils/validation";
import {
  createTournamentSchema,
  updateTournamentSchema,
} from "../utils/tournament.validation";
import {
  createTeamSchema,
  createPlayerSchema,
} from "../utils/team-player.validation";
import { ballEventSchema } from "../utils/scoring.validation";

describe("Validation Schemas", () => {
  // ─── Auth Validation ───────────────────────────────────────────────

  describe("registerSchema", () => {
    it("should pass with valid data", () => {
      const result = registerSchema.safeParse({
        name: "Virat Kohli",
        email: "virat@test.com",
        password: "password123",
        role: "ADMIN",
      });
      expect(result.success).toBe(true);
    });

    it("should default role to PLAYER", () => {
      const result = registerSchema.safeParse({
        name: "Test User",
        email: "test@test.com",
        password: "password123",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.role).toBe("PLAYER");
      }
    });

    it("should reject short name", () => {
      const result = registerSchema.safeParse({
        name: "V",
        email: "v@test.com",
        password: "password123",
      });
      expect(result.success).toBe(false);
    });

    it("should reject invalid email", () => {
      const result = registerSchema.safeParse({
        name: "Valid Name",
        email: "not-email",
        password: "password123",
      });
      expect(result.success).toBe(false);
    });

    it("should reject short password", () => {
      const result = registerSchema.safeParse({
        name: "Valid Name",
        email: "valid@test.com",
        password: "1234567",
      });
      expect(result.success).toBe(false);
    });

    it("should reject invalid role", () => {
      const result = registerSchema.safeParse({
        name: "Valid Name",
        email: "valid@test.com",
        password: "password123",
        role: "SUPER_ADMIN",
      });
      expect(result.success).toBe(false);
    });

    it("should accept all valid roles", () => {
      for (const role of ["ADMIN", "PLAYER"]) {
        const result = registerSchema.safeParse({
          name: "Test",
          email: "test@test.com",
          password: "password123",
          role,
        });
        expect(result.success).toBe(true);
      }
    });
  });

  describe("loginSchema", () => {
    it("should pass with valid credentials", () => {
      const result = loginSchema.safeParse({
        email: "test@test.com",
        password: "password123",
      });
      expect(result.success).toBe(true);
    });

    it("should reject missing email", () => {
      const result = loginSchema.safeParse({
        password: "password123",
      });
      expect(result.success).toBe(false);
    });

    it("should reject empty password", () => {
      const result = loginSchema.safeParse({
        email: "test@test.com",
        password: "",
      });
      expect(result.success).toBe(false);
    });
  });

  // ─── Tournament Validation ─────────────────────────────────────────

  describe("createTournamentSchema", () => {
    const validTournament = {
      name: "IPL 2026",
      format: "T20",
      overs: 20,
      startDate: "2026-04-01T00:00:00.000Z",
      endDate: "2026-05-30T00:00:00.000Z",
      venue: "Mumbai",
    };

    it("should pass with valid tournament data", () => {
      const result = createTournamentSchema.safeParse(validTournament);
      expect(result.success).toBe(true);
    });

    it("should accept all valid formats", () => {
      for (const format of ["T20", "ODI", "TEST", "CUSTOM"]) {
        const result = createTournamentSchema.safeParse({
          ...validTournament,
          format,
        });
        expect(result.success).toBe(true);
      }
    });

    it("should reject invalid format", () => {
      const result = createTournamentSchema.safeParse({
        ...validTournament,
        format: "INVALID",
      });
      expect(result.success).toBe(false);
    });

    it("should reject missing name", () => {
      const { name, ...rest } = validTournament;
      const result = createTournamentSchema.safeParse(rest);
      expect(result.success).toBe(false);
    });
  });

  // ─── Team Validation ───────────────────────────────────────────────

  describe("createTeamSchema", () => {
    it("should pass with valid team data", () => {
      const result = createTeamSchema.safeParse({
        name: "Mumbai Indians",
        city: "Mumbai",
      });
      expect(result.success).toBe(true);
    });

    it("should reject empty name", () => {
      const result = createTeamSchema.safeParse({
        name: "",
        city: "Mumbai",
      });
      expect(result.success).toBe(false);
    });
  });

  // ─── Player Validation ─────────────────────────────────────────────

  describe("createPlayerSchema", () => {
    it("should pass with valid player data", () => {
      const result = createPlayerSchema.safeParse({
        name: "Rohit Sharma",
        role: "BATSMAN",
        jerseyNo: 45,
      });
      expect(result.success).toBe(true);
    });

    it("should accept all valid roles", () => {
      for (const role of ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]) {
        const result = createPlayerSchema.safeParse({
          name: "Player",
          role,
          jerseyNo: 1,
        });
        expect(result.success).toBe(true);
      }
    });

    it("should reject invalid player role", () => {
      const result = createPlayerSchema.safeParse({
        name: "Player",
        role: "FIELDER",
        jerseyNo: 1,
      });
      expect(result.success).toBe(false);
    });
  });

  // ─── Ball Event Validation ─────────────────────────────────────────

  describe("ballEventSchema", () => {
    it("should pass with basic ball data", () => {
      const result = ballEventSchema.safeParse({
        inningId: "inn-1",
        batsmanId: "player-1",
        bowlerId: "player-2",
        runsScored: 4,
      });
      expect(result.success).toBe(true);
    });

    it("should pass with wicket data", () => {
      const result = ballEventSchema.safeParse({
        inningId: "inn-1",
        batsmanId: "player-1",
        bowlerId: "player-2",
        runsScored: 0,
        isWicket: true,
        wicketType: "BOWLED",
      });
      expect(result.success).toBe(true);
    });

    it("should pass with extras", () => {
      const result = ballEventSchema.safeParse({
        inningId: "inn-1",
        batsmanId: "player-1",
        bowlerId: "player-2",
        runsScored: 0,
        extrasType: "WIDE",
        extrasRuns: 1,
      });
      expect(result.success).toBe(true);
    });

    it("should pass with PENALTY extras", () => {
      const result = ballEventSchema.safeParse({
        batsmanId: "player-1",
        bowlerId: "player-2",
        runsScored: 0,
        extrasType: "PENALTY",
        extrasRuns: 5,
      });
      expect(result.success).toBe(true);
    });
  });
});
