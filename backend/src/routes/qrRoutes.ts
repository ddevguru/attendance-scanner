import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db";
import { authRequired } from "../middleware/authMiddleware";
import { QRService } from "../services/qrService";

const router = Router();

router.post("/validate", authRequired, async (req, res, next) => {
  try {
    const { qr_payload } = z
      .object({ qr_payload: z.string().min(4).max(512) })
      .parse(req.body);
    const result = await QRService.resolveQrPayload(qr_payload);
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
  } catch (err) {
    next(err);
  }
});

router.get("/session/:sessionId", authRequired, async (req, res, next) => {
  try {
    const resDb = await pool.query(
      `SELECT s.*, l.name AS location_name
       FROM qr_sessions s JOIN locations l ON l.id = s.location_id
       WHERE s.id = $1 LIMIT 1`,
      [req.params.sessionId]
    );
    if (resDb.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error_code: "NOT_FOUND",
        message: "QR session not found.",
      });
    }
    res.json({ success: true, session: resDb.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get("/active-sessions", authRequired, async (_req, res, next) => {
  try {
    const resDb = await pool.query(
      `SELECT s.*, l.name AS location_name
       FROM qr_sessions s JOIN locations l ON l.id = s.location_id
       WHERE s.is_active = true AND s.session_start <= NOW() AND s.session_end >= NOW()`
    );
    res.json({ success: true, sessions: resDb.rows });
  } catch (err) {
    next(err);
  }
});

export default router;

