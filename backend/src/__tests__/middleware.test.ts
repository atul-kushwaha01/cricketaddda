import { verifyToken, requireRole } from "../middleware/auth.middleware";
import { ApiError } from "../middleware/errorHandler";
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test-secret-key";

function mockReqResNext(overrides: Partial<Request> = {}) {
  const req = {
    headers: {},
    ...overrides,
  } as unknown as Request;

  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;

  const next: NextFunction = jest.fn();
  return { req, res, next };
}

describe("Auth Middleware", () => {
  // ─── verifyToken ───────────────────────────────────────────────────

  describe("verifyToken", () => {
    it("should attach user to request with valid token", () => {
      const token = jwt.sign(
        { userId: "user-1", role: "ADMIN" },
        process.env.JWT_SECRET!,
        { expiresIn: "1h" }
      );

      const { req, res, next } = mockReqResNext({
        headers: { authorization: `Bearer ${token}` },
      });

      verifyToken(req as any, res, next);

      expect(next).toHaveBeenCalledWith();
      expect((req as any).user).toEqual(
        expect.objectContaining({
          userId: "user-1",
          role: "ADMIN",
        })
      );
    });

    it("should reject request with no authorization header", () => {
      const { req, res, next } = mockReqResNext({});

      verifyToken(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
          message: "Access denied. No token provided.",
        })
      );
    });

    it("should reject request with invalid token format", () => {
      const { req, res, next } = mockReqResNext({
        headers: { authorization: "InvalidFormat token123" },
      });

      verifyToken(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 401 })
      );
    });

    it("should reject request with expired token", () => {
      const token = jwt.sign(
        { userId: "user-1", role: "ADMIN" },
        process.env.JWT_SECRET!,
        { expiresIn: "0s" }
      );

      // Wait a moment for the token to expire
      const { req, res, next } = mockReqResNext({
        headers: { authorization: `Bearer ${token}` },
      });

      verifyToken(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
          message: "Invalid or expired token.",
        })
      );
    });

    it("should reject request with tampered token", () => {
      const token = jwt.sign(
        { userId: "user-1", role: "ADMIN" },
        "wrong-secret",
        { expiresIn: "1h" }
      );

      const { req, res, next } = mockReqResNext({
        headers: { authorization: `Bearer ${token}` },
      });

      verifyToken(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 401 })
      );
    });
  });

  // ─── requireRole ───────────────────────────────────────────────────

  describe("requireRole", () => {
    it("should allow user with matching role", () => {
      const middleware = requireRole(["ADMIN", "PLAYER"]);

      const { req, res, next } = mockReqResNext({});
      (req as any).user = { userId: "user-1", role: "ADMIN" };

      middleware(req as any, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("should reject user with non-matching role", () => {
      const middleware = requireRole(["ADMIN"]);

      const { req, res, next } = mockReqResNext({});
      (req as any).user = { userId: "user-1", role: "PLAYER" };

      middleware(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403,
          message: expect.stringContaining("ADMIN"),
        })
      );
    });

    it("should reject unauthenticated user", () => {
      const middleware = requireRole(["ADMIN"]);

      const { req, res, next } = mockReqResNext({});

      middleware(req as any, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 401,
          message: "Authentication required.",
        })
      );
    });

    it("should allow PLAYER role when included in allowed roles", () => {
      const middleware = requireRole(["PLAYER", "ADMIN"]);

      const { req, res, next } = mockReqResNext({});
      (req as any).user = { userId: "player-1", role: "PLAYER" };

      middleware(req as any, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});

// ─── Error Handler ───────────────────────────────────────────────────

describe("Error Handler", () => {
  describe("ApiError", () => {
    it("should create error with status code and message", () => {
      const error = new ApiError(404, "Not found");
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe("Not found");
      expect(error.isOperational).toBe(true);
    });

    it("should support non-operational errors", () => {
      const error = new ApiError(500, "Internal error", false);
      expect(error.isOperational).toBe(false);
    });

    it("should extend Error class", () => {
      const error = new ApiError(400, "Bad request");
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(ApiError);
    });
  });
});
