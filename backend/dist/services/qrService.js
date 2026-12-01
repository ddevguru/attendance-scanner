"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QRService = void 0;
const db_1 = require("../config/db");
const redis_1 = require("../config/redis");
const errorHandler_1 = require("../middleware/errorHandler");
const security_1 = require("../utils/security");
class QRService {
    static cacheKey(sessionId) {
        return `qr:active_payload:${sessionId}`;
    }
    static getStaticPayload(publicIdentifier) {
        return `STATIC:${publicIdentifier}`;
    }
    static async getOrRotateDynamicPayload(sessionId, forceRotate = false) {
        const sessRes = await db_1.pool.query(`SELECT id, qr_code_id, location_id, session_start, session_end, rotation_interval_seconds, is_active
       FROM qr_sessions WHERE id = $1 LIMIT 1`, [sessionId]);
        const session = sessRes.rows[0];
        if (!session) {
            throw new errorHandler_1.ApiError("QR session not found.", "NOT_FOUND", 404);
        }
        if (!session.is_active) {
            throw new errorHandler_1.ApiError("QR session is not active.", "QR_SESSION_INACTIVE", 400);
        }
        const now = new Date();
        if (now < new Date(session.session_start) ||
            now > new Date(session.session_end)) {
            throw new errorHandler_1.ApiError("QR session is outside its active time range.", "QR_SESSION_EXPIRED", 400);
        }
        const cache = (0, redis_1.getCache)();
        const key = this.cacheKey(session.id);
        if (!forceRotate) {
            const cached = await cache.get(key);
            if (cached) {
                const tokRes = await db_1.pool.query(`SELECT expires_at FROM qr_tokens
           WHERE qr_session_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
           ORDER BY issued_at DESC LIMIT 1`, [session.id]);
                if (tokRes.rows.length > 0) {
                    const exp = new Date(tokRes.rows[0].expires_at);
                    const ttl = Math.max(1, Math.floor((exp.getTime() - now.getTime()) / 1000));
                    return {
                        qr_payload: cached,
                        expires_at: exp.toISOString(),
                        ttl_seconds: ttl,
                        rotation_interval_seconds: session.rotation_interval_seconds,
                    };
                }
            }
        }
        // Revoke existing active tokens for this session
        await db_1.pool.query(`UPDATE qr_tokens SET revoked_at = NOW() WHERE qr_session_id = $1 AND revoked_at IS NULL`, [session.id]);
        const rawToken = (0, security_1.generateSecureToken)(24);
        const expiresAt = new Date(now.getTime() + session.rotation_interval_seconds * 1000);
        await db_1.pool.query(`INSERT INTO qr_tokens (qr_session_id, token_hash, issued_at, expires_at)
       VALUES ($1, $2, $3, $4)`, [session.id, (0, security_1.hashToken)(rawToken), now, expiresAt]);
        const payload = `DYN:${session.id}:${rawToken}`;
        await cache.set(key, payload, session.rotation_interval_seconds);
        return {
            qr_payload: payload,
            expires_at: expiresAt.toISOString(),
            ttl_seconds: session.rotation_interval_seconds,
            rotation_interval_seconds: session.rotation_interval_seconds,
        };
    }
    static async resolveQrPayload(qrPayload) {
        const raw = (qrPayload || "").trim();
        if (!raw) {
            return {
                valid: false,
                qrCode: null,
                session: null,
                errorCode: "QR_INVALID",
                errorMessage: "QR code is invalid.",
            };
        }
        const now = new Date();
        if (raw.startsWith("DYN:")) {
            const parts = raw.split(":");
            if (parts.length !== 3) {
                return {
                    valid: false,
                    qrCode: null,
                    session: null,
                    errorCode: "QR_INVALID",
                    errorMessage: "Dynamic QR code format is invalid.",
                };
            }
            const [, sessionId, rawToken] = parts;
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (!uuidRegex.test(sessionId)) {
                return {
                    valid: false,
                    qrCode: null,
                    session: null,
                    errorCode: "QR_INVALID",
                    errorMessage: "QR session identifier is invalid.",
                };
            }
            const sessRes = await db_1.pool.query(`SELECT s.*, q.id AS q_id, q.location_id AS q_location_id, q.name AS q_name,
                q.qr_type AS q_type, q.public_identifier AS q_pub, q.is_active AS q_active
         FROM qr_sessions s
         JOIN qr_codes q ON q.id = s.qr_code_id
         WHERE s.id = $1 LIMIT 1`, [sessionId]);
            if (sessRes.rows.length === 0) {
                return {
                    valid: false,
                    qrCode: null,
                    session: null,
                    errorCode: "QR_INVALID",
                    errorMessage: "QR session was not found.",
                };
            }
            const row = sessRes.rows[0];
            const qrCode = {
                id: row.q_id,
                location_id: row.q_location_id,
                name: row.q_name,
                qr_type: row.q_type,
                public_identifier: row.q_pub,
                is_active: row.q_active,
            };
            const session = {
                id: row.id,
                qr_code_id: row.qr_code_id,
                location_id: row.location_id,
                session_start: row.session_start,
                session_end: row.session_end,
                timezone: row.timezone,
                is_active: row.is_active,
            };
            if (!qrCode.is_active) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_INACTIVE",
                    errorMessage: "This QR code is inactive.",
                };
            }
            if (!session.is_active) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_SESSION_INACTIVE",
                    errorMessage: "This QR session has been deactivated.",
                };
            }
            if (now < new Date(session.session_start) ||
                now > new Date(session.session_end)) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_EXPIRED",
                    errorMessage: "QR session is invalid or expired.",
                };
            }
            const tokRes = await db_1.pool.query(`SELECT expires_at, revoked_at FROM qr_tokens
         WHERE qr_session_id = $1 AND token_hash = $2 LIMIT 1`, [session.id, (0, security_1.hashToken)(rawToken)]);
            if (tokRes.rows.length === 0) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_INVALID",
                    errorMessage: "QR code is invalid or expired.",
                };
            }
            const tok = tokRes.rows[0];
            if (tok.revoked_at !== null) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_REVOKED",
                    errorMessage: "This QR token has been revoked.",
                };
            }
            if (new Date(tok.expires_at) < now) {
                return {
                    valid: false,
                    qrCode,
                    session,
                    errorCode: "QR_EXPIRED",
                    errorMessage: "QR code has expired. Please scan the latest code.",
                };
            }
            return {
                valid: true,
                qrCode,
                session,
                errorCode: null,
                errorMessage: null,
            };
        }
        const identifier = raw.startsWith("STATIC:") ? raw.slice(7) : raw;
        const qrRes = await db_1.pool.query(`SELECT * FROM qr_codes WHERE public_identifier = $1 LIMIT 1`, [identifier]);
        if (qrRes.rows.length === 0) {
            return {
                valid: false,
                qrCode: null,
                session: null,
                errorCode: "QR_INVALID",
                errorMessage: "QR code is invalid or unrecognized.",
            };
        }
        const qrCode = qrRes.rows[0];
        if (!qrCode.is_active) {
            return {
                valid: false,
                qrCode,
                session: null,
                errorCode: "QR_INACTIVE",
                errorMessage: "This QR code is currently inactive.",
            };
        }
        const activeSessRes = await db_1.pool.query(`SELECT * FROM qr_sessions
       WHERE qr_code_id = $1 AND is_active = true AND session_start <= NOW() AND session_end >= NOW()
       ORDER BY created_at DESC LIMIT 1`, [qrCode.id]);
        return {
            valid: true,
            qrCode,
            session: activeSessRes.rows[0] || null,
            errorCode: null,
            errorMessage: null,
        };
    }
}
exports.QRService = QRService;
