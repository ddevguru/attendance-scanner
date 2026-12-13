"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const env_1 = require("../config/env");
const authMiddleware_1 = require("../middleware/authMiddleware");
const authService_1 = require("../services/authService");
const router = (0, express_1.Router)();
const authLimiter = (0, express_rate_limit_1.default)({ windowMs: 60_000, max: 20 });
const registerSchema = zod_1.z
    .object({
    full_name: zod_1.z.string().min(2).max(150),
    email: zod_1.z.string().email(),
    phone: zod_1.z.string().min(7).max(20),
    password: zod_1.z.string().min(8).max(128),
    confirm_password: zod_1.z.string(),
    profile_photo: zod_1.z.string().max(3_500_000).nullable().optional(),
})
    .refine((d) => d.password === d.confirm_password, {
    message: "Password and confirm_password must match.",
    path: ["confirm_password"],
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
    client_type: zod_1.z.enum(["web", "mobile"]).default("web"),
});
router.post("/register", authLimiter, async (req, res, next) => {
    try {
        const data = registerSchema.parse(req.body);
        const result = await authService_1.AuthService.registerUser(data, req);
        res.status(201).json({
            success: true,
            message: "Registration successful. Please verify your email.",
            user: result.user,
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/verify-email", async (req, res, next) => {
    try {
        const token = String(req.body?.token || "");
        const user = await authService_1.AuthService.verifyEmail(token);
        res.json({ success: true, message: "Email verified.", user });
    }
    catch (err) {
        next(err);
    }
});
router.post("/login", authLimiter, async (req, res, next) => {
    try {
        const data = loginSchema.parse(req.body);
        const result = await authService_1.AuthService.login(data.email, data.password, req);
        if (data.client_type === "web") {
            res.cookie("access_token_cookie", result.access_token, {
                httpOnly: true,
                secure: env_1.env.cookieSecure,
                sameSite: env_1.env.cookieSameSite,
                maxAge: env_1.env.jwtAccessExpiresSeconds * 1000,
            });
            res.cookie("refresh_token_cookie", result.refresh_token, {
                httpOnly: true,
                secure: env_1.env.cookieSecure,
                sameSite: env_1.env.cookieSameSite,
                maxAge: env_1.env.jwtRefreshExpiresSeconds * 1000,
            });
        }
        res.json({
            success: true,
            message: "Login successful.",
            user: result.user,
            access_token: result.access_token,
            refresh_token: result.refresh_token,
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/refresh", async (req, res, next) => {
    try {
        const rawToken = req.cookies?.refresh_token_cookie || req.body?.refresh_token;
        if (!rawToken) {
            return res.status(401).json({
                success: false,
                error_code: "MISSING_REFRESH_TOKEN",
                message: "Refresh token is required.",
            });
        }
        const result = await authService_1.AuthService.refreshTokens(rawToken);
        if (req.cookies?.refresh_token_cookie) {
            res.cookie("access_token_cookie", result.access_token, {
                httpOnly: true,
                secure: env_1.env.cookieSecure,
                sameSite: env_1.env.cookieSameSite,
                maxAge: env_1.env.jwtAccessExpiresSeconds * 1000,
            });
            res.cookie("refresh_token_cookie", result.refresh_token, {
                httpOnly: true,
                secure: env_1.env.cookieSecure,
                sameSite: env_1.env.cookieSameSite,
                maxAge: env_1.env.jwtRefreshExpiresSeconds * 1000,
            });
        }
        res.json({
            success: true,
            user: result.user,
            access_token: result.access_token,
            refresh_token: result.refresh_token,
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/logout", async (req, res, next) => {
    try {
        const rawToken = req.cookies?.refresh_token_cookie || req.body?.refresh_token;
        let userId = null;
        try {
            const authHeader = req.headers.authorization;
            const access = authHeader?.startsWith("Bearer ")
                ? authHeader.slice(7)
                : req.cookies?.access_token_cookie;
            if (access) {
                const dec = jsonwebtoken_1.default.verify(access, env_1.env.jwtAccessSecret);
                userId = dec.sub;
            }
        }
        catch {
            userId = null;
        }
        await authService_1.AuthService.logout(rawToken, userId, req);
        res.clearCookie("access_token_cookie");
        res.clearCookie("refresh_token_cookie");
        res.json({ success: true, message: "Logged out successfully." });
    }
    catch (err) {
        next(err);
    }
});
router.post("/forgot-password", authLimiter, async (req, res, next) => {
    try {
        const { email } = zod_1.z.object({ email: zod_1.z.string().email() }).parse(req.body);
        await authService_1.AuthService.requestPasswordReset(email, req);
        res.json({
            success: true,
            message: "If an account exists for that email, password reset instructions have been sent.",
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/reset-password", authLimiter, async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            token: zod_1.z.string().min(1),
            new_password: zod_1.z.string().min(8).max(128),
            confirm_password: zod_1.z.string(),
        })
            .refine((d) => d.new_password === d.confirm_password, {
            message: "Passwords do not match.",
        })
            .parse(req.body);
        await authService_1.AuthService.resetPassword(data.token, data.new_password, req);
        res.json({ success: true, message: "Password has been reset successfully." });
    }
    catch (err) {
        next(err);
    }
});
router.get("/me", authMiddleware_1.authRequired, (req, res) => {
    res.json({ success: true, user: req.currentUser });
});
exports.default = router;
