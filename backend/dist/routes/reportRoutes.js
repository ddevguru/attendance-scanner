"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const authMiddleware_1 = require("../middleware/authMiddleware");
const reportService_1 = require("../services/reportService");
const datetime_1 = require("../utils/datetime");
const router = (0, express_1.Router)();
function buildRecordFilters(query, timestampCol, alias) {
    const conditions = [];
    const params = [];
    const search = String(query.search || "").trim();
    const locationId = String(query.location_id || "").trim();
    const status = String(query.status || "").trim();
    const period = String(query.period || "").trim().toLowerCase();
    const dateStr = String(query.date || "").trim();
    const monthStr = String(query.month || "").trim();
    const weekdayNum = parseInt(String(query.weekday || ""), 10);
    const tz = String(query.tz || env_1.env.defaultTimezone);
    if (search) {
        params.push(`%${search}%`);
        if (alias === "sa") {
            conditions.push(`(COALESCE(u.full_name,'') ILIKE $${params.length} OR COALESCE(u.email,'') ILIKE $${params.length} OR COALESCE(u.phone,'') ILIKE $${params.length} OR sa.rejection_code ILIKE $${params.length} OR sa.rejection_message ILIKE $${params.length})`);
        }
        else {
            conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(u.phone,'') ILIKE $${params.length})`);
        }
    }
    if (locationId) {
        params.push(locationId);
        conditions.push(`${alias}.location_id = $${params.length}`);
    }
    if (status && alias === "sr") {
        params.push(status);
        conditions.push(`sr.status = $${params.length}`);
    }
    if (period === "today") {
        params.push(tz);
        conditions.push(`(${timestampCol} AT TIME ZONE $${params.length})::date = (NOW() AT TIME ZONE $${params.length})::date`);
    }
    else if (period === "week") {
        params.push(tz);
        conditions.push(`DATE_TRUNC('week', ${timestampCol} AT TIME ZONE $${params.length}) = DATE_TRUNC('week', NOW() AT TIME ZONE $${params.length})`);
    }
    else if (period === "month") {
        const targetMonth = /^\d{4}-\d{2}$/.test(monthStr)
            ? monthStr
            : (0, datetime_1.getLocalDateTimeParts)(new Date(), tz).dateStr.slice(0, 7);
        params.push(tz);
        const tzIdx = params.length;
        params.push(targetMonth);
        const mIdx = params.length;
        conditions.push(`TO_CHAR(${timestampCol} AT TIME ZONE $${tzIdx}, 'YYYY-MM') = $${mIdx}`);
    }
    else if (period === "date" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        params.push(tz);
        const tzIdx = params.length;
        params.push(dateStr);
        const dIdx = params.length;
        conditions.push(`(${timestampCol} AT TIME ZONE $${tzIdx})::date = $${dIdx}::date`);
    }
    else if (period === "weekday" && weekdayNum >= 1 && weekdayNum <= 7) {
        params.push(tz);
        const tzIdx = params.length;
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            params.push(dateStr);
            conditions.push(`(${timestampCol} AT TIME ZONE $${tzIdx})::date = $${params.length}::date`);
        }
        else {
            params.push(weekdayNum);
            conditions.push(`EXTRACT(ISODOW FROM (${timestampCol} AT TIME ZONE $${tzIdx}))::int = $${params.length}`);
            if (/^\d{4}-\d{2}$/.test(monthStr)) {
                params.push(monthStr);
                conditions.push(`TO_CHAR(${timestampCol} AT TIME ZONE $${tzIdx}, 'YYYY-MM') = $${params.length}`);
            }
        }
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
        const { where, params } = buildRecordFilters(req.query, "sr.scanned_at", "sr");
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
        const { where, params } = buildRecordFilters(req.query, "sa.attempted_at", "sa");
        const [itemsRes, countRes] = await Promise.all([
            db_1.pool.query(`SELECT sa.id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, sa.attempted_at, sa.rejection_code, sa.rejection_message,
                sa.platform, sa.request_id
         FROM scan_attempts sa
         LEFT JOIN users u ON u.id = sa.user_id
         LEFT JOIN locations l ON l.id = sa.location_id
         ${where}
         ORDER BY sa.attempted_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, perPage, offset]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_attempts sa LEFT JOIN users u ON u.id = sa.user_id ${where}`, params),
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
        const { where, params } = buildRecordFilters(req.query, "sr.scanned_at", "sr");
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
