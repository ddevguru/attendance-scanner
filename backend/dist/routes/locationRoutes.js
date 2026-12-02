"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const migrate_1 = require("../db/migrate");
const authMiddleware_1 = require("../middleware/authMiddleware");
const auditService_1 = require("../services/auditService");
const router = (0, express_1.Router)();
const createLocationSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(150),
    description: zod_1.z.string().nullable().optional(),
    latitude: zod_1.z.number().min(-90).max(90),
    longitude: zod_1.z.number().min(-180).max(180),
    radius_meters: zod_1.z.number().min(5).max(50000).default(50),
    gps_accuracy_threshold: zod_1.z.number().min(1).max(1000).default(50),
    is_active: zod_1.z.boolean().default(true),
});
router.post("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = createLocationSchema.parse(req.body);
        const wkt = `SRID=4326;POINT(${data.longitude} ${data.latitude})`;
        const hasPostgis = await (0, migrate_1.isPostgisAvailable)();
        const resDb = await db_1.pool.query(hasPostgis
            ? `INSERT INTO locations (name, description, latitude, longitude, geofence, radius_meters, gps_accuracy_threshold, is_active, created_by)
           VALUES ($1, $2, $3, $4, ST_GeogFromText($5), $6, $7, $8, $9)
           RETURNING id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_by, created_at, updated_at`
            : `INSERT INTO locations (name, description, latitude, longitude, geofence, radius_meters, gps_accuracy_threshold, is_active, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_by, created_at, updated_at`, [
            data.name.trim(),
            data.description || null,
            data.latitude,
            data.longitude,
            wkt,
            data.radius_meters,
            data.gps_accuracy_threshold,
            data.is_active,
            req.currentUser.id,
        ]);
        await (0, auditService_1.logAuditEvent)({
            action: "LOCATION_CREATED",
            entityType: "location",
            entityId: resDb.rows[0].id,
            actorId: req.currentUser.id,
            req,
        });
        res.status(201).json({ success: true, location: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.get("/", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const includeInactive = String(req.query.include_inactive ?? "true") === "true";
        const sql = includeInactive
            ? `SELECT id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_at, updated_at FROM locations ORDER BY created_at DESC`
            : `SELECT id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_at, updated_at FROM locations WHERE is_active = true ORDER BY created_at DESC`;
        const resDb = await db_1.pool.query(sql);
        res.json({ success: true, items: resDb.rows });
    }
    catch (err) {
        next(err);
    }
});
router.get("/:locationId", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`SELECT id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_at, updated_at
       FROM locations WHERE id = $1 LIMIT 1`, [req.params.locationId]);
        if (resDb.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "Location not found." });
        }
        res.json({ success: true, location: resDb.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.put("/:locationId", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const data = createLocationSchema.partial().parse(req.body);
        const existing = await db_1.pool.query(`SELECT * FROM locations WHERE id = $1 LIMIT 1`, [
            req.params.locationId,
        ]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "Location not found." });
        }
        const cur = existing.rows[0];
        const lat = data.latitude ?? cur.latitude;
        const lon = data.longitude ?? cur.longitude;
        const wkt = `SRID=4326;POINT(${lon} ${lat})`;
        const hasPostgis = await (0, migrate_1.isPostgisAvailable)();
        const updated = await db_1.pool.query(hasPostgis
            ? `UPDATE locations
           SET name = $1, description = $2, latitude = $3, longitude = $4, geofence = ST_GeogFromText($5),
               radius_meters = $6, gps_accuracy_threshold = $7, is_active = $8, updated_at = NOW()
           WHERE id = $9
           RETURNING id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_at, updated_at`
            : `UPDATE locations
           SET name = $1, description = $2, latitude = $3, longitude = $4, geofence = $5,
               radius_meters = $6, gps_accuracy_threshold = $7, is_active = $8, updated_at = NOW()
           WHERE id = $9
           RETURNING id, name, description, latitude, longitude, radius_meters, gps_accuracy_threshold, is_active, created_at, updated_at`, [
            data.name?.trim() ?? cur.name,
            data.description !== undefined ? data.description : cur.description,
            lat,
            lon,
            wkt,
            data.radius_meters ?? cur.radius_meters,
            data.gps_accuracy_threshold ?? cur.gps_accuracy_threshold,
            data.is_active ?? cur.is_active,
            req.params.locationId,
        ]);
        await (0, auditService_1.logAuditEvent)({
            action: "LOCATION_UPDATED",
            entityType: "location",
            entityId: String(req.params.locationId),
            actorId: req.currentUser.id,
            req,
        });
        res.json({ success: true, location: updated.rows[0] });
    }
    catch (err) {
        next(err);
    }
});
router.delete("/:locationId", (0, authMiddleware_1.rolesRequired)("SUPER_ADMIN", "ADMIN"), async (req, res, next) => {
    try {
        const resDb = await db_1.pool.query(`UPDATE locations SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING id`, [req.params.locationId]);
        if (resDb.rows.length === 0) {
            return res.status(404).json({ success: false, error_code: "NOT_FOUND", message: "Location not found." });
        }
        await (0, auditService_1.logAuditEvent)({
            action: "LOCATION_ARCHIVED",
            entityType: "location",
            entityId: String(req.params.locationId),
            actorId: req.currentUser.id,
            req,
        });
        res.json({ success: true, message: "Location archived successfully." });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
