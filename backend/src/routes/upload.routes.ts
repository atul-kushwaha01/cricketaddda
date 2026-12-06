import { Router } from "express";
import { upload, uploadImage } from "../controllers/upload.controller";
import { verifyToken } from "../middleware/auth.middleware";

const router = Router();

// POST /api/upload/image — Upload a player photo or team logo
router.post("/image", verifyToken, upload.single("image"), uploadImage);

export default router;
