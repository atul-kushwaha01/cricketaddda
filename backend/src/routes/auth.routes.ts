import { Router } from "express";
import { register, login, me, logout } from "../controllers/auth.controller";
import { verifyToken } from "../middleware/auth.middleware";

const router = Router();

// Public routes
router.post("/register", register);
router.post("/login", login);

// Protected routes
router.get("/me", verifyToken, me);
router.post("/logout", verifyToken, logout);

export default router;
