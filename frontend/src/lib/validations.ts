import { z } from "zod";

// ─── Auth Schemas ────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Please enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role: z.enum(["ADMIN", "PLAYER"]),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// ─── Tournament Schemas ──────────────────────────────────────────────

export const createTournamentSchema = z
  .object({
    name: z
      .string({ message: "Tournament name is required" })
      .min(3, "Name must be at least 3 characters"),
    format: z.enum(["T20", "ODI", "TEST", "CUSTOM"], {
      message: "Please select a format",
    }),
    overs: z
      .number({ message: "Overs is required" })
      .int("Overs must be a whole number")
      .min(1, "Minimum 1 over")
      .max(90, "Maximum 90 overs"),
    startDate: z.string({ message: "Start date is required" }),
    endDate: z.string({ message: "End date is required" }),
    venue: z
      .string({ message: "Venue is required" })
      .min(2, "Venue must be at least 2 characters"),
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

// ─── Team Schemas ────────────────────────────────────────────────────

export const createTeamSchema = z.object({
  name: z
    .string({ message: "Team name is required" })
    .min(2, "Name must be at least 2 characters"),
  city: z
    .string({ message: "City is required" })
    .min(2, "City must be at least 2 characters"),
  logoUrl: z.string().url("Logo must be a valid URL").optional(),
});

// ─── Player Schemas ──────────────────────────────────────────────────

export const createPlayerSchema = z.object({
  name: z
    .string({ message: "Player name is required" })
    .min(2, "Name must be at least 2 characters"),
  role: z.enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"], {
    message: "Please select a role",
  }),
  jerseyNo: z
    .number({ message: "Jersey number is required" })
    .int("Must be a whole number")
    .min(0, "Must be 0 or above")
    .max(999, "Cannot exceed 999"),
  photoUrl: z.string().url("Photo must be a valid URL").optional(),
});

export const bulkPlayerSchema = z.object({
  players: z.string().min(1, "Enter at least one player"),
});

// ─── Player Profile Schemas ──────────────────────────────────────────

export const createPlayerProfileSchema = z.object({
  name: z
    .string({ message: "Name is required" })
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be 100 characters or less"),
  photoUrl: z.string().url("Photo must be a valid URL").optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  city: z
    .string()
    .min(2, "City must be at least 2 characters")
    .max(100, "City must be 100 characters or less")
    .optional()
    .nullable(),
  jerseyNo: z
    .number()
    .int("Must be a whole number")
    .min(0, "Must be 0 or above")
    .max(999, "Cannot exceed 999")
    .optional()
    .nullable(),
  role: z
    .enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"], {
      message: "Please select a role",
    })
    .optional()
    .nullable(),
});

export const updatePlayerProfileSchema = createPlayerProfileSchema.partial();

// ─── Types ───────────────────────────────────────────────────────────

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type CreateTournamentValues = z.infer<typeof createTournamentSchema>;
export type CreateTeamValues = z.infer<typeof createTeamSchema>;
export type CreatePlayerValues = z.infer<typeof createPlayerSchema>;
export type CreatePlayerProfileValues = z.infer<typeof createPlayerProfileSchema>;
export type UpdatePlayerProfileValues = z.infer<typeof updatePlayerProfileSchema>;
