import prismaMock from "./__mocks__/prisma";
import { register, login, me, logout } from "../controllers/auth.controller";
import { Response, NextFunction } from "express";
import { AuthRequest } from "../middleware/auth.middleware";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Set JWT_SECRET for tests
process.env.JWT_SECRET = "test-secret-key";

// Helper to create mock request/response/next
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

describe("Auth Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── Register ──────────────────────────────────────────────────────

  describe("POST /api/auth/register", () => {
    it("should register a new user successfully", async () => {
      const userData = {
        name: "Virat Kohli",
        email: "virat@test.com",
        password: "password123",
        role: "ADMIN", // Untrusted public input must not grant privileges.
      };

      const createdUser = {
        id: "user-1",
        name: "Virat Kohli",
        email: "virat@test.com",
        password: "$2a$12$hashedpwd",
        role: "PLAYER" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue(createdUser);

      const { req, res, next } = mockReqResNext({ body: userData });

      await register(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "User registered successfully",
          data: expect.objectContaining({
            user: expect.objectContaining({
              id: "user-1",
              name: "Virat Kohli",
              email: "virat@test.com",
              role: "PLAYER",
            }),
            token: expect.any(String),
          }),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("should return 400 for invalid input (missing email)", async () => {
      const { req, res, next } = mockReqResNext({
        body: { name: "Test", password: "password123" },
      });

      await register(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Validation failed",
        })
      );
    });

    it("should return 400 for short password", async () => {
      const { req, res, next } = mockReqResNext({
        body: { name: "Test", email: "test@test.com", password: "short" },
      });

      await register(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("should throw 409 if user already exists", async () => {
      const existingUser = {
        id: "user-1",
        name: "Existing",
        email: "virat@test.com",
        password: "hash",
        role: "PLAYER" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(existingUser);

      const { req, res, next } = mockReqResNext({
        body: {
          name: "Virat Kohli",
          email: "virat@test.com",
          password: "password123",
        },
      });

      await register(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 409,
          message: "A user with this email already exists.",
        })
      );
    });

    it("should always create a PLAYER when ADMIN is requested", async () => {
      const userData = {
        name: "Test User",
        email: "viewer@test.com",
        password: "password123",
      };

      const createdUser = {
        id: "user-2",
        name: "Test User",
        email: "viewer@test.com",
        password: "$2a$12$hashedpwd",
        role: "PLAYER" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue(createdUser);

      const { req, res, next } = mockReqResNext({ body: userData });

      await register(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(prismaMock.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            role: "PLAYER",
          }),
        })
      );
    });
  });

  // ─── Login ─────────────────────────────────────────────────────────

  describe("POST /api/auth/login", () => {
    it("should login successfully with correct credentials", async () => {
      const hashedPassword = await bcrypt.hash("password123", 12);
      const user = {
        id: "user-1",
        name: "Virat Kohli",
        email: "virat@test.com",
        password: hashedPassword,
        role: "ADMIN" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(user);

      const { req, res, next } = mockReqResNext({
        body: { email: "virat@test.com", password: "password123" },
      });

      await login(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: "Login successful",
          data: expect.objectContaining({
            token: expect.any(String),
            user: expect.objectContaining({ id: "user-1" }),
          }),
        })
      );
    });

    it("should return 401 for non-existent user", async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        body: { email: "nobody@test.com", password: "password123" },
      });

      await login(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
          message: "Invalid email or password.",
        })
      );
    });

    it("should return 401 for wrong password", async () => {
      const user = {
        id: "user-1",
        name: "Virat",
        email: "virat@test.com",
        password: await bcrypt.hash("correctpassword", 12),
        role: "ADMIN" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(user);

      const { req, res, next } = mockReqResNext({
        body: { email: "virat@test.com", password: "wrongpassword" },
      });

      await login(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
        })
      );
    });

    it("should return 400 for invalid email format", async () => {
      const { req, res, next } = mockReqResNext({
        body: { email: "not-an-email", password: "password123" },
      });

      await login(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ─── Me ────────────────────────────────────────────────────────────

  describe("GET /api/auth/me", () => {
    it("should return authenticated user profile", async () => {
      const user = {
        id: "user-1",
        name: "Virat Kohli",
        email: "virat@test.com",
        role: "ADMIN" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(user as any);

      const { req, res, next } = mockReqResNext({
        user: { userId: "user-1", role: "ADMIN" },
      });

      await me(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            user: expect.objectContaining({ id: "user-1" }),
          }),
        })
      );
    });

    it("should return 401 when no user is attached to request", async () => {
      const { req, res, next } = mockReqResNext({});

      await me(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
        })
      );
    });

    it("should return 404 when user not found in DB", async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        user: { userId: "nonexistent", role: "PLAYER" },
      });

      await me(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 404,
        })
      );
    });
  });

  // ─── Logout ────────────────────────────────────────────────────────

  describe("POST /api/auth/logout", () => {
    it("should return success message", async () => {
      const { req, res, next } = mockReqResNext({
        user: { userId: "user-1", role: "ADMIN" },
      });

      await logout(req, res, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: expect.stringContaining("Logged out"),
        })
      );
    });
  });

  // ─── JWT Token Verification ────────────────────────────────────────

  describe("JWT Token Generation & Verification", () => {
    it("should generate a valid JWT token on successful register", async () => {
      const createdUser = {
        id: "user-jwt-test",
        name: "JWT Test",
        email: "jwt@test.com",
        password: "$2a$12$hash",
        role: "PLAYER" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue(createdUser);

      const { req, res, next } = mockReqResNext({
        body: {
          name: "JWT Test",
          email: "jwt@test.com",
          password: "password123",
          role: "PLAYER",
        },
      });

      await register(req, res, next);

      const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
      const token = jsonCall.data.token;

      // Verify the token
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
      expect(decoded.userId).toBe("user-jwt-test");
      expect(decoded.role).toBe("PLAYER");
    });
  });
});
