import { Router } from "express";
import { pool } from "../config/db";
import { rolesRequired } from "../middleware/authMiddleware";
import { ReportService } from "../services/reportService";

const router = Router();

function buildScanFilters(query: Record<string, unknown>) {
  const conditions: string[] = [];
  const params: unknown[] = [];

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

router.get("/scans", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
    const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
    const offset = (page - 1) * perPage;
    const { where, params } = buildScanFilters(req.query as Record<string, unknown>);

    const [itemsRes, countRes] = await Promise.all([
      pool.query(
        `SELECT sr.id AS scan_id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, q.name AS qr_code_name, sr.scanned_at, sr.latitude, sr.longitude,
                sr.gps_accuracy, ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
                sr.platform, sr.status
         FROM scan_records sr
         JOIN users u ON u.id = sr.user_id
         JOIN locations l ON l.id = sr.location_id
         JOIN qr_codes q ON q.id = sr.qr_code_id
         ${where}
         ORDER BY sr.scanned_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, perPage, offset]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS c FROM scan_records sr JOIN users u ON u.id = sr.user_id ${where}`,
        params
      ),
    ]);

    const total = countRes.rows[0].c;
    res.json({
      success: true,
      items: itemsRes.rows,
      pagination: { page, per_page: perPage, total, pages: Math.max(1, Math.ceil(total / perPage)) },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/scan-attempts", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
    const perPage = Math.min(100, Math.max(1, parseInt(String(req.query.per_page || "20"), 10)));
    const offset = (page - 1) * perPage;

    const [itemsRes, countRes] = await Promise.all([
      pool.query(
        `SELECT sa.id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
                l.name AS location_name, sa.attempted_at, sa.rejection_code, sa.rejection_message,
                sa.platform, sa.request_id
         FROM scan_attempts sa
         LEFT JOIN users u ON u.id = sa.user_id
         LEFT JOIN locations l ON l.id = sa.location_id
         ORDER BY sa.attempted_at DESC
         LIMIT $1 OFFSET $2`,
        [perPage, offset]
      ),
      pool.query(`SELECT COUNT(*)::int AS c FROM scan_attempts`),
    ]);

    const total = countRes.rows[0].c;
    res.json({
      success: true,
      items: itemsRes.rows,
      pagination: { page, per_page: perPage, total, pages: Math.max(1, Math.ceil(total / perPage)) },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/reports/summary", rolesRequired("SUPER_ADMIN", "ADMIN"), async (_req, res, next) => {
  try {
    const [stats, charts] = await Promise.all([
      ReportService.getDashboardStats(),
      ReportService.getDashboardCharts(30),
    ]);
    res.json({ success: true, stats, charts });
  } catch (err) {
    next(err);
  }
});

router.get("/reports/export", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const fmt = String(req.query.format || "csv").toLowerCase();
    const { where, params } = buildScanFilters(req.query as Record<string, unknown>);
    const resDb = await pool.query(
      `SELECT sr.id AS scan_id, u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
              l.name AS location_name, q.name AS qr_code_name, sr.scanned_at, sr.latitude, sr.longitude,
              sr.gps_accuracy, ROUND(sr.distance_meters::numeric, 2)::float AS distance_meters,
              sr.platform, sr.status
       FROM scan_records sr
       JOIN users u ON u.id = sr.user_id
       JOIN locations l ON l.id = sr.location_id
       JOIN qr_codes q ON q.id = sr.qr_code_id
       ${where}
       ORDER BY sr.scanned_at DESC LIMIT 5000`,
      params
    );

    if (fmt === "xlsx") {
      const buf = await ReportService.exportExcel(resDb.rows);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", 'attachment; filename="scan_records.xlsx"');
      return res.send(buf);
    }
    if (fmt === "pdf") {
      const buf = await ReportService.exportPdf(resDb.rows);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", 'attachment; filename="scan_records.pdf"');
      return res.send(buf);
    }

    const buf = ReportService.exportCsv(resDb.rows);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="scan_records.csv"');
    return res.send(buf);
  } catch (err) {
    next(err);
  }
});

router.get("/reports/export-combined", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const dateStr = req.query.date ? String(req.query.date) : undefined;
    const buf = await ReportService.exportCombinedAttendanceExcel(dateStr);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance_combined_${dateStr || "today"}.xlsx"`
    );
    return res.send(buf);
  } catch (err) {
    next(err);
  }
});

router.get("/reports/export-approved", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const dateStr = req.query.date ? String(req.query.date) : undefined;
    const buf = await ReportService.exportApprovedAttendanceExcel(dateStr);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance_approved_${dateStr || "today"}.xlsx"`
    );
    return res.send(buf);
  } catch (err) {
    next(err);
  }
});

router.get("/reports/export-rejected", rolesRequired("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
  try {
    const dateStr = req.query.date ? String(req.query.date) : undefined;
    const buf = await ReportService.exportRejectedAttendanceExcel(dateStr);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance_rejected_${dateStr || "today"}.xlsx"`
    );
    return res.send(buf);
  } catch (err) {
    next(err);
  }
});

export default router;

