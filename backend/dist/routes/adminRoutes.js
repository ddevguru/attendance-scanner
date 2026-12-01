"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const auditService_1 = require("../services/auditService");
const qrService_1 = require("../services/qrService");
const reportService_1 = require("../services/reportService");
const security_1 = require("../utils/security");
const router = (0, express_1.Router)();
// --- Dashboard ---
router.get("/dashboard/stats", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const stats = await reportService_1.ReportService.getDashboardStats();
        res.json({ success: true, stats });
    }
    catch (err) {
        next(err);
    }
});
router.get("/dashboard/charts", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const days = Math.min(90, Math.max(1, parseInt(String(req.query.days || "14"), 10)));
        const charts = await reportService_1.ReportService.getDashboardCharts(days);
        res.json({ success: true, charts });
    }
    catch (err) {
        next(err);
    }
});
// --- Users ---
router.get("/users", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
        const search = String(req.query.search || "").trim();
        const role = String(req.query.role || "").trim();
        const offset = (page - 1) * perPage;
        const conditions = [];
        const params = [];
        if (search) {
            params.push(`%${search}%`);
            conditions.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
        }
        if (role) {
            params.push(role);
            conditions.push(`role = $${params.length}`);
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT id, full_name, email, phone, role, is_active, email_verified, created_at
         FROM users ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM users ${where}`, params),
        ]);
        const total = countRes.rows[0].c;
        res.json({
            success: true,
            items: itemsRes.rows,
            pagination: { page, per_page: perPage, total, pages: Math.max(1, Math.ceil(total / perPage)) },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/users/:userId", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT id, full_name, email, phone, role, is_active, email_verified, created_at FROM users WHERE id = $1 LIMIT 1`, [req.params.userId]);
        if (resDb.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "User not found." });
        }
        res.json({ success: true, user: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.put("/users/:userId/status", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const { is_active } = zod_1.z.object({ is_active: zod_1.z.boolean() }).parse(req.body);
        const existing = await db_1.pool.query(`SELECT id, role FROM users WHERE id = $1 LIMIT 1`, [
            req.params.userId,
        ]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "User not found." });
        }
        if (existing.rows[0].role === "SUPER_ADMIN" && req.currentUser.role !== "SUPER_ADMIN") {
            return res.status(403).json({ success: false, error_code: "FORBIDDEN", message: "Cannot modify a SUPER_ADMIN." });
        }
        const updated = await db_1.pool.query(`UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at`, [is_active, req.params.userId]);
        await (0, auditService_1.logAuditEvent)({
            action: "USER_STATUS_UPDATED",
            entityType: "user",
            entityId: String(req.params.userId),
            actorId: req.currentUser.id,
            metadata: { is_active },
            req,
        });
        res.json({ success: true, user: updated.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.put("/users/:userId/role", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN"), async (req, res, next) => {
    try {
        const { role } = zod_1.z.object({ role: zod_1.z.enum(["SUPER_ADMIN", "ADMIN", "USER"]) }).parse(req.body);
        const updated = await db_1.pool.query(`UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, full_name, email, phone, role, is_active, email_verified, created_at`, [role, req.params.userId]);
        if (updated.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "User not found." });
        }
        await (0, auditService_1.logAuditEvent)({
            action: "USER_ROLE_UPDATED",
            entityType: "user",
            entityId: String(req.params.userId),
            actorId: req.currentUser.id,
            metadata: { role },
            req,
        });
        res.json({ success: true, user: updated.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
// --- QR Management ---
router.post("/qr", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            location_id: zod_1.z.string().uuid(),
            name: zod_1.z.string().min(2).max(150),
            qr_type: zod_1.z.enum(["STATIC", "DYNAMIC"]),
            is_active: zod_1.z.boolean().default(true),
        })
            .parse(req.body);
        const loc = await db_1.pool.query(`SELECT id, name FROM locations WHERE id = $1 LIMIT 1`, [
            data.location_id,
        ]);
        if (loc.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "Location not found." });
        }
        const pubId = (0, security_1.generateSecureToken)(16);
        const resDb = await db_1.pool.query(`INSERT INTO qr_codes (location_id, name, qr_type, public_identifier, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`, [data.location_id, data.name.trim(), data.qr_type, pubId, data.is_active, req.currentUser.id]);
        const qr = resDb.rows[0];
        await (0, auditService_1.logAuditEvent)({
            action: "QR_CREATED",
            entityType: "qr_code",
            entityId: qr.id,
            actorId: req.currentUser.id,
            req,
        });
        res.status(201).json({
            success: true,
            qr_code: {
                ...qr,
                location_name: loc.rows[0].name,
                ...(qr.qr_type === "STATIC" ? { qr_payload: qrService_1.QRService.getStaticPayload(qr.public_identifier) } : {}),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/qr", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const qrs = await db_1.pool.query(`SELECT q.*, l.name AS location_name
       FROM qr_codes q JOIN locations l ON l.id = q.location_id
       ORDER BY q.created_at DESC`);
        const sessions = await db_1.pool.query(`SELECT * FROM qr_sessions ORDER BY created_at DESC`);
        const sessByQr = new Map();
        for (const s of sessions.rows) {
            const list = sessByQr.get(s.qr_code_id) || [];
            list.push(s);
            sessByQr.set(s.qr_code_id, list);
        }
        const items = qrs.rows.map((qr) => ({
            ...qr,
            ...(qr.qr_type === "STATIC" ? { qr_payload: qrService_1.QRService.getStaticPayload(qr.public_identifier) } : {}),
            sessions: sessByQr.get(qr.id) || [],
        }));
        res.json({ success: true, items });
    }
    catch (err) {
        next(err);
    }
});
router.post("/qr/:qrId/sessions", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            session_start: zod_1.z.string().datetime(),
            session_end: zod_1.z.string().datetime(),
            timezone: zod_1.z.string().default("Asia/Kolkata"),
            rotation_interval_seconds: zod_1.z.number().int().min(15).max(60).default(20),
            is_active: zod_1.z.boolean().default(true),
        })
            .parse(req.body);
        const qrRes = await db_1.pool.query(`SELECT id, location_id FROM qr_codes WHERE id = $1 LIMIT 1`, [
            req.params.qrId,
        ]);
        if (qrRes.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "QR code not found." });
        }
        const qr = qrRes.rows[0];
        const sessRes = await db_1.pool.query(`INSERT INTO qr_sessions (qr_code_id, location_id, session_start, session_end, timezone, rotation_interval_seconds, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`, [
            qr.id,
            qr.location_id,
            data.session_start,
            data.session_end,
            data.timezone,
            data.rotation_interval_seconds,
            data.is_active,
            req.currentUser.id,
        ]);
        await (0, auditService_1.logAuditEvent)({
            action: "QR_SESSION_CREATED",
            entityType: "qr_session",
            entityId: sessRes.rows[0].id,
            actorId: req.currentUser.id,
            req,
        });
        res.status(201).json({ success: true, session: sessRes.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/qr/sessions/:sessionId/token", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const forceRotate = String(req.query.rotate || "false") === "true";
        const tokenData = await qrService_1.QRService.getOrRotateDynamicPayload(String(req.params.sessionId), forceRotate);
        res.json({ success: true, ...tokenData });
    }
    catch (err) {
        next(err);
    }
});
router.post("/qr/sessions/:sessionId/activate", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`UPDATE qr_sessions SET is_active = true WHERE id = $1 RETURNING *`, [req.params.sessionId]);
        if (resDb.rows.length === 0)
            return res.status(404).json({ success: false, message: "Session not found." });
        res.json({ success: true, session: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.post("/qr/sessions/:sessionId/deactivate", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`UPDATE qr_sessions SET is_active = false WHERE id = $1 RETURNING *`, [req.params.sessionId]);
        if (resDb.rows.length === 0)
            return res.status(404).json({ success: false, message: "Session not found." });
        res.json({ success: true, session: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
// --- Schedules ---
router.post("/schedules", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            location_id: zod_1.z.string().uuid(),
            start_time: zod_1.z.string(),
            end_time: zod_1.z.string(),
            timezone: zod_1.z.string().default("Asia/Kolkata"),
            valid_from: zod_1.z.string().nullable().optional(),
            valid_until: zod_1.z.string().nullable().optional(),
            applicable_days: zod_1.z.array(zod_1.z.number().int().min(1).max(7)).default([1, 2, 3, 4, 5, 6, 7]),
            is_active: zod_1.z.boolean().default(true),
        })
            .parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO scanning_schedules (location_id, start_time, end_time, timezone, valid_from, valid_until, applicable_days, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       RETURNING *`, [
            data.location_id,
            data.start_time,
            data.end_time,
            data.timezone,
            data.valid_from || null,
            data.valid_until || null,
            JSON.stringify(data.applicable_days),
            data.is_active,
            req.currentUser.id,
        ]);
        res.status(201).json({ success: true, schedule: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/schedules", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT s.id, s.location_id, l.name AS location_name, s.start_time::text, s.end_time::text,
              s.timezone, s.valid_from::text, s.valid_until::text, s.applicable_days, s.is_active, s.created_at
       FROM scanning_schedules s JOIN locations l ON l.id = s.location_id
       ORDER BY s.created_at DESC`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
router.delete("/schedules/:scheduleId", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        await db_1.pool.query(`DELETE FROM scanning_schedules WHERE id = $1`, [req.params.scheduleId]);
        res.json({ success: true, message: "Schedule deleted." });
    }
    catch (err) {
        next(err);
    }
});
// --- Scan Policies ---
router.post("/scan-policies", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = zod_1.z
            .object({
            location_id: zod_1.z.string().uuid().nullable().optional(),
            frequency_type: zod_1.z.enum(["ONCE_PER_DAY", "MULTIPLE_PER_DAY", "ONCE_PER_SESSION", "CUSTOM"]),
            max_scans: zod_1.z.number().int().min(1).max(100).default(1),
            period_type: zod_1.z.enum(["DAY", "SESSION", "WEEK", "MONTH", "CUSTOM"]).default("DAY"),
            minimum_interval_seconds: zod_1.z.number().int().min(0).max(86400).default(0),
            is_active: zod_1.z.boolean().default(true),
        })
            .parse(req.body);
        const resDb = await db_1.pool.query(`INSERT INTO scan_policies (location_id, frequency_type, max_scans, period_type, minimum_interval_seconds, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [
            data.location_id || null,
            data.frequency_type,
            data.max_scans,
            data.period_type,
            data.minimum_interval_seconds,
            data.is_active,
        ]);
        res.status(201).json({ success: true, policy: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/scan-policies", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT p.*, COALESCE(l.name, 'Global Default') AS location_name
       FROM scan_policies p LEFT JOIN locations l ON l.id = p.location_id
       ORDER BY p.created_at DESC`);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
// --- Audit Logs (SUPER_ADMIN only) ---
router.get("/audit-logs", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN"), async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "30"), 10)));
        const offset = (page - 1) * perPage;
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT a.id, a.actor_id, u.email AS actor_email, a.action, a.entity_type, a.entity_id, a.metadata, a.ip_address, a.created_at
         FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
         ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`, [perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM audit_logs`),
        ]);
        const total = countRes.rows[0].c;
        res.json({
            success: true,
            items: itemsRes.rows,
            pagination: { page, per_page: perPage, total, pages: Math.max(1, Math.ceil(total / perPage)) },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
