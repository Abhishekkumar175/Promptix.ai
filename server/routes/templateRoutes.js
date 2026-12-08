import express from "express";
import { auth, authWithProfile } from "../middlewares/auth.js";
import {
  getTemplates,
  getCategories,
  getTemplate,
  createTemplate,
  toggleLikeTemplate,
  useTemplate,
  deleteTemplate,
} from "../controllers/templateController.js";

const router = express.Router();

// Public browse routes (req.auth still parsed via clerkMiddleware if logged in)
router.get("/", getTemplates);
router.get("/categories", getCategories);
router.get("/:id", getTemplate);

// Auth required for publishing, liking, using, and deleting
router.post("/", authWithProfile, createTemplate);
router.post("/:id/like", auth, toggleLikeTemplate);
router.post("/:id/use", auth, useTemplate);
router.delete("/:id", auth, deleteTemplate);

export default router;
