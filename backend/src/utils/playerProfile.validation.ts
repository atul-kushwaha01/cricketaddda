import { z } from "zod";

// ─── Create Player Profile ──────────────────────────────────────────

export const createPlayerProfileSchema = z.object({
  name: z
    .string({ message: "Name is required" })
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be 100 characters or less"),
  photoUrl: z
    .string()
    .url("Photo must be a valid URL")
    .optional()
    .nullable(),
  dateOfBirth: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), "Invalid date format")
    .optional()
    .nullable(),
  city: z
    .string()
    .min(2, "City must be at least 2 characters")
    .max(100, "City must be 100 characters or less")
    .optional()
    .nullable(),
  jerseyNo: z
    .number()
    .int("Jersey number must be an integer")
    .min(0, "Jersey number must be 0 or above")
    .max(999, "Jersey number cannot exceed 999")
    .optional()
    .nullable(),
  role: z
    .enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"], {
      message: "Role must be BATSMAN, BOWLER, ALL_ROUNDER, or WICKET_KEEPER",
    })
    .optional()
    .nullable(),
});

// ─── Update Player Profile ──────────────────────────────────────────

export const updatePlayerProfileSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be 100 characters or less")
    .optional(),
  photoUrl: z
    .string()
    .url("Photo must be a valid URL")
    .optional()
    .nullable(),
  dateOfBirth: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), "Invalid date format")
    .optional()
    .nullable(),
  city: z
    .string()
    .min(2, "City must be at least 2 characters")
    .max(100, "City must be 100 characters or less")
    .optional()
    .nullable(),
  jerseyNo: z
    .number()
    .int("Jersey number must be an integer")
    .min(0, "Jersey number must be 0 or above")
    .max(999, "Jersey number cannot exceed 999")
    .optional()
    .nullable(),
  role: z
    .enum(["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"], {
      message: "Role must be BATSMAN, BOWLER, ALL_ROUNDER, or WICKET_KEEPER",
    })
    .optional()
    .nullable(),
});

// ─── Lookup Player by UID ───────────────────────────────────────────

export const lookupPlayerByUIDSchema = z.object({
  uid: z
    .string()
    .min(1, "UID is required"),
});

// ─── Add Player to Team by UID ──────────────────────────────────────

export const addPlayerToTeamSchema = z.object({
  uid: z
    .string({ message: "Player UID is required" })
    .min(1, "Player UID is required"),
});

// ─── Types ──────────────────────────────────────────────────────────

export type CreatePlayerProfileInput = z.infer<typeof createPlayerProfileSchema>;
export type UpdatePlayerProfileInput = z.infer<typeof updatePlayerProfileSchema>;
export type LookupPlayerByUIDInput = z.infer<typeof lookupPlayerByUIDSchema>;
export type AddPlayerToTeamInput = z.infer<typeof addPlayerToTeamSchema>;
