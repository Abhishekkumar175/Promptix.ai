import { clerkClient } from "@clerk/express";

// In-memory TTL cache for Clerk user profiles (avoids 1.5s+ remote API calls)
const profileCache = new Map();
const PROFILE_TTL_MS = 5 * 60 * 1000;

/**
 * Fast zero-network auth middleware.
 * Relies on clerkMiddleware() local JWT verification (< 1ms).
 */
export const auth = (req, res, next) => {
  try {
    const authData = req.auth?.();
    const userId = authData?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    req.plan = authData?.sessionClaims?.plan || "free";
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Authentication failed",
    });
  }
};

/**
 * Auth middleware that also attaches Clerk user profile metadata (with 5-min cache).
 * Only use on endpoints that explicitly need display name or privateMetadata.
 */
export const authWithProfile = async (req, res, next) => {
  try {
    const { userId } = req.auth?.() || {};

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const cached = profileCache.get(userId);
    if (cached && Date.now() - cached.ts < PROFILE_TTL_MS) {
      req.plan = cached.plan;
      req.free_usage = cached.free_usage;
      req.userDisplayName = cached.userDisplayName;
      return next();
    }

    const user = await clerkClient.users.getUser(userId);
    const profile = {
      plan: user.privateMetadata?.plan || "free",
      free_usage: user.privateMetadata?.free_usage || 0,
      userDisplayName:
        [user.firstName, user.lastName].filter(Boolean).join(" ") ||
        user.username ||
        user.emailAddresses?.[0]?.emailAddress?.split("@")[0] ||
        "Promptix Creator",
      ts: Date.now(),
    };

    profileCache.set(userId, profile);
    req.plan = profile.plan;
    req.free_usage = profile.free_usage;
    req.userDisplayName = profile.userDisplayName;

    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: "Authentication failed",
    });
  }
};
