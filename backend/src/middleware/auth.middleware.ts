import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ApiError } from "./errorHandler";

/**
 * JWT payload shape.
 */
export interface JwtPayload {
  userId: string;
  role: string;
}

/**
 * Extend Express Request to include authenticated user data.
 */
export interface AuthRequest extends Request {
  user?: JwtPayload;
}

/**
 * Middleware: Verify JWT from Authorization header (Bearer <token>).
 * Attaches decoded user payload to req.user.
 */
export const verifyToken = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new ApiError(401, "Access denied. No token provided.");
    }

    const token = authHeader.split(" ")[1];

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new ApiError(500, "JWT_SECRET is not configured on the server.");
    }

    const decoded = jwt.verify(token, secret) as JwtPayload;
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      next(new ApiError(401, "Invalid or expired token."));
      return;
    }
    next(new ApiError(500, "Authentication failed."));
  }
};

/**
 * Middleware factory: Restrict access to users with specific roles.
 * Usage: requireRole(["ADMIN"])
 */
export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, "Authentication required."));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new ApiError(
          403,
          `Access denied. Required roles: ${allowedRoles.join(", ")}`
        )
      );
      return;
    }

    next();
  };
};
