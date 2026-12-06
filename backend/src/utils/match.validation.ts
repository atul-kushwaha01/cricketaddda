import { z } from "zod";

// ─── Schedule Match ──────────────────────────────────────────────────

export const scheduleMatchSchema = z.object({
  date: z
    .string({ message: "Match date is required" })
    .refine((d) => !isNaN(Date.parse(d)), "Must be a valid date"),
  venue: z
    .string({ message: "Venue is required" })
    .min(2, "Venue must be at least 2 characters"),
  matchType: z.enum(["LEAGUE", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"], {
    message: "Match type must be LEAGUE, QUARTER_FINAL, SEMI_FINAL, or FINAL",
  }),
  teamAId: z.string({ message: "Team A ID is required" }).min(1),
  teamBId: z.string({ message: "Team B ID is required" }).min(1),
});

// ─── Update Match ────────────────────────────────────────────────────

export const updateMatchSchema = z.object({
  date: z
    .string()
    .refine((d) => !isNaN(Date.parse(d)), "Must be a valid date")
    .optional(),
  venue: z.string().min(2).optional(),
  matchType: z
    .enum(["LEAGUE", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"])
    .optional(),
  status: z
    .enum(["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED"])
    .optional(),
});

// ─── Toss ────────────────────────────────────────────────────────────

export const tossSchema = z.object({
  tossWinner: z.string({ message: "Toss winner team ID is required" }).min(1),
  tossDecision: z.enum(["BAT", "BOWL"], {
    message: "Toss decision must be BAT or BOWL",
  }),
});

// ─── Start Match ─────────────────────────────────────────────────────

export const startMatchSchema = z.object({
  teamAPlayingXI: z
    .array(z.string(), { message: "Team A playing XI is required" })
    .min(1, "Team A must have at least 1 player")
    .max(11, "Maximum 11 players per team"),
  teamBPlayingXI: z
    .array(z.string(), { message: "Team B playing XI is required" })
    .min(1, "Team B must have at least 1 player")
    .max(11, "Maximum 11 players per team"),
});

// ─── Types ───────────────────────────────────────────────────────────

export type ScheduleMatchInput = z.infer<typeof scheduleMatchSchema>;
export type UpdateMatchInput = z.infer<typeof updateMatchSchema>;
export type TossInput = z.infer<typeof tossSchema>;
export type StartMatchInput = z.infer<typeof startMatchSchema>;
