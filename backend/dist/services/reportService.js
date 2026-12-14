"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const exceljs_1 = __importDefault(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const datetime_1 = require("../utils/datetime");
class ReportService {
    static async getDashboardStats(tzName = env_1.env.defaultTimezone) {
        const localToday = (0, datetime_1.getLocalDateTimeParts)(new Date(), tzName).dateStr;
        const [usersRes, activeUsersRes, todaySuccessRes, todayRejectedRes, locationsRes, sessionsRes, uniqueTodayRes,] = await Promise.all([
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'USER'`),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'USER' AND is_active = true`),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_records
         WHERE status = 'SUCCESS' AND (scanned_at AT TIME ZONE $1)::date = $2::date`, [tzName, localToday]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM scan_attempts
         WHERE (attempted_at AT TIME ZONE $1)::date = $2::date`, [tzName, localToday]),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM locations WHERE is_active = true`),
            db_1.pool.query(`SELECT COUNT(*)::int AS c FROM qr_sessions
         WHERE is_active = true AND session_start <= NOW() AND session_end >= NOW()`),
            db_1.pool.query(`SELECT COUNT(DISTINCT user_id)::int AS c FROM scan_records
         WHERE status = 'SUCCESS' AND (scanned_at AT TIME ZONE $1)::date = $2::date`, [tzName, localToday]),
        ]);
        const activeUsers = activeUsersRes.rows[0].c;
        const uniqueToday = uniqueTodayRes.rows[0].c;
        const attendancePct = activeUsers > 0 ? Number(((uniqueToday / activeUsers) * 100).toFixed(1)) : 0;
        return {
            total_users: usersRes.rows[0].c,
            active_users: activeUsers,
            today_successful_scans: todaySuccessRes.rows[0].c,
            today_rejected_attempts: todayRejectedRes.rows[0].c,
            total_locations: locationsRes.rows[0].c,
            active_qr_sessions: sessionsRes.rows[0].c,
            attendance_percentage: attendancePct,
        };
    }
    static async getDashboardCharts(days = 14, tzName = env_1.env.defaultTimezone) {
        const dailyRes = await db_1.pool.query(`WITH dates AS (
         SELECT generate_series(
           (NOW() AT TIME ZONE $1)::date - ($2::int - 1),
           (NOW() AT TIME ZONE $1)::date,
           interval '1 day'
         )::date AS d
       ),
       succ AS (
         SELECT (scanned_at AT TIME ZONE $1)::date AS d, COUNT(*)::int AS c
         FROM scan_records GROUP BY 1
       ),
       rej AS (
         SELECT (attempted_at AT TIME ZONE $1)::date AS d, COUNT(*)::int AS c
         FROM scan_attempts GROUP BY 1
       )
       SELECT dates.d::text AS date,
              COALESCE(succ.c, 0)::int AS successful,
              COALESCE(rej.c, 0)::int AS rejected
       FROM dates
       LEFT JOIN succ ON succ.d = dates.d
       LEFT JOIN rej ON rej.d = dates.d
       ORDER BY dates.d ASC`, [tzName, days]);
        const locRes = await db_1.pool.query(`SELECT l.name AS location, COUNT(sr.id)::int AS scans
       FROM locations l
       LEFT JOIN scan_records sr ON sr.location_id = l.id
       GROUP BY l.name
       ORDER BY scans DESC`);
        const hourRes = await db_1.pool.query(`SELECT EXTRACT(HOUR FROM (scanned_at AT TIME ZONE $1))::int AS h, COUNT(*)::int AS count
       FROM scan_records
       GROUP BY 1
       ORDER BY 1`, [tzName]);
        const hourMap = new Map(hourRes.rows.map((r) => [r.h, r.count]));
        const hourlyActivity = Array.from({ length: 24 }, (_, h) => ({
            hour: `${String(h).padStart(2, "0")}:00`,
            count: hourMap.get(h) || 0,
        }));
        return {
            daily_trends: dailyRes.rows,
            location_distribution: locRes.rows,
            hourly_activity: hourlyActivity,
        };
    }
    static exportCsv(rows) {
        const header = [
            "Scan ID",
            "User Name",
            "User Email",
            "Mobile",
            "Location",
            "QR Code",
            "Scanned At (UTC)",
            "Latitude",
            "Longitude",
            "GPS Accuracy (m)",
            "Distance (m)",
            "Platform",
            "Status",
        ].join(",");
        const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const lines = rows.map((r) => [
            r.scan_id,
            r.user_name,
            r.user_email,
            r.user_phone,
            r.location_name,
            r.qr_code_name,
            r.scanned_at,
            r.latitude,
            r.longitude,
            r.gps_accuracy,
            r.distance_meters,
            r.platform,
            r.status,
        ]
            .map(escape)
            .join(","));
        return Buffer.from([header, ...lines].join("\n"), "utf-8");
    }
    static async exportExcel(rows) {
        const wb = new exceljs_1.default.Workbook();
        const ws = wb.addWorksheet("Scan Records");
        ws.addRow([
            "Scan ID",
            "User Name",
            "User Email",
            "Mobile",
            "Location",
            "QR Code",
            "Scanned At (UTC)",
            "Latitude",
            "Longitude",
            "GPS Accuracy (m)",
            "Distance (m)",
            "Platform",
            "Status",
        ]);
        for (const r of rows) {
            ws.addRow([
                r.scan_id,
                r.user_name,
                r.user_email,
                r.user_phone,
                r.location_name,
                r.qr_code_name,
                r.scanned_at,
                r.latitude,
                r.longitude,
                r.gps_accuracy,
                r.distance_meters,
                r.platform,
                r.status,
            ]);
        }
        const buf = await wb.xlsx.writeBuffer();
        return Buffer.from(buf);
    }
    static async exportApprovedAttendanceExcel(dateStr, tzName = env_1.env.defaultTimezone) {
        const targetDate = dateStr || (0, datetime_1.getLocalDateTimeParts)(new Date(), tzName).dateStr;
        const res = await db_1.pool.query(`SELECT u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
              l.name AS location_name, sr.scanned_at AS event_time,
              ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
              sr.platform
       FROM scan_records sr
       JOIN users u ON u.id = sr.user_id
       JOIN locations l ON l.id = sr.location_id
       WHERE (sr.scanned_at AT TIME ZONE $1)::date = $2::date
       ORDER BY sr.scanned_at DESC`, [tzName, targetDate]);
        const wb = new exceljs_1.default.Workbook();
        const ws = wb.addWorksheet(`Approved ${targetDate}`);
        ws.addRow([
            "User Name",
            "Email",
            "Mobile Number",
            "Location",
            "Scanned Time (UTC)",
            "Distance (m)",
            "Platform",
            "Status",
        ]);
        for (const r of res.rows) {
            ws.addRow([
                r.user_name,
                r.user_email,
                r.user_phone,
                r.location_name,
                new Date(r.event_time).toISOString(),
                r.distance_meters ?? "-",
                r.platform,
                "APPROVED",
            ]);
        }
        const buf = await wb.xlsx.writeBuffer();
        return Buffer.from(buf);
    }
    static async exportRejectedAttendanceExcel(dateStr, tzName = env_1.env.defaultTimezone) {
        const targetDate = dateStr || (0, datetime_1.getLocalDateTimeParts)(new Date(), tzName).dateStr;
        const res = await db_1.pool.query(`SELECT COALESCE(u.full_name, 'Unknown') AS user_name,
              COALESCE(u.email, '-') AS user_email,
              COALESCE(u.phone, '-') AS user_phone,
              COALESCE(l.name, '-') AS location_name,
              sa.attempted_at AS event_time,
              sa.platform,
              sa.rejection_code,
              sa.rejection_message
       FROM scan_attempts sa
       LEFT JOIN users u ON u.id = sa.user_id
       LEFT JOIN locations l ON l.id = sa.location_id
       WHERE (sa.attempted_at AT TIME ZONE $1)::date = $2::date
       ORDER BY sa.attempted_at DESC`, [tzName, targetDate]);
        const wb = new exceljs_1.default.Workbook();
        const ws = wb.addWorksheet(`Rejected ${targetDate}`);
        ws.addRow([
            "User Name",
            "Email",
            "Mobile Number",
            "Location",
            "Attempted Time (UTC)",
            "Platform",
            "Rejection Code",
            "Rejection Reason",
            "Status",
        ]);
        for (const r of res.rows) {
            ws.addRow([
                r.user_name,
                r.user_email,
                r.user_phone,
                r.location_name,
                new Date(r.event_time).toISOString(),
                r.platform,
                r.rejection_code,
                r.rejection_message,
                "REJECTED",
            ]);
        }
        const buf = await wb.xlsx.writeBuffer();
        return Buffer.from(buf);
    }
    static async exportCombinedAttendanceExcel(dateStr, tzName = env_1.env.defaultTimezone) {
        const targetDate = dateStr || (0, datetime_1.getLocalDateTimeParts)(new Date(), tzName).dateStr;
        const [successRes, rejectedRes] = await Promise.all([
            db_1.pool.query(`SELECT u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, sr.scanned_at AS event_time,
                ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.platform, 'SUCCESS' AS status, 'Verified within geofence & schedule' AS reason
         FROM scan_records sr
         JOIN users u ON u.id = sr.user_id
         JOIN locations l ON l.id = sr.location_id
         WHERE (sr.scanned_at AT TIME ZONE $1)::date = $2::date
         ORDER BY sr.scanned_at DESC`, [tzName, targetDate]),
            db_1.pool.query(`SELECT COALESCE(u.full_name, 'Unknown') AS user_name,
                COALESCE(u.email, '-') AS user_email,
                COALESCE(u.phone, '-') AS user_phone,
                COALESCE(l.name, '-') AS location_name,
                sa.attempted_at AS event_time,
                NULL::float AS distance_meters,
                sa.platform,
                'REJECTED' AS status,
                (sa.rejection_code || ': ' || sa.rejection_message) AS reason
         FROM scan_attempts sa
         LEFT JOIN users u ON u.id = sa.user_id
         LEFT JOIN locations l ON l.id = sa.location_id
         WHERE (sa.attempted_at AT TIME ZONE $1)::date = $2::date
         ORDER BY sa.attempted_at DESC`, [tzName, targetDate]),
        ]);
        const wb = new exceljs_1.default.Workbook();
        const ws = wb.addWorksheet(`Attendance ${targetDate}`);
        ws.addRow([
            "User Name",
            "Email",
            "Mobile Number",
            "Location",
            "Date & Time (UTC)",
            "Distance (m)",
            "Platform",
            "Status",
            "Reason / Details",
        ]);
        const allRows = [...successRes.rows, ...rejectedRes.rows].sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime());
        for (const r of allRows) {
            ws.addRow([
                r.user_name,
                r.user_email,
                r.user_phone,
                r.location_name,
                new Date(r.event_time).toISOString(),
                r.distance_meters ?? "-",
                r.platform,
                r.status,
                r.reason,
            ]);
        }
        const buf = await wb.xlsx.writeBuffer();
        return Buffer.from(buf);
    }
    static exportPdf(rows) {
        return new Promise((resolve) => {
            const doc = new pdfkit_1.default({ layout: "landscape", margin: 30 });
            const chunks = [];
            doc.on("data", (c) => chunks.push(c));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.fontSize(16).fillColor("#002350").text("SmartQR Attendance - Scan Records");
            doc.moveDown(0.75);
            doc.fontSize(9).fillColor("#172033");
            for (const r of rows.slice(0, 200)) {
                doc.text(`${r.scanned_at} | ${r.user_name} (${r.user_email}) | ${r.location_name} | ${r.distance_meters}m | ${r.platform} | ${r.status}`);
            }
            doc.end();
        });
    }
}
exports.ReportService = ReportService;
