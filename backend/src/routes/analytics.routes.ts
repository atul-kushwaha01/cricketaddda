import { Router } from "express";
import {
  // Tournament analytics
  pointsTableHandler,
  topBatsmenHandler,
  topBowlersHandler,
  mostSixesHandler,
  mostFoursHandler,
  highestScoresHandler,
  bestBowlingHandler,
  teamComparisonHandler,
  // Match analytics
  manhattanHandler,
  wormHandler,
  partnershipsHandler,
  wagonWheelHandler,
  phaseWiseHandler,
  runDistributionHandler,
  // Player analytics
  battingTrendHandler,
  bowlingTrendHandler,
  scoringZonesHandler,
  dismissalTypesHandler,
} from "../controllers/analytics.controller";

const router = Router();

// ─── Tournament Analytics (Public) ───────────────────────────────────

router.get("/tournaments/:id/analytics/points-table", pointsTableHandler);
router.get("/tournaments/:id/analytics/top-batsmen", topBatsmenHandler);
router.get("/tournaments/:id/analytics/top-bowlers", topBowlersHandler);
router.get("/tournaments/:id/analytics/most-sixes", mostSixesHandler);
router.get("/tournaments/:id/analytics/most-fours", mostFoursHandler);
router.get("/tournaments/:id/analytics/highest-scores", highestScoresHandler);
router.get("/tournaments/:id/analytics/best-bowling", bestBowlingHandler);
router.get("/tournaments/:id/analytics/team-comparison", teamComparisonHandler);

// ─── Match Analytics (Public) ────────────────────────────────────────

router.get("/matches/:id/analytics/manhattan", manhattanHandler);
router.get("/matches/:id/analytics/worm", wormHandler);
router.get("/matches/:id/analytics/partnerships", partnershipsHandler);
router.get("/matches/:id/analytics/wagon-wheel", wagonWheelHandler);
router.get("/matches/:id/analytics/phase-wise", phaseWiseHandler);
router.get("/matches/:id/analytics/run-distribution", runDistributionHandler);

// ─── Player Analytics (Public) ───────────────────────────────────────

router.get("/players/:id/analytics/batting-trend", battingTrendHandler);
router.get("/players/:id/analytics/bowling-trend", bowlingTrendHandler);
router.get("/players/:id/analytics/scoring-zones", scoringZonesHandler);
router.get("/players/:id/analytics/dismissal-types", dismissalTypesHandler);

export default router;
