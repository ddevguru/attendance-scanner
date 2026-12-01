"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRequired = authRequired;
exports.rolesRequired = rolesRequired;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../config/db");
const env_1 = require("../config/env");
function extractAccessToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    if (req.cookies?.access_token_cookie) {
        return req.cookies.access_token_cookie;
    }
    return null;
}
async function authRequired(req, res, next) {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            return res.status(401).json({
                success: false,
                error_code: "UNAUTHORIZED",
                message: "Authentication token is required.",
            });
        }
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.jwtAccessSecret);
        const result = await db_1.pool.query(`SELECT id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at
       FROM users WHERE id = $1 LIMIT 1`, [decoded.sub]);
        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                error_code: "USER_NOT_FOUND",
                message: "Authenticated user account no longer exists.",
            });
        }
        const user = result.rows[0];
        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                error_code: "ACCOUNT_INACTIVE",
                message: "Your account has been deactivated. Contact an administrator.",
            });
        }
        req.currentUser = user;
        return next();
    }
    catch {
        return res.status(401).json({
            success: false,
            error_code: "INVALID_TOKEN",
            message: "Access token is invalid or expired.",
        });
    }
}
function rolesRequired(...allowedRoles) {
    return async (req, res, next) => {
        await authRequired(req, res, async () => {
            if (!req.currentUser || !allowedRoles.includes(req.currentUser.role)) {
                return res.status(403).json({
                    success: false,
                    error_code: "FORBIDDEN",
                    message: "You do not have permission to perform this action.",
                });
            }
            return next();
        });
    };
}
