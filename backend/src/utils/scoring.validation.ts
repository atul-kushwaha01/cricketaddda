import { z } from "zod";

export const ballEventSchema = z.object({
  batsmanId: z.string({ message: "Batsman ID is required" }).min(1),
  bowlerId: z.string({ message: "Bowler ID is required" }).min(1),
  runsScored: z
    .number({ message: "Runs scored is required" })
    .int()
    .min(0)
    .max(6),
  extrasType: z
    .enum(["WIDE", "NO_BALL", "BYE", "LEG_BYE", "PENALTY"])
    .nullable()
    .default(null),
  extrasRuns: z.number().int().min(0).default(0),
  isWicket: z.boolean().default(false),
  wicketType: z
    .enum([
      "BOWLED",
      "CAUGHT",
      "LBW",
      "RUN_OUT",
      "STUMPED",
      "HIT_WICKET",
      "RETIRED_HURT",
      "TIMED_OUT",
      "OBSTRUCTING",
    ])
    .nullable()
    .default(null),
  fielderId: z.string().nullable().default(null),
});

export type BallEventInput = z.infer<typeof ballEventSchema>;
