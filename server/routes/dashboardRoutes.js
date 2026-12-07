import express from "express";
import { auth } from "../middlewares/auth.js";
import { getDashboardOverview } from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/overview", auth, getDashboardOverview);

export default router;
