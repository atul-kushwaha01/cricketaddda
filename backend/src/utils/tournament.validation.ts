import { z } from "zod";

/**
 * Validation schema for creating a tournament.
 */
export const createTournamentSchema = z.object({
  name: z
    .string({ message: "Tournament name is required" })
    .min(3, "Name must be at least 3 characters"),
  format: z.enum(["T20", "ODI", "TEST", "CUSTOM"], {
    message: "Format must be T20, ODI, TEST, or CUSTOM",
  }),
  overs: z
    .number({ message: "Overs must be a number" })
    .int()
    .min(1, "Overs must be at least 1")
    .max(90, "Overs cannot exceed 90"),
  startDate: z.coerce.date({ message: "Start date is required" }),
  endDate: z.coerce.date({ message: "End date is required" }),
  venue: z
    .string({ message: "Venue is required" })
    .min(2, "Venue must be at least 2 characters"),
  status: z
    .enum(["UPCOMING", "ONGOING", "COMPLETED"], {
      message: "Status must be UPCOMING, ONGOING, or COMPLETED",
    })
    .optional()
    .default("UPCOMING"),
}).refine((data) => data.endDate > data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
});

/**
 * Validation schema for updating a tournament.
 */
export const updateTournamentSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters").optional(),
  format: z.enum(["T20", "ODI", "TEST", "CUSTOM"]).optional(),
  overs: z.number().int().min(1).max(90).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  venue: z.string().min(2).optional(),
  status: z.enum(["UPCOMING", "ONGOING", "COMPLETED"]).optional(),
});

export type CreateTournamentInput = z.infer<typeof createTournamentSchema>;
export type UpdateTournamentInput = z.infer<typeof updateTournamentSchema>;
