import { Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../utils/prisma";
import { registerSchema, loginSchema } from "../utils/validation";
import { ApiError } from "../middleware/errorHandler";
import { AuthRequest, JwtPayload } from "../middleware/auth.middleware";
import { ensurePlayerProfile } from "../services/playerProfile.service";

const SALT_ROUNDS = 12;
const JWT_EXPIRY = "7d";

/**
 * Generate a signed JWT token.
 */
const generateToken = (payload: JwtPayload): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, "JWT_SECRET is not configured on the server.");
  }
  return jwt.sign(payload, secret, { expiresIn: JWT_EXPIRY });
};

/**
 * POST /api/auth/register
 * Register a new user account.
 */
export const register = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Validate input
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const { name, email, password } = parsed.data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ApiError(409, "A user with this email already exists.");
    }

    // Hash password and create user
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role: "PLAYER" },
    });

    // Auto-create player profile for PLAYER role
    const playerProfile = await ensurePlayerProfile(user);

    // Generate token
    const token = generateToken({ userId: user.id, role: user.role });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          playerUid: playerProfile?.uid || null,
          createdAt: user.createdAt,
        },
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticate user and return JWT.
 */
export const login = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Validate input
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((e) => ({
        field: e.path.map(String).join("."),
        message: e.message,
      }));
      res.status(400).json({ success: false, message: "Validation failed", errors });
      return;
    }

    const { email, password } = parsed.data;

    // Find user by email
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ApiError(401, "Invalid email or password.");
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new ApiError(401, "Invalid email or password.");
    }

    // Auto-create player profile for PLAYER role (if not exists)
    const playerProfile = await ensurePlayerProfile(user);

    // Generate token
    const token = generateToken({ userId: user.id, role: user.role });

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          playerUid: playerProfile?.uid || null,
        },
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Return the currently authenticated user's profile.
 */
export const me = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required.");
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new ApiError(404, "User not found.");
    }

    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 * Logout — stateless JWT, so just acknowledge on server side.
 * Client should discard the token.
 */
export const logout = async (
  _req: AuthRequest,
  res: Response,
  _next: NextFunction
): Promise<void> => {
  res.status(200).json({
    success: true,
    message: "Logged out successfully. Please discard your token on the client.",
  });
};
