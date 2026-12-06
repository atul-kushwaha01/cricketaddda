import { z } from "zod";

// ─── Team Schemas ────────────────────────────────────────────────────

export const createTeamSchema = z.object({
  name: z
    .string({ message: "Team name is required" })
    .min(2, "Team name must be at least 2 characters"),
  logoUrl: z.string().url("Logo must be a valid URL").optional(),
  city: z
    .string({ message: "City is required" })
    .min(2, "City must be at least 2 characters"),
});

export const updateTeamSchema = z.object({
  name: z.string().min(2).optional(),
  logoUrl: z.string().url().optional().nullable(),
  city: z.string().min(2).optional(),
});

// ─── Player Schemas ──────────────────────────────────────────────────

export const createPlayerSchema = z.object({
  name: z
    .string({ message: "Player name is required" })
    .min(2, "Name must be at least 2 characters"),
  photoUrl: z.string().url("Photo must be a valid URL").optional(),
  role: z.enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"], {
    message: "Role must be BATSMAN, BOWLER, ALL_ROUNDER, or WICKET_KEEPER",
  }),
  jerseyNo: z
    .number({ message: "Jersey number is required" })
    .int("Jersey number must be an integer")
    .min(0, "Jersey number must be 0 or above")
    .max(999, "Jersey number cannot exceed 999"),
});

export const updatePlayerSchema = z.object({
  name: z.string().min(2).optional(),
  photoUrl: z.string().url().optional().nullable(),
  role: z.enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]).optional(),
  jerseyNo: z.number().int().min(0).max(999).optional(),
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type CreatePlayerInput = z.infer<typeof createPlayerSchema>;
export type UpdatePlayerInput = z.infer<typeof updatePlayerSchema>;
