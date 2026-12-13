import { Router } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env";
import { authRequired } from "../middleware/authMiddleware";
import { AuthService } from "../services/authService";

const router = Router();

const authLimiter = rateLimit({ windowMs: 60_000, max: 20 });

const registerSchema = z
  .object({
    full_name: z.string().min(2).max(150),
    email: z.string().email(),
    phone: z.string().min(7).max(20),
    password: z.string().min(8).max(128),
    confirm_password: z.string(),
    profile_photo: z.string().max(3_500_000).nullable().optional(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Password and confirm_password must match.",
    path: ["confirm_password"],
  });

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  client_type: z.enum(["web", "mobile"]).default("web"),
});

router.post("/register", authLimiter, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const result = await AuthService.registerUser(data, req);
    res.status(201).json({
      success: true,
      message: "Registration successful. Please verify your email.",
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/verify-email", async (req, res, next) => {
  try {
    const token = String(req.body?.token || "");
    const user = await AuthService.verifyEmail(token);
    res.json({ success: true, message: "Email verified.", user });
  } catch (err) {
    next(err);
  }
});

router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const result = await AuthService.login(data.email, data.password, req);

    if (data.client_type === "web") {
      res.cookie("access_token_cookie", result.access_token, {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: env.cookieSameSite,
        maxAge: env.jwtAccessExpiresSeconds * 1000,
      });
      res.cookie("refresh_token_cookie", result.refresh_token, {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: env.cookieSameSite,
        maxAge: env.jwtRefreshExpiresSeconds * 1000,
      });
    }

    res.json({
      success: true,
      message: "Login successful.",
      user: result.user,
      access_token: result.access_token,
      refresh_token: result.refresh_token,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const rawToken =
      req.cookies?.refresh_token_cookie || req.body?.refresh_token;
    if (!rawToken) {
      return res.status(401).json({
        success: false,
        error_code: "MISSING_REFRESH_TOKEN",
        message: "Refresh token is required.",
      });
    }

    const result = await AuthService.refreshTokens(rawToken);
    if (req.cookies?.refresh_token_cookie) {
      res.cookie("access_token_cookie", result.access_token, {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: env.cookieSameSite,
        maxAge: env.jwtAccessExpiresSeconds * 1000,
      });
      res.cookie("refresh_token_cookie", result.refresh_token, {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: env.cookieSameSite,
        maxAge: env.jwtRefreshExpiresSeconds * 1000,
      });
    }

    res.json({
      success: true,
      user: result.user,
      access_token: result.access_token,
      refresh_token: result.refresh_token,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    const rawToken =
      req.cookies?.refresh_token_cookie || req.body?.refresh_token;
    let userId: string | null = null;
    try {
      const authHeader = req.headers.authorization;
      const access = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7)
        : req.cookies?.access_token_cookie;
      if (access) {
        const dec = jwt.verify(access, env.jwtAccessSecret) as { sub: string };
        userId = dec.sub;
      }
    } catch {
      userId = null;
    }

    await AuthService.logout(rawToken, userId, req);
    res.clearCookie("access_token_cookie");
    res.clearCookie("refresh_token_cookie");
    res.json({ success: true, message: "Logged out successfully." });
  } catch (err) {
    next(err);
  }
});

router.post("/forgot-password", authLimiter, async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    await AuthService.requestPasswordReset(email, req);
    res.json({
      success: true,
      message:
        "If an account exists for that email, password reset instructions have been sent.",
    });
  } catch (err) {
    next(err);
  }
});

router.post("/reset-password", authLimiter, async (req, res, next) => {
  try {
    const data = z
      .object({
        token: z.string().min(1),
        new_password: z.string().min(8).max(128),
        confirm_password: z.string(),
      })
      .refine((d) => d.new_password === d.confirm_password, {
        message: "Passwords do not match.",
      })
      .parse(req.body);

    await AuthService.resetPassword(data.token, data.new_password, req);
    res.json({ success: true, message: "Password has been reset successfully." });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authRequired, (req, res) => {
  res.json({ success: true, user: req.currentUser });
});

export default router;

