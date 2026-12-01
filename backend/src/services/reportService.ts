import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { pool } from "../config/db";
import { env } from "../config/env";
import { getLocalDateTimeParts } from "../utils/datetime";

export class ReportService {
  static async getDashboardStats(tzName = env.defaultTimezone) {
    const localToday = getLocalDateTimeParts(new Date(), tzName).dateStr;

    const [
      usersRes,
      activeUsersRes,
      todaySuccessRes,
      todayRejectedRes,
      locationsRes,
      sessionsRes,
      uniqueTodayRes,
    ] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'USER'`),
      pool.query(
        `SELECT COUNT(*)::int AS c FROM users WHERE role = 'USER' AND is_active = true`
      ),
      pool.query(
        `SELECT COUNT(*)::int AS c FROM scan_records
         WHERE status = 'SUCCESS' AND (scanned_at AT TIME ZONE $1)::date = $2::date`,
        [tzName, localToday]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS c FROM scan_attempts
         WHERE (attempted_at AT TIME ZONE $1)::date = $2::date`,
        [tzName, localToday]
      ),
      pool.query(`SELECT COUNT(*)::int AS c FROM locations WHERE is_active = true`),
      pool.query(
        `SELECT COUNT(*)::int AS c FROM qr_sessions
         WHERE is_active = true AND session_start <= NOW() AND session_end >= NOW()`
      ),
      pool.query(
        `SELECT COUNT(DISTINCT user_id)::int AS c FROM scan_records
         WHERE status = 'SUCCESS' AND (scanned_at AT TIME ZONE $1)::date = $2::date`,
        [tzName, localToday]
      ),
    ]);

    const activeUsers = activeUsersRes.rows[0].c;
    const uniqueToday = uniqueTodayRes.rows[0].c;
    const attendancePct =
      activeUsers > 0 ? Number(((uniqueToday / activeUsers) * 100).toFixed(1)) : 0;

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

  static async getDashboardCharts(days = 14, tzName = env.defaultTimezone) {
    const dailyRes = await pool.query(
      `WITH dates AS (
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
       ORDER BY dates.d ASC`,
      [tzName, days]
    );

    const locRes = await pool.query(
      `SELECT l.name AS location, COUNT(sr.id)::int AS scans
       FROM locations l
       LEFT JOIN scan_records sr ON sr.location_id = l.id
       GROUP BY l.name
       ORDER BY scans DESC`
    );

    const hourRes = await pool.query(
      `SELECT EXTRACT(HOUR FROM (scanned_at AT TIME ZONE $1))::int AS h, COUNT(*)::int AS count
       FROM scan_records
       GROUP BY 1
       ORDER BY 1`,
      [tzName]
    );
    const hourMap = new Map<number, number>(
      hourRes.rows.map((r) => [r.h, r.count])
    );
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

  static exportCsv(rows: Record<string, unknown>[]): Buffer {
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

    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = rows.map((r) =>
      [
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
        .join(",")
    );

    return Buffer.from([header, ...lines].join("\n"), "utf-8");
  }

  static async exportExcel(rows: Record<string, unknown>[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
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

  static exportPdf(rows: Record<string, unknown>[]): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ layout: "landscape", margin: 30 });
      const chunks: Buffer[] = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));

      doc.fontSize(16).fillColor("#002350").text("SmartQR Attendance - Scan Records");
      doc.moveDown(0.75);
      doc.fontSize(9).fillColor("#172033");

      for (const r of rows.slice(0, 200)) {
        doc.text(
          `${r.scanned_at} | ${r.user_name} (${r.user_email}) | ${r.location_name} | ${r.distance_meters}m | ${r.platform} | ${r.status}`
        );
      }
      doc.end();
    });
  }
}

