"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const qrService_1 = require("../services/qrService");
const router = (0, express_1.Router)();
router.post("/validate", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const { qr_payload } = zod_1.z
            .object({ qr_payload: zod_1.z.string().min(4).max(512) })
            .parse(req.body);
        const result = await qrService_1.QRService.resolveQrPayload(qr_payload);
        if (!result.valid || !result.qrCode) {
            return res.status(400).json({
                success: false,
                error_code: result.errorCode || "QR_INVALID",
                message: result.errorMessage || "QR code is invalid or expired.",
            });
        }
        res.json({
            success: true,
            qr_code: result.qrCode,
            session: result.session,
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/session/:sessionId", authMiddleware_1.authRequired, async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT s.*, l.name AS location_name
       FROM qr_sessions s JOIN locations l ON l.id = s.location_id
       WHERE s.id = $1 LIMIT 1`, [req.params.sessionId]);
        if (resDb.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error_code: "NOT_FOUND",
                message: "QR session not found.",
            });
        }
        res.json({ success: true, session: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/active-sessions", authMiddleware_1.authRequired, async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT s.*, l.name AS location_name
       FROM qr_sessions s JOIN locations l ON l.id = s.location_id
       WHERE s.is_active = true AND s.session_start <= NOW() AND s.session_end >= NOW()`);
        res.json({ success: true, sessions: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
