import { Router } from "express";
import {
  create,
  list,
  getById,
  update,
  remove,
  generateFixtures,
} from "../controllers/tournament.controller";
import { verifyToken, requireRole } from "../middleware/auth.middleware";

const router = Router();

// Public routes
router.get("/", list);
router.get("/:id", getById);

// Protected routes (authenticated)
router.post("/", verifyToken, requireRole(["ADMIN"]), create);
router.put("/:id", verifyToken, update);
router.delete("/:id", verifyToken, remove);
router.post("/:id/generate-fixtures", verifyToken, generateFixtures);

export default router;
