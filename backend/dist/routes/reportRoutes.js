"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../config/db");
const authMiddleware_1 = require("../middleware/authMiddleware");
const reportService_1 = require("../services/reportService");
const router = (0, express_1.Router)();
function buildScanFilters(query) {
    const conditions = [];
    const params = [];
    const search = String(query.search || "").trim();
    const locationId = String(query.location_id || "").trim();
    const status = String(query.status || "").trim();
    if (search) {
        params.push(`%${search}%`);
        conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (locationId) {
        params.push(locationId);
        conditions.push(`sr.location_id = $${params.length}`);
    }
    if (status) {
        params.push(status);
        conditions.push(`sr.status = $${params.length}`);
    }
    return {
        where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
        params,
    };
}
router.get("/scans", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
        const offset = (page - 1) * perPage;
        const { where, params } = buildScanFilters(req.query);
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT sr.id AS scan_id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, q.name AS qr_code_name, sr.scanned_at, sr.latitude, sr.longitude,
                sr.gps_accuracy, ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.platform, sr.status
         FROM scan_records sr
         JOIN users u ON u.id = sr.user_id
         JOIN locations l ON l.id = sr.location_id
         JOIN qr_codes q ON q.id = sr.qr_code_id
         ${where}
         ORDER BY sr.scanned_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_records sr JOIN users u ON u.id = sr.user_id ${where}`, params),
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
router.get("/scan-attempts", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
        const offset = (page - 1) * perPage;
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT sa.id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, sa.attempted_at, sa.rejection_code, sa.rejection_message,
                sa.platform, sa.request_id
         FROM scan_attempts sa
         LEFT JOIN users u ON u.id = sa.user_id
         LEFT JOIN locations l ON l.id = sa.location_id
         ORDER BY sa.attempted_at DESC
         LIMIT $1 OFFSET $2`, [perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_attempts`),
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
router.get("/reports/summary", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
    try {
        const [stats, charts] = await Promise.all([
            reportService_1.ReportService.getDashboardStats(),
            reportService_1.ReportService.getDashboardCharts(30),
        ]);
        res.json({ success: true, stats, charts });
    }
    catch (err) {
        next(err);
    }
});
router.get("/reports/export", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const fmt = String(req.query.format || "csv").toLowerCase();
        const { where, params } = buildScanFilters(req.query);
        const resDb = await db_1.pool.query(`SELECT sr.id AS scan_id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
              l.name AS location_name, q.name AS qr_code_name, sr.scanned_at, sr.latitude, sr.longitude,
              sr.gps_accuracy, ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
              sr.platform, sr.status
       FROM scan_records sr
       JOIN users u ON u.id = sr.user_id
       JOIN locations l ON l.id = sr.location_id
       JOIN qr_codes q ON q.id = sr.qr_code_id
       ${where}
       ORDER BY sr.scanned_at DESC LIMIT 5000`, params);
        if (fmt === "xlsx") {
            const buf = await reportService_1.ReportService.exportExcel(resDb.rows);
            res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            res.setHeader("Content-Disposition", 'attachment; filename="scan_records.xlsx"');
            return res.send(buf);
        }
        if (fmt === "pdf") {
            const buf = await reportService_1.ReportService.exportPdf(resDb.rows);
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", 'attachment; filename="scan_records.pdf"');
            return res.send(buf);
        }
        const buf = reportService_1.ReportService.exportCsv(resDb.rows);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", 'attachment; filename="scan_records.csv"');
        return res.send(buf);
    }
    catch (err) {
        next(err);
    }
});
router.get("/reports/export-combined", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const dateStr = req.query.date ? String(req.query.date) : undefined;
        const buf = await reportService_1.ReportService.exportCombinedAttendanceExcel(dateStr);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="attendance_combined_${dateStr || "today"}.xlsx"`);
        return res.send(buf);
    }
    catch (err) {
        next(err);
    }
});
router.get("/reports/export-approved", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const dateStr = req.query.date ? String(req.query.date) : undefined;
        const buf = await reportService_1.ReportService.exportApprovedAttendanceExcel(dateStr);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="attendance_approved_${dateStr || "today"}.xlsx"`);
        return res.send(buf);
    }
    catch (err) {
        next(err);
    }
});
router.get("/reports/export-rejected", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const dateStr = req.query.date ? String(req.query.date) : undefined;
        const buf = await reportService_1.ReportService.exportRejectedAttendanceExcel(dateStr);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="attendance_rejected_${dateStr || "today"}.xlsx"`);
        return res.send(buf);
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
