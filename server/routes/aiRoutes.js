import express from "express";
import { generateArticle } from "../controllers/aiController.js";
import { authWithProfile } from "../middlewares/auth.js";

const router = express.Router();

router.post("/generate-article", authWithProfile, generateArticle);

export default router;
