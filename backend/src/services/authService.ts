import { Request } from "express";
import jwt from "jsonwebtoken";
import { pool, withTransaction } from "../config/db";
import { env } from "../config/env";
import { getCache } from "../config/redis";
import { ApiError } from "../middleware/errorHandler";
import { normalizePhone } from "../utils/phone";
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../utils/security";
import { logAuditEvent } from "./auditService";
import { CloudinaryService } from "./cloudinaryService";

export class AuthService {
  private static lockoutKey(email: string) {
    return `auth:failed:${email.toLowerCase()}`;
  }

  private static async isLockedOut(email: string): Promise<boolean> {
    const cache = getCache();
    const val = await cache.get(this.lockoutKey(email));
    return val !== null && parseInt(val, 10) >= env.maxFailedLoginAttempts;
  }

  private static async recordFailedAttempt(email: string) {
    const cache = getCache();
    const key = this.lockoutKey(email);
    const count = await cache.incr(key);
    if (count === 1) {
      await cache.expire(key, env.accountLockoutSeconds);
    }
  }

  private static async clearFailedAttempts(email: string) {
    const cache = getCache();
    await cache.del(this.lockoutKey(email));
  }

  static async registerUser(
    data: {
      full_name: string;
      email: string;
      phone: string;
      password: string;
      profile_photo?: string | null;
    },
    req?: Request
  ) {
    const email = data.email.trim().toLowerCase();
    const phone = data.phone.trim();
    const normalizedPhone = normalizePhone(phone);

    if (normalizedPhone.length < 7) {
      throw new ApiError("Please enter a valid mobile number.", "INVALID_PHONE", 422);
    }

    // Check against admin-uploaded Excel whitelist
    const approvedRes = await pool.query(
      `SELECT id, full_name, area_city_name, phone FROM approved_registrations WHERE phone_normalized = $1 LIMIT 1`,
      [normalizedPhone]
    );
    if (approvedRes.rows.length === 0) {
      throw new ApiError(
        "Your phone number is not in the admin-approved list. Please contact your administrator.",
        "PHONE_NOT_PREAPPROVED",
        403
      );
    }
    const approved = approvedRes.rows[0];

    const existingEmail = await pool.query(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );
    if (existingEmail.rows.length > 0) {
      throw new ApiError("An account with this email already exists.", "EMAIL_EXISTS", 409);
    }

    const existingPhone = await pool.query(
      `SELECT id FROM users WHERE phone = $1 LIMIT 1`,
      [phone]
    );
    if (existingPhone.rows.length > 0) {
      throw new ApiError(
        "An account with this mobile number already exists.",
        "PHONE_EXISTS",
        409
      );
    }

    const verificationToken = generateSecureToken(24);
    const passwordHash = await hashPassword(data.password);
    const storedPhoto = await CloudinaryService.uploadProfilePhoto(
      data.profile_photo
    );

    const user = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, email_verified, email_verification_token_hash)
         VALUES ($1, $2, $3, $4, 'USER', true, false, $5)
         RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at`,
        [
          data.full_name.trim(),
          email,
          phone,
          passwordHash,
          hashToken(verificationToken),
        ]
      );
      const created = res.rows[0];
      await client.query(
        `INSERT INTO user_profiles (user_id, profile_photo, additional_profile_fields)
         VALUES ($1, $2, $3::jsonb)`,
        [
          created.id,
          storedPhoto,
          JSON.stringify({ area_city_name: approved.area_city_name }),
        ]
      );
      await client.query(
        `UPDATE approved_registrations SET is_registered = true, updated_at = NOW() WHERE id = $1`,
        [approved.id]
      );
      await logAuditEvent({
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

  static async verifyEmail(token: string) {
    const digest = hashToken(token);
    const res = await pool.query(
      `UPDATE users
       SET email_verified = true, email_verification_token_hash = NULL, updated_at = NOW()
       WHERE email_verification_token_hash = $1
       RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at`,
      [digest]
    );
    if (res.rows.length === 0) {
      throw new ApiError("Invalid or expired verification token.", "INVALID_TOKEN", 400);
    }
    return res.rows[0];
  }

  private static async issueTokenPair(user: { id: string; role: string }) {
    const accessToken = jwt.sign(
      { sub: user.id, role: user.role },
      env.jwtAccessSecret,
      { expiresIn: env.jwtAccessExpiresSeconds }
    );
    const refreshToken = jwt.sign(
      { sub: user.id, role: user.role, jti: generateSecureToken(12) },
      env.jwtRefreshSecret,
      { expiresIn: env.jwtRefreshExpiresSeconds }
    );

    const expiresAt = new Date(
      Date.now() + env.jwtRefreshExpiresSeconds * 1000
    );
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, hashToken(refreshToken), expiresAt]
    );

    return { access_token: accessToken, refresh_token: refreshToken };
  }

  static async login(email: string, password: string, req?: Request) {
    const normalized = email.trim().toLowerCase();
    if (await this.isLockedOut(normalized)) {
      throw new ApiError(
        "Account temporarily locked due to repeated failed login attempts.",
        "ACCOUNT_LOCKED",
        429
      );
    }

    const res = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.password_hash, u.role, u.is_active,
              u.email_verified, u.created_at, u.updated_at,
              p.profile_photo, p.additional_profile_fields->>'area_city_name' AS area_city_name
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.email = $1 LIMIT 1`,
      [normalized]
    );
    const user = res.rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      await this.recordFailedAttempt(normalized);
      throw new ApiError("Invalid email or password.", "INVALID_CREDENTIALS", 401);
    }

    if (!user.is_active) {
      throw new ApiError(
        "Your account is deactivated. Contact an administrator.",
        "ACCOUNT_INACTIVE",
        403
      );
    }

    // Standard USER must still be present in admin-approved Excel list
    if (user.role === "USER") {
      const normPhone = normalizePhone(user.phone);
      const approved = await pool.query(
        `SELECT id FROM approved_registrations WHERE phone_normalized = $1 LIMIT 1`,
        [normPhone]
      );
      if (approved.rows.length === 0) {
        throw new ApiError(
          "Your phone number is not authorized for login. Contact an administrator.",
          "PHONE_NOT_PREAPPROVED",
          403
        );
      }
    }

    await this.clearFailedAttempts(normalized);
    const tokens = await this.issueTokenPair(user);
    await logAuditEvent({
      action: "USER_LOGIN",
      entityType: "user",
      entityId: user.id,
      actorId: user.id,
      req,
    });

    const { password_hash: _, ...safeUser } = user;
    return { user: safeUser, ...tokens };
  }

  static async refreshTokens(rawRefreshToken: string) {
    let decoded: { sub: string };
    try {
      decoded = jwt.verify(rawRefreshToken, env.jwtRefreshSecret) as {
        sub: string;
      };
    } catch {
      throw new ApiError("Invalid or expired refresh token.", "INVALID_REFRESH_TOKEN", 401);
    }

    const digest = hashToken(rawRefreshToken);
    const storedRes = await pool.query(
      `SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`,
      [digest]
    );
    const stored = storedRes.rows[0];
    if (!stored || stored.revoked_at !== null) {
      throw new ApiError(
        "Refresh token is invalid or has been revoked.",
        "INVALID_REFRESH_TOKEN",
        401
      );
    }
    if (new Date(stored.expires_at) < new Date()) {
      throw new ApiError("Refresh token has expired.", "REFRESH_TOKEN_EXPIRED", 401);
    }

    const userRes = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.email_verified,
              u.created_at, u.updated_at, p.profile_photo,
              p.additional_profile_fields->>'area_city_name' AS area_city_name
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1 LIMIT 1`,
      [decoded.sub]
    );
    const user = userRes.rows[0];
    if (!user || !user.is_active) {
      throw new ApiError("User account is inactive.", "ACCOUNT_INACTIVE", 403);
    }

    await pool.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`,
      [stored.id]
    );
    const tokens = await this.issueTokenPair(user);
    return { user, ...tokens };
  }

  static async logout(rawRefreshToken?: string | null, userId?: string | null, req?: Request) {
    if (rawRefreshToken) {
      await pool.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
        [hashToken(rawRefreshToken)]
      );
    }
    if (userId) {
      await logAuditEvent({
        action: "USER_LOGOUT",
        entityType: "user",
        entityId: userId,
        actorId: userId,
        req,
      });
    }
  }

  static async requestPasswordReset(email: string, req?: Request) {
    const res = await pool.query(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      [email.trim().toLowerCase()]
    );
    if (res.rows.length === 0) return null;

    const userId = res.rows[0].id;
    const resetToken = generateSecureToken(24);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await pool.query(
      `UPDATE users SET password_reset_token_hash = $1, password_reset_expires_at = $2 WHERE id = $3`,
      [hashToken(resetToken), expiresAt, userId]
    );
    await logAuditEvent({
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "user",
      entityId: userId,
      actorId: userId,
      req,
    });
    return resetToken;
  }

  static async resetPassword(token: string, newPassword: string, req?: Request) {
    const digest = hashToken(token);
    const res = await pool.query(
      `SELECT id, password_reset_expires_at FROM users WHERE password_reset_token_hash = $1 LIMIT 1`,
      [digest]
    );
    const user = res.rows[0];
    if (
      !user ||
      !user.password_reset_expires_at ||
      new Date(user.password_reset_expires_at) < new Date()
    ) {
      throw new ApiError(
        "Invalid or expired password reset token.",
        "INVALID_RESET_TOKEN",
        400
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await pool.query(
      `UPDATE users
       SET password_hash = $1, password_reset_token_hash = NULL, password_reset_expires_at = NULL, updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, user.id]
    );
    await pool.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id]
    );
    await logAuditEvent({
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: user.id,
      actorId: user.id,
      req,
    });
  }
}
