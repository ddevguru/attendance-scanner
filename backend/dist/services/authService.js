"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const redis_1 = require("../config/redis");
const errorHandler_1 = require("../middleware/errorHandler");
const phone_1 = require("../utils/phone");
const security_1 = require("../utils/security");
const auditService_1 = require("./auditService");
const cloudinaryService_1 = require("./cloudinaryService");
class AuthService {
    static lockoutKey(email) {
        return `auth:failed:${email.toLowerCase()}`;
    }
    static async isLockedOut(email) {
        const cache = (0, redis_1.getCache)();
        const val = await cache.get(this.lockoutKey(email));
        return val !== null && parseInt(val, 10) >= env_1.env.maxFailedLoginAttempts;
    }
    static async recordFailedAttempt(email) {
        const cache = (0, redis_1.getCache)();
        const key = this.lockoutKey(email);
        const count = await cache.incr(key);
        if (count === 1) {
            await cache.expire(key, env_1.env.accountLockoutSeconds);
        }
    }
    static async clearFailedAttempts(email) {
        const cache = (0, redis_1.getCache)();
        await cache.del(this.lockoutKey(email));
    }
    static async registerUser(data, req) {
        const email = data.email.trim().toLowerCase();
        const phone = data.phone.trim();
        const normalizedPhone = (0, phone_1.normalizePhone)(phone);
        if (normalizedPhone.length < 7) {
            throw new errorHandler_1.ApiError("Please enter a valid mobile number.", "INVALID_PHONE", 422);
        }
        // Check against admin-uploaded Excel whitelist
        const approvedRes = await db_1.pool.query(`SELECT id, full_name, area_city_name, phone FROM approved_registrations WHERE phone_normalized = $1 LIMIT 1`, [normalizedPhone]);
        if (approvedRes.rows.length === 0) {
            throw new errorHandler_1.ApiError("Your phone number is not in the admin-approved list. Please contact your administrator.", "PHONE_NOT_PREAPPROVED", 403);
        }
        const approved = approvedRes.rows[0];
        const existingEmail = await db_1.pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
        if (existingEmail.rows.length > 0) {
            throw new errorHandler_1.ApiError("An account with this email already exists.", "EMAIL_EXISTS", 409);
        }
        const existingPhone = await db_1.pool.query(`SELECT id FROM users WHERE phone = $1 LIMIT 1`, [phone]);
        if (existingPhone.rows.length > 0) {
            throw new errorHandler_1.ApiError("An account with this mobile number already exists.", "PHONE_EXISTS", 409);
        }
        const verificationToken = (0, security_1.generateSecureToken)(24);
        const passwordHash = await (0, security_1.hashPassword)(data.password);
        const storedPhoto = await cloudinaryService_1.CloudinaryService.uploadProfilePhoto(data.profile_photo);
        const user = await (0, db_1.withTransaction)(async (client) => {
            const res = await client.query(`INSERT INTO users (full_name, email, phone, password_hash, role, is_active, email_verified, email_verification_token_hash)
         VALUES ($1, $2, $3, $4, 'USER', true, false, $5)
         RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at`, [
                data.full_name.trim(),
                email,
                phone,
                passwordHash,
                (0, security_1.hashToken)(verificationToken),
            ]);
            const created = res.rows[0];
            await client.query(`INSERT INTO user_profiles (user_id, profile_photo, additional_profile_fields)
         VALUES ($1, $2, $3::jsonb)`, [
                created.id,
                storedPhoto,
                JSON.stringify({ area_city_name: approved.area_city_name }),
            ]);
            await client.query(`UPDATE approved_registrations SET is_registered = true, updated_at = NOW() WHERE id = $1`, [approved.id]);
            await (0, auditService_1.logAuditEvent)({
                action: "USER_REGISTERED",
                entityType: "user",
                entityId: created.id,
                actorId: created.id,
                metadata: { area_city_name: approved.area_city_name },
                req,
                client,
            });
            return {
                ...created,
                profile_photo: storedPhoto,
                area_city_name: approved.area_city_name,
            };
        });
        return { user, verificationToken };
    }
    static async verifyEmail(token) {
        const digest = (0, security_1.hashToken)(token);
        const res = await db_1.pool.query(`UPDATE users
       SET email_verified = true, email_verification_token_hash = NULL, updated_at = NOW()
       WHERE email_verification_token_hash = $1
       RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at`, [digest]);
        if (res.rows.length === 0) {
            throw new errorHandler_1.ApiError("Invalid or expired verification token.", "INVALID_TOKEN", 400);
        }
        return res.rows[0];
    }
    static async issueTokenPair(user) {
        const accessToken = jsonwebtoken_1.default.sign({ sub: user.id, role: user.role }, env_1.env.jwtAccessSecret, { expiresIn: env_1.env.jwtAccessExpiresSeconds });
        const refreshToken = jsonwebtoken_1.default.sign({ sub: user.id, role: user.role, jti: (0, security_1.generateSecureToken)(12) }, env_1.env.jwtRefreshSecret, { expiresIn: env_1.env.jwtRefreshExpiresSeconds });
        const expiresAt = new Date(Date.now() + env_1.env.jwtRefreshExpiresSeconds * 1000);
        await db_1.pool.query(`INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`, [user.id, (0, security_1.hashToken)(refreshToken), expiresAt]);
        return { access_token: accessToken, refresh_token: refreshToken };
    }
    static async login(email, password, req) {
        const normalized = email.trim().toLowerCase();
        if (await this.isLockedOut(normalized)) {
            throw new errorHandler_1.ApiError("Account temporarily locked due to repeated failed login attempts.", "ACCOUNT_LOCKED", 429);
        }
        const res = await db_1.pool.query(`SELECT u.id, u.full_name, u.email, u.phone, u.password_hash, u.role, u.is_active,
              u.email_verified, u.created_at, u.updated_at,
              p.profile_photo, p.additional_profile_fields->>'area_city_name' AS area_city_name
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.email = $1 LIMIT 1`, [normalized]);
        const user = res.rows[0];
        if (!user || !(await (0, security_1.verifyPassword)(password, user.password_hash))) {
            await this.recordFailedAttempt(normalized);
            throw new errorHandler_1.ApiError("Invalid email or password.", "INVALID_CREDENTIALS", 401);
        }
        if (!user.is_active) {
            throw new errorHandler_1.ApiError("Your account is deactivated. Contact an administrator.", "ACCOUNT_INACTIVE", 403);
        }
        // Standard USER must still be present in admin-approved Excel list
        if (user.role === "USER") {
            const normPhone = (0, phone_1.normalizePhone)(user.phone);
            const approved = await db_1.pool.query(`SELECT id FROM approved_registrations WHERE phone_normalized = $1 LIMIT 1`, [normPhone]);
            if (approved.rows.length === 0) {
                throw new errorHandler_1.ApiError("Your phone number is not authorized for login. Contact an administrator.", "PHONE_NOT_PREAPPROVED", 403);
            }
        }
        await this.clearFailedAttempts(normalized);
        const tokens = await this.issueTokenPair(user);
        await (0, auditService_1.logAuditEvent)({
            action: "USER_LOGIN",
            entityType: "user",
            entityId: user.id,
            actorId: user.id,
            req,
        });
        const { password_hash: _, ...safeUser } = user;
        return { user: safeUser, ...tokens };
    }
    static async refreshTokens(rawRefreshToken) {
        let decoded;
        try {
            decoded = jsonwebtoken_1.default.verify(rawRefreshToken, env_1.env.jwtRefreshSecret);
        }
        catch {
            throw new errorHandler_1.ApiError("Invalid or expired refresh token.", "INVALID_REFRESH_TOKEN", 401);
        }
        const digest = (0, security_1.hashToken)(rawRefreshToken);
        const storedRes = await db_1.pool.query(`SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`, [digest]);
        const stored = storedRes.rows[0];
        if (!stored || stored.revoked_at !== null) {
            throw new errorHandler_1.ApiError("Refresh token is invalid or has been revoked.", "INVALID_REFRESH_TOKEN", 401);
        }
        if (new Date(stored.expires_at) < new Date()) {
            throw new errorHandler_1.ApiError("Refresh token has expired.", "REFRESH_TOKEN_EXPIRED", 401);
        }
        const userRes = await db_1.pool.query(`SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.email_verified,
              u.created_at, u.updated_at, p.profile_photo,
              p.additional_profile_fields->>'area_city_name' AS area_city_name
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1 LIMIT 1`, [decoded.sub]);
        const user = userRes.rows[0];
        if (!user || !user.is_active) {
            throw new errorHandler_1.ApiError("User account is inactive.", "ACCOUNT_INACTIVE", 403);
        }
        await db_1.pool.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [stored.id]);
        const tokens = await this.issueTokenPair(user);
        return { user, ...tokens };
    }
    static async logout(rawRefreshToken, userId, req) {
        if (rawRefreshToken) {
            await db_1.pool.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`, [(0, security_1.hashToken)(rawRefreshToken)]);
        }
        if (userId) {
            await (0, auditService_1.logAuditEvent)({
                action: "USER_LOGOUT",
                entityType: "user",
                entityId: userId,
                actorId: userId,
                req,
            });
        }
    }
    static async requestPasswordReset(email, req) {
        const res = await db_1.pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email.trim().toLowerCase()]);
        if (res.rows.length === 0)
            return null;
        const userId = res.rows[0].id;
        const resetToken = (0, security_1.generateSecureToken)(24);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await db_1.pool.query(`UPDATE users SET password_reset_token_hash = $1, password_reset_expires_at = $2 WHERE id = $3`, [(0, security_1.hashToken)(resetToken), expiresAt, userId]);
        await (0, auditService_1.logAuditEvent)({
            action: "PASSWORD_RESET_REQUESTED",
            entityType: "user",
            entityId: userId,
            actorId: userId,
            req,
        });
        return resetToken;
    }
    static async resetPassword(token, newPassword, req) {
        const digest = (0, security_1.hashToken)(token);
        const res = await db_1.pool.query(`SELECT id, password_reset_expires_at FROM users WHERE password_reset_token_hash = $1 LIMIT 1`, [digest]);
        const user = res.rows[0];
        if (!user ||
            !user.password_reset_expires_at ||
            new Date(user.password_reset_expires_at) < new Date()) {
            throw new errorHandler_1.ApiError("Invalid or expired password reset token.", "INVALID_RESET_TOKEN", 400);
        }
        const passwordHash = await (0, security_1.hashPassword)(newPassword);
        await db_1.pool.query(`UPDATE users
       SET password_hash = $1, password_reset_token_hash = NULL, password_reset_expires_at = NULL, updated_at = NOW()
       WHERE id = $2`, [passwordHash, user.id]);
        await db_1.pool.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, [user.id]);
        await (0, auditService_1.logAuditEvent)({
            action: "PASSWORD_RESET_COMPLETED",
            entityType: "user",
            entityId: user.id,
            actorId: user.id,
            req,
        });
    }
}
exports.AuthService = AuthService;
